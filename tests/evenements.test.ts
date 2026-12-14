import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { detecterType, nettoyerNomFichier } from "@/lib/fichiers";
import {
  chargerEvenement,
  creerEvenement,
  deposerPieceJointe,
  listerEvenements,
  lirePieceJointe,
  modifierEvenement,
  rouvrirEvenement,
  supprimerEvenement,
  supprimerPieceJointe,
  validerEvenement,
} from "@/server/evenements";
import { creerStockageLocal } from "@/server/stockage/local";
import type { Stockage } from "@/server/stockage/types";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let resp2: Acteur;
let stockage: Stockage;
let dossier: string;

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof Error && e.name === "ZodError") return "validation";
    throw e;
  }
};

const PDF = new Uint8Array([...Buffer.from("%PDF-1.7\n"), ...Buffer.from("contenu de démonstration")]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const HTML = new Uint8Array(Buffer.from("<html><script>alert(1)</script></html>"));

const lomeWeb = () => ids.communautes["lome-web-demo"]!;
const cyber = () => ids.communautes["cybersecurite-lome-demo"]!;

const saisie = (communityId: string, sur: Record<string, unknown> = {}) => ({
  communityId,
  title: "[DÉMO] Atelier de test",
  type: "atelier",
  status: "planifie",
  startsAt: "2027-03-10T09:00",
  endsAt: "2027-03-10T12:00",
  ...sur,
});

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  dossier = await mkdtemp(path.join(tmpdir(), "cplus-stockage-"));
  stockage = creerStockageLocal(dossier);
}, 60_000);

afterAll(async () => {
  await fermer();
  await rm(dossier, { recursive: true, force: true });
});

describe("isolation des événements", () => {
  it("un responsable ne liste que les événements de ses communautés", async () => {
    const r = await listerEvenements(db, resp2, {});
    expect(r.total).toBeGreaterThan(0);
    expect(new Set(r.lignes.map((l) => l.communauteId))).toEqual(new Set([cyber()]));
  });

  it("filtrer sur la communauté d'un autre ne renvoie rien", async () => {
    const r = await listerEvenements(db, resp2, { communaute: lomeWeb() });
    expect(r.total).toBe(0);
  });

  it("la fiche d'un événement d'une autre communauté est introuvable", async () => {
    const [autre] = await db.select({ id: events.id }).from(events).where(eq(events.communityId, lomeWeb())).limit(1);
    expect(await code(chargerEvenement(db, resp2, autre!.id))).toBe("introuvable");
    expect(await code(modifierEvenement(db, resp2, autre!.id, saisie(lomeWeb())))).toBe("introuvable");
  });

  it("déclarer un événement pour une autre communauté est refusé", async () => {
    expect(await code(creerEvenement(db, resp2, saisie(lomeWeb())))).toBe("introuvable");
  });
});

describe("déclaration et validation", () => {
  it("valide les saisies incohérentes", async () => {
    expect(await code(creerEvenement(db, resp1, saisie(lomeWeb(), { endsAt: "2027-03-09T09:00" })))).toBe("validation");
    expect(await code(creerEvenement(db, resp1, saisie(lomeWeb(), { status: "realise", attendanceCount: 10 })))).toBe("validation");
    expect(
      await code(
        creerEvenement(db, resp1, saisie(lomeWeb(), { status: "realise", startsAt: "2026-01-10T09:00", endsAt: "2026-01-10T12:00", attendanceCount: 10, youthCount: 12 })),
      ),
    ).toBe("validation");
    expect(await code(creerEvenement(db, resp1, saisie(lomeWeb(), { type: "fete" })))).toBe("validation");
  });

  it("le responsable déclare, l'Institut valide, le responsable ne peut plus modifier", async () => {
    const { id } = await creerEvenement(
      db,
      resp1,
      saisie(lomeWeb(), { status: "realise", startsAt: "2026-02-10T09:00", endsAt: "2026-02-10T12:00", attendanceCount: 30, youthCount: 20 }),
    );
    let f = await chargerEvenement(db, resp1, id);
    expect(f.evenement.validatedAt).toBeNull();
    expect(f.droits.modifier).toBe(true);

    expect(await code(validerEvenement(db, resp1, id))).toBe("interdit");
    await validerEvenement(db, admin, id);
    expect(await code(validerEvenement(db, admin, id))).toBe("metier");

    f = await chargerEvenement(db, resp1, id);
    expect(f.droits.modifier).toBe(false);
    expect(await code(modifierEvenement(db, resp1, id, saisie(lomeWeb(), { title: "Changé" })))).toBe("interdit");

    await rouvrirEvenement(db, admin, id);
    expect((await chargerEvenement(db, resp1, id)).droits.modifier).toBe(true);

    const journal = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(and(eq(auditLogs.resourceType, "evenement"), eq(auditLogs.resourceId, id)));
    expect(journal.map((j) => j.action).sort()).toEqual(["evenement.cree", "evenement.rouvert", "evenement.valide"]);
  });

  it("un événement réalisé saisi par l'Institut est validé d'office", async () => {
    const { id } = await creerEvenement(
      db,
      admin,
      saisie(cyber(), { status: "realise", startsAt: "2026-02-11T09:00", endsAt: "2026-02-11T12:00", attendanceCount: 12 }),
    );
    expect((await chargerEvenement(db, admin, id)).evenement.validatedAt).not.toBeNull();
  });

  it("repasser un événement validé en planifié retire la validation", async () => {
    const { id } = await creerEvenement(
      db,
      admin,
      saisie(cyber(), { status: "realise", startsAt: "2026-02-12T09:00", endsAt: "2026-02-12T12:00", attendanceCount: 12 }),
    );
    await modifierEvenement(db, admin, id, saisie(cyber(), { status: "annule", startsAt: "2026-02-12T09:00", endsAt: "2026-02-12T12:00" }));
    expect((await chargerEvenement(db, admin, id)).evenement.validatedAt).toBeNull();
  });

  it("refuse de changer la communauté organisatrice", async () => {
    const { id } = await creerEvenement(db, admin, saisie(cyber()));
    expect(await code(modifierEvenement(db, admin, id, saisie(lomeWeb())))).toBe("metier");
  });

  it("ne supprime que les brouillons", async () => {
    const planifie = await creerEvenement(db, resp1, saisie(lomeWeb()));
    expect(await code(supprimerEvenement(db, stockage, resp1, planifie.id))).toBe("metier");
    const brouillon = await creerEvenement(db, resp1, saisie(lomeWeb(), { status: "brouillon" }));
    expect(await code(supprimerEvenement(db, stockage, resp2, brouillon.id))).toBe("introuvable");
    await supprimerEvenement(db, stockage, resp1, brouillon.id);
    expect(await code(chargerEvenement(db, admin, brouillon.id))).toBe("introuvable");
  });
});

describe("pièces jointes", () => {
  it("détecte le type réel et refuse un contenu déguisé", () => {
    expect(detecterType(PDF, "bilan.pdf")?.mime).toBe("application/pdf");
    expect(detecterType(PNG, "photo.png")?.mime).toBe("image/png");
    expect(detecterType(HTML, "bilan.pdf")).toBeNull();
    expect(detecterType(PDF, "bilan.png")).toBeNull();
    expect(detecterType(PDF, "bilan.exe")).toBeNull();
    expect(nettoyerNomFichier("..\\..\\etc/pass\u0000wd.pdf", "pdf")).toBe("passwd.pdf");
  });

  it("dépose, relit et supprime dans la portée, sans exposer le fichier aux autres", async () => {
    const { id: ev } = await creerEvenement(db, resp1, saisie(lomeWeb()));
    expect(await code(deposerPieceJointe(db, stockage, resp1, ev, { nom: "piege.pdf", octets: HTML }))).toBe("metier");
    expect(await code(deposerPieceJointe(db, stockage, resp2, ev, { nom: "bilan.pdf", octets: PDF }))).toBe("introuvable");

    const { id: piece } = await deposerPieceJointe(db, stockage, resp1, ev, { nom: "Bilan atelier.pdf", octets: PDF });
    const lu = await lirePieceJointe(db, stockage, admin, piece);
    expect(lu.mime).toBe("application/pdf");
    expect(Buffer.from(lu.octets).equals(Buffer.from(PDF))).toBe(true);

    expect(await code(lirePieceJointe(db, stockage, resp2, piece))).toBe("introuvable");
    expect(await code(supprimerPieceJointe(db, stockage, resp2, piece))).toBe("introuvable");

    await supprimerPieceJointe(db, stockage, resp1, piece);
    expect(await code(lirePieceJointe(db, stockage, admin, piece))).toBe("introuvable");
    expect(await readdir(path.join(dossier, "evenements", ev))).toEqual([]);
  });

  it("refuse un fichier trop lourd et une clé de stockage forgée", async () => {
    const { id: ev } = await creerEvenement(db, resp1, saisie(lomeWeb()));
    const lourd = new Uint8Array(4 * 1024 * 1024 + 1);
    lourd.set(PDF);
    expect(await code(deposerPieceJointe(db, stockage, resp1, ev, { nom: "gros.pdf", octets: lourd }))).toBe("metier");
    await expect(stockage.lire("evenements/../../secret")).rejects.toThrow();
  });
});
