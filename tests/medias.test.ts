import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { auditLogs, communities, eventMedia, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { traiterImage } from "@/server/images";
import { albumsPublics, deposerMedia, lireMedia, mediasEvenement, mediasPublicsEvenement, supprimerMedia } from "@/server/medias";
import { creerStockageLocal } from "@/server/stockage/local";
import type { Stockage } from "@/server/stockage/types";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let admin: Acteur;
let resp1: Acteur; // Lomé Web, Données et IA
let resp2: Acteur; // Cyber Sécurité
let stockage: Stockage;
let dossier: string;
let evenement: string; // Lomé Web, planifié
let photoJpeg: Uint8Array;

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof ZodError) return "validation";
    return "autre";
  }
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  const ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  dossier = await mkdtemp(path.join(tmpdir(), "cplus-medias-"));
  stockage = creerStockageLocal(dossier);
  const [c] = await db.select().from(communities).where(eq(communities.slug, "lome-web-demo"));
  const [e] = await db.select().from(events).where(and(eq(events.communityId, c!.id), eq(events.status, "planifie"))).limit(1);
  evenement = e!.id;
  await db.update(events).set({ publishedAt: null }).where(eq(events.id, evenement));
  // Photo de 3000 x 2000 avec des métadonnées EXIF, comme celles d'un téléphone.
  photoJpeg = new Uint8Array(
    await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#000091" } })
      .withExif({ IFD0: { Make: "Téléphone Démo", Copyright: "Auteur Démo" } })
      .jpeg()
      .toBuffer(),
  );
}, 60_000);

afterAll(async () => {
  await fermer();
  await rm(dossier, { recursive: true, force: true });
});

describe("traitement des images", () => {
  it("réencode en WebP, réduit à 1920 px et retire les métadonnées", async () => {
    expect((await sharp(Buffer.from(photoJpeg)).metadata()).exif).toBeDefined();
    const r = await traiterImage(photoJpeg);
    const grande = await sharp(Buffer.from(r.grande)).metadata();
    expect(grande).toMatchObject({ format: "webp", width: 1920, height: 1280 });
    expect(grande.exif).toBeUndefined();
    expect((await sharp(Buffer.from(r.vignette)).metadata()).width).toBe(640);
  });

  it("refuse ce qui n'est pas une image, même renommé", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.7 faux");
    expect(await codeDe(traiterImage(pdf))).toBe("metier");
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(await codeDe(traiterImage(svg))).toBe("metier");
  });
});

describe("dépôt et droits", () => {
  it("un responsable d'une autre communauté ne peut ni déposer ni voir", async () => {
    expect(await codeDe(deposerMedia(db, stockage, resp2, evenement, { octets: photoJpeg, type: "affiche" }))).toBe("introuvable");
    expect(await codeDe(mediasEvenement(db, resp2, evenement))).toBe("introuvable");
  });

  it("une photo exige l'accord des personnes ; une affiche non", async () => {
    expect(await codeDe(deposerMedia(db, stockage, resp1, evenement, { octets: photoJpeg, type: "photo" }))).toBe("validation");
    await deposerMedia(db, stockage, resp1, evenement, { octets: photoJpeg, type: "photo", legende: "Atelier en cours", consentement: true });
    await deposerMedia(db, stockage, resp1, evenement, { octets: photoJpeg, type: "affiche" });
    const vue = await mediasEvenement(db, resp1, evenement);
    expect(vue.affiche).not.toBeNull();
    expect(vue.photos).toHaveLength(1);
    expect(vue.photos[0]).toMatchObject({ legende: "Atelier en cours", largeur: 1920, hauteur: 1280 });
    expect(vue.gerer).toBe(true);
  });

  it("une nouvelle affiche remplace l'ancienne et efface ses fichiers", async () => {
    const [ancienne] = await db.select().from(eventMedia).where(and(eq(eventMedia.eventId, evenement), eq(eventMedia.kind, "affiche")));
    await deposerMedia(db, stockage, admin, evenement, { octets: photoJpeg, type: "affiche" });
    const affiches = await db.select().from(eventMedia).where(and(eq(eventMedia.eventId, evenement), eq(eventMedia.kind, "affiche")));
    expect(affiches).toHaveLength(1);
    expect(affiches[0]!.id).not.toBe(ancienne!.id);
    expect(await codeDe(stockage.lire(ancienne!.storageKey))).not.toBe("aucune erreur");
  });

  it("reste possible après validation du bilan, pas sur une communauté archivée", async () => {
    await db.update(events).set({ status: "realise", validatedAt: new Date(), validatedBy: admin.id }).where(eq(events.id, evenement));
    await deposerMedia(db, stockage, resp1, evenement, { octets: photoJpeg, type: "photo", consentement: true });
    const [club] = await db.select().from(communities).where(eq(communities.slug, "ancien-club-demo"));
    expect(club!.archivedAt).not.toBeNull();
    const [archive] = await db
      .insert(events)
      .values({ communityId: club!.id, title: "Ancien atelier", startsAt: new Date(), endsAt: new Date(), status: "realise", createdBy: admin.id })
      .returning();
    expect(await codeDe(deposerMedia(db, stockage, admin, archive!.id, { octets: photoJpeg, type: "affiche" }))).toBe("interdit");
  });
});

describe("lecture des images", () => {
  it("sans session : rien tant que l'événement n'est pas publié", async () => {
    const [m] = await db.select().from(eventMedia).where(eq(eventMedia.eventId, evenement)).limit(1);
    expect(await codeDe(lireMedia(db, stockage, null, m!.id, true))).toBe("introuvable");
    expect(await codeDe(lireMedia(db, stockage, resp2, m!.id, true))).toBe("introuvable");
    const privee = await lireMedia(db, stockage, resp1, m!.id, false);
    expect(privee.publique).toBe(false);
    expect(await mediasPublicsEvenement(db, evenement)).toEqual([]);

    await db.update(events).set({ publishedAt: new Date() }).where(eq(events.id, evenement));
    const publique = await lireMedia(db, stockage, null, m!.id, true);
    expect(publique.publique).toBe(true);
    expect((await sharp(Buffer.from(publique.octets)).metadata()).format).toBe("webp");
    expect((await mediasPublicsEvenement(db, evenement)).length).toBe(3);
  });

  it("l'album public ne liste que les événements publiés de communautés publiées", async () => {
    const tous = await albumsPublics(db);
    expect(tous.map((a) => a.evenementId)).toContain(evenement);
    expect(tous.find((a) => a.evenementId === evenement)!.total).toBe(2);
    expect((await albumsPublics(db, { communauteSlug: "lome-web-demo" })).length).toBeGreaterThan(0);
    await db.update(communities).set({ publishedAt: null }).where(eq(communities.slug, "lome-web-demo"));
    expect(await albumsPublics(db, { communauteSlug: "lome-web-demo" })).toEqual([]);
    await db.update(events).set({ publishedAt: null }).where(eq(events.id, evenement));
    expect((await albumsPublics(db)).map((a) => a.evenementId)).not.toContain(evenement);
  });
});

describe("suppression", () => {
  it("retire la photo et ses fichiers, journalisé ; refusé hors portée", async () => {
    const [m] = await db.select().from(eventMedia).where(and(eq(eventMedia.eventId, evenement), eq(eventMedia.kind, "photo"))).limit(1);
    expect(await codeDe(supprimerMedia(db, stockage, resp2, m!.id))).toBe("introuvable");
    await supprimerMedia(db, stockage, resp1, m!.id);
    expect(await db.select().from(eventMedia).where(eq(eventMedia.id, m!.id))).toHaveLength(0);
    expect(await codeDe(stockage.lire(m!.thumbKey))).not.toBe("aucune erreur");
    const traces = await db.select().from(auditLogs).where(eq(auditLogs.action, "media.supprime"));
    expect(traces).toHaveLength(1);
  });
});
