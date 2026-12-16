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
import { deposerLogo, lireLogo, recadrerLogos, retirerLogo } from "@/server/logos";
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

const dimensions = async (octets: Uint8Array) => {
  const m = await sharp(Buffer.from(octets)).metadata();
  return [m.width, m.height];
};
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const surFond = async (largeur: number, hauteur: number, fond: string | typeof transparent, dessin: { l: number; h: number; x: number; y: number }, format: "png" | "jpeg" | "webp" = "png") =>
  new Uint8Array(
    await sharp({ create: { width: largeur, height: hauteur, channels: 4, background: fond } })
      .composite([{ input: { create: { width: dessin.l, height: dessin.h, channels: 4, background: "#b9501f" } }, left: dessin.x, top: dessin.y }])
      .toFormat(format)
      .toBuffer(),
  );

describe("traitement du logo", () => {
  it("réencode en WebP, garde les proportions et la transparence, retire les métadonnées", async () => {
    const webp = await traiterLogo(logoPng);
    const m = await sharp(Buffer.from(webp)).metadata();
    // 1200 x 400 : ramené à 640 x 320 au plus, sans rembourrage carré.
    expect(m).toMatchObject({ format: "webp", width: COTE_LOGO * 2, height: Math.round((COTE_LOGO * 2) / 3), hasAlpha: true });
    expect(m.exif).toBeUndefined();
  });

  it("rogne les marges vides, transparentes ou blanches, autour du dessin", async () => {
    const large = await surFond(1600, 900, transparent, { l: 600, h: 200, x: 300, y: 350 });
    expect(await dimensions(await traiterLogo(large))).toEqual([600, 200]);
    const carreBlanc = await surFond(800, 800, "#ffffff", { l: 300, h: 300, x: 250, y: 250 }, "jpeg");
    const [l, h] = await dimensions(await traiterLogo(carreBlanc));
    expect(Math.abs(l! - 300)).toBeLessThanOrEqual(4);
    expect(Math.abs(h! - 300)).toBeLessThanOrEqual(4);
  });

  it("ne rogne pas un logo plein cadre sur fond de couleur", async () => {
    const badge = await surFond(400, 400, "#0f6b56", { l: 200, h: 80, x: 100, y: 160 });
    expect(await dimensions(await traiterLogo(badge))).toEqual([320, 320]);
  });

  it("respecte les logos en hauteur et n'agrandit pas les petits", async () => {
    const portrait = await surFond(300, 900, "#0f6b56", { l: 1, h: 1, x: 0, y: 0 });
    expect(await dimensions(await traiterLogo(portrait))).toEqual([107, 320]);
    const petit = await surFond(90, 60, "#5b4a9e", { l: 1, h: 1, x: 0, y: 0 });
    expect(await dimensions(await traiterLogo(petit))).toEqual([90, 60]);
  });

  it("recadre un logo de l'ancien format carré, et rejouer le traitement ne change plus rien", async () => {
    const ancien = await surFond(320, 320, transparent, { l: 320, h: 107, x: 0, y: 107 }, "webp");
    const recadre = await traiterLogo(ancien);
    expect(await dimensions(recadre)).toEqual([320, 107]);
    expect(await dimensions(await traiterLogo(recadre))).toEqual([320, 107]);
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
    expect(fiche!.logo!.src).toMatch(new RegExp(`^/api/communautes/${lomeWeb.slug}/logo\\?v=\\d+$`));
    expect(fiche!.logo).toMatchObject({ largeur: COTE_LOGO * 2, hauteur: Math.round((COTE_LOGO * 2) / 3) });
    // Le portail ne divulgue pas l'identifiant interne.
    expect(JSON.stringify(fiche)).not.toContain(lomeWeb.id);
    const liste = await communautesPubliques(db);
    expect(liste.find((c) => c.slug === lomeWeb.slug)!.logo).toEqual(fiche!.logo);
  });

  it("une communauté sans logo garde ses initiales (aucune URL)", async () => {
    const liste = await communautesPubliques(db);
    const sansLogo = liste.filter((c) => c.slug !== lomeWeb.slug);
    expect(sansLogo.length).toBeGreaterThan(0);
    expect(sansLogo.every((c) => c.logo === null)).toBe(true);
    expect(urlLogo("x", { logoMaj: null, logoLargeur: null, logoHauteur: null })).toBeNull();
  });

  it("retirer le logo remet les initiales et efface le fichier", async () => {
    const [avant] = await db.select({ cle: communities.logoKey }).from(communities).where(eq(communities.id, lomeWeb.id));
    expect(await codeDe(retirerLogo(db, stockage, resp2, lomeWeb.id))).toBe("introuvable");
    await retirerLogo(db, stockage, resp1, lomeWeb.id);
    const [c] = await db.select().from(communities).where(eq(communities.id, lomeWeb.id));
    expect(c).toMatchObject({ logoKey: null, logoUpdatedAt: null, logoLargeur: null, logoHauteur: null });
    expect(await codeDe(stockage.lire(avant!.cle!))).not.toBe("aucune erreur");
    expect((await communautePublique(db, lomeWeb.slug))!.logo).toBeNull();
    expect(await codeDe(lireLogo(db, stockage, admin, { id: lomeWeb.id }))).toBe("introuvable");
  });

  it("recadre une seule fois les logos de l'ancien format carré", async () => {
    const ancien = await surFond(320, 320, transparent, { l: 320, h: 107, x: 0, y: 107 }, "webp");
    const cle = `communautes/${lomeWeb.id}/${crypto.randomUUID()}`;
    await stockage.deposer(cle, ancien, "image/webp");
    await db.update(communities).set({ logoKey: cle, logoUpdatedAt: new Date(0) }).where(eq(communities.id, lomeWeb.id));

    expect(await recadrerLogos(db, stockage)).toEqual({ total: 1, recadres: 1, echecs: 0 });
    const [c] = await db.select().from(communities).where(eq(communities.id, lomeWeb.id));
    expect(c!.logoKey).not.toBe(cle);
    expect(c!.logoUpdatedAt!.getTime()).toBeGreaterThan(0);
    expect(await dimensions(await stockage.lire(c!.logoKey!))).toEqual([320, 107]);
    expect(c).toMatchObject({ logoLargeur: 320, logoHauteur: 107 });
    expect(await codeDe(stockage.lire(cle))).not.toBe("aucune erreur");
    // Relancé, il ne réécrit rien.
    expect(await recadrerLogos(db, stockage)).toEqual({ total: 1, recadres: 0, echecs: 0 });
    // Un logo déjà au bon format dont les dimensions manquent les retrouve, sans être réécrit.
    await db.update(communities).set({ logoLargeur: null, logoHauteur: null }).where(eq(communities.id, lomeWeb.id));
    expect(await recadrerLogos(db, stockage)).toEqual({ total: 1, recadres: 0, echecs: 0 });
    const [apres] = await db.select().from(communities).where(eq(communities.id, lomeWeb.id));
    expect(apres).toMatchObject({ logoKey: c!.logoKey, logoLargeur: 320, logoHauteur: 107 });
    await retirerLogo(db, stockage, admin, lomeWeb.id);
  });

  it("une communauté archivée ne peut plus changer de logo", async () => {
    await db.update(communities).set({ archivedAt: new Date() }).where(eq(communities.id, lomeWeb.id));
    expect(await codeDe(deposerLogo(db, stockage, admin, lomeWeb.id, logoPng))).toBe("interdit");
    await db.update(communities).set({ archivedAt: null }).where(eq(communities.id, lomeWeb.id));
  });
});
