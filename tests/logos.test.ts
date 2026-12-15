import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, communities } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { urlLogo } from "@/lib/logos";
import { COTE_LOGO, traiterLogo } from "@/server/images";
import { deposerLogo, lireLogo, retirerLogo } from "@/server/logos";
import { communautePublique, communautesPubliques } from "@/server/publication";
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
let lomeWeb: { id: string; slug: string };
let logoPng: Uint8Array;

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    return "autre";
  }
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  const ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  dossier = await mkdtemp(path.join(tmpdir(), "cplus-logos-"));
  stockage = creerStockageLocal(dossier);
  const [c] = await db.select({ id: communities.id, slug: communities.slug }).from(communities).where(eq(communities.slug, "lome-web-demo"));
  lomeWeb = c!;
  // Logo allongé à fond transparent, avec métadonnées.
  logoPng = new Uint8Array(
    await sharp({ create: { width: 1200, height: 400, channels: 4, background: { r: 53, g: 88, b: 162, alpha: 0.6 } } })
      .withExif({ IFD0: { Make: "Logiciel Démo" } })
      .png()
      .toBuffer(),
  );
}, 60_000);

afterAll(async () => {
  await fermer();
  await rm(dossier, { recursive: true, force: true });
});

describe("traitement du logo", () => {
  it("réencode en WebP carré de 320 px, garde la transparence, retire les métadonnées", async () => {
    const webp = await traiterLogo(logoPng);
    const m = await sharp(Buffer.from(webp)).metadata();
    expect(m).toMatchObject({ format: "webp", width: COTE_LOGO, height: COTE_LOGO, hasAlpha: true });
    expect(m.exif).toBeUndefined();
  });

  it("refuse un SVG ou un fichier qui n'est pas une image", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(await codeDe(traiterLogo(svg))).toBe("metier");
    expect(await codeDe(traiterLogo(new Uint8Array([1, 2, 3, 4])))).toBe("metier");
  });
});

describe("dépôt et retrait", () => {
  it("le responsable de la communauté dépose un logo ; un autre responsable est refusé", async () => {
    expect(await codeDe(deposerLogo(db, stockage, resp2, lomeWeb.id, logoPng))).toBe("introuvable");
    await deposerLogo(db, stockage, resp1, lomeWeb.id, logoPng);
    const [c] = await db.select().from(communities).where(eq(communities.id, lomeWeb.id));
    expect(c!.logoKey).toMatch(new RegExp(`^communautes/${lomeWeb.id}/[0-9a-f-]{36}$`));
    expect(c!.logoUpdatedAt).toBeInstanceOf(Date);
    const [trace] = await db.select().from(auditLogs).where(eq(auditLogs.action, "communaute.logo_modifie"));
    expect(trace).toMatchObject({ actorId: resp1.id, resourceId: lomeWeb.id });
  });

  it("remplacer un logo supprime l'ancien fichier du stockage", async () => {
    const [avant] = await db.select({ cle: communities.logoKey }).from(communities).where(eq(communities.id, lomeWeb.id));
    await deposerLogo(db, stockage, admin, lomeWeb.id, logoPng);
    expect(await codeDe(stockage.lire(avant!.cle!))).not.toBe("aucune erreur");
  });

  it("refuse une image vide ou trop lourde", async () => {
    expect(await codeDe(deposerLogo(db, stockage, resp1, lomeWeb.id, new Uint8Array()))).toBe("metier");
    expect(await codeDe(deposerLogo(db, stockage, resp1, lomeWeb.id, new Uint8Array(5 * 1024 * 1024)))).toBe("metier");
  });
});

describe("lecture et visibilité", () => {
  it("sans fiche publiée, seuls la portée et l'Institut voient le logo", async () => {
    await db.update(communities).set({ publishedAt: null }).where(eq(communities.id, lomeWeb.id));
    expect(await codeDe(lireLogo(db, stockage, null, { id: lomeWeb.id }))).toBe("introuvable");
    expect(await codeDe(lireLogo(db, stockage, null, { slug: lomeWeb.slug }))).toBe("introuvable");
    expect(await codeDe(lireLogo(db, stockage, resp2, { id: lomeWeb.id }))).toBe("introuvable");
    const r = await lireLogo(db, stockage, resp1, { id: lomeWeb.id });
    expect(r.publique).toBe(false);
    expect((await sharp(Buffer.from(r.octets)).metadata()).format).toBe("webp");
  });

  it("fiche publiée : le logo est public, par l'adresse publique, et le portail en donne l'URL", async () => {
    await db.update(communities).set({ publishedAt: new Date() }).where(eq(communities.id, lomeWeb.id));
    const r = await lireLogo(db, stockage, null, { slug: lomeWeb.slug });
    expect(r.publique).toBe(true);
    const fiche = await communautePublique(db, lomeWeb.slug);
    expect(fiche!.logo).toMatch(new RegExp(`^/api/communautes/${lomeWeb.slug}/logo\\?v=\\d+$`));
    // Le portail ne divulgue pas l'identifiant interne.
    expect(JSON.stringify(fiche)).not.toContain(lomeWeb.id);
    const liste = await communautesPubliques(db);
    expect(liste.find((c) => c.slug === lomeWeb.slug)!.logo).toBe(fiche!.logo);
  });

  it("une communauté sans logo garde ses initiales (aucune URL)", async () => {
    const liste = await communautesPubliques(db);
    const sansLogo = liste.filter((c) => c.slug !== lomeWeb.slug);
    expect(sansLogo.length).toBeGreaterThan(0);
    expect(sansLogo.every((c) => c.logo === null)).toBe(true);
    expect(urlLogo("x", null)).toBeNull();
  });

  it("retirer le logo remet les initiales et efface le fichier", async () => {
    const [avant] = await db.select({ cle: communities.logoKey }).from(communities).where(eq(communities.id, lomeWeb.id));
    expect(await codeDe(retirerLogo(db, stockage, resp2, lomeWeb.id))).toBe("introuvable");
    await retirerLogo(db, stockage, resp1, lomeWeb.id);
    const [c] = await db.select().from(communities).where(eq(communities.id, lomeWeb.id));
    expect(c).toMatchObject({ logoKey: null, logoUpdatedAt: null });
    expect(await codeDe(stockage.lire(avant!.cle!))).not.toBe("aucune erreur");
    expect((await communautePublique(db, lomeWeb.slug))!.logo).toBeNull();
    expect(await codeDe(lireLogo(db, stockage, admin, { id: lomeWeb.id }))).toBe("introuvable");
  });

  it("une communauté archivée ne peut plus changer de logo", async () => {
    await db.update(communities).set({ archivedAt: new Date() }).where(eq(communities.id, lomeWeb.id));
    expect(await codeDe(deposerLogo(db, stockage, admin, lomeWeb.id, logoPng))).toBe("interdit");
    await db.update(communities).set({ archivedAt: null }).where(eq(communities.id, lomeWeb.id));
  });
});
