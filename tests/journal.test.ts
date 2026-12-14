import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { categorieAction, DEFINITIONS_AUDIT, lienRessource } from "@/lib/audit-libelles";
import { ACTIONS_AUDIT, journaliser } from "@/server/audit";
import { acteursDuJournal, celluleCsv, exporterJournal, lireJournal, syntheseJournal } from "@/server/journal";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    throw e;
  }
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  // Un responsable qui insiste sur des ressources interdites, et une tentative anonyme.
  for (let i = 0; i < 3; i++) {
    await journaliser(db, { acteurId: resp1.id, action: ACTIONS_AUDIT.accesRefuse, typeRessource: "convention", resultat: "refuse", metadonnees: { code: "interdit" } });
  }
  await journaliser(db, { acteurId: null, action: ACTIONS_AUDIT.connexionRefusee, typeRessource: "session", resultat: "refuse", metadonnees: { motif: "compte_inconnu" } });
  await journaliser(db, { acteurId: admin.id, action: ACTIONS_AUDIT.communauteModifiee, typeRessource: "communaute", idRessource: ids.communautes["lome-web-demo"], metadonnees: { champs: ["=HYPERLINK(\"x\")", "location"] } });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("accès au journal", () => {
  it("est refusé à un responsable, quelle que soit la fonction", async () => {
    expect(await code(lireJournal(db, resp1))).toBe("interdit");
    expect(await code(syntheseJournal(db, resp1))).toBe("interdit");
    expect(await code(acteursDuJournal(db, resp1))).toBe("interdit");
    expect(await code(exporterJournal(db, resp1))).toBe("interdit");
  });

  it("reste en ajout seul, même pour l'application", async () => {
    await expect(db.execute(sql`update audit_logs set action = 'falsifie'`)).rejects.toThrow();
    await expect(db.execute(sql`delete from audit_logs`)).rejects.toThrow();
  });
});

describe("lecture et filtres", () => {
  it("filtre par famille, résultat, acteur et ressource", async () => {
    const securite = await lireJournal(db, admin, { categorie: "securite" });
    expect(securite.lignes.every((l) => categorieAction(l.action) === "securite")).toBe(true);
    expect(securite.total).toBeGreaterThanOrEqual(4);

    const refus = await lireJournal(db, admin, { resultat: "refuse", acteur: resp1.id });
    expect(refus.total).toBe(3);
    expect(refus.lignes[0]!.acteur).toBe("Responsable Démo Un");

    const anonymes = await lireJournal(db, admin, { acteur: "anonyme" });
    expect(anonymes.lignes.some((l) => l.action === "connexion.refusee")).toBe(true);

    const communaute = await lireJournal(db, admin, { typeRessource: "communaute", idRessource: ids.communautes["lome-web-demo"] });
    expect(communaute.total).toBeGreaterThanOrEqual(1);

    const futur = await lireJournal(db, admin, { du: new Date(Date.now() + 86400000) });
    expect(futur.total).toBe(0);
  });

  it("signale un compte qui accumule les refus", async () => {
    const s = await syntheseJournal(db, admin);
    expect(s.semaine.refus).toBeGreaterThanOrEqual(4);
    expect(s.signaux.map((x) => x.acteurId)).toContain(resp1.id);
  });

  it("chaque action déclarée a un libellé et une famille", () => {
    for (const a of Object.values(ACTIONS_AUDIT)) expect(DEFINITIONS_AUDIT[a], a).toBeDefined();
    expect(lienRessource("convention", "abc")).toBe("/conventions/abc");
    expect(lienRessource("session", "abc")).toBeNull();
  });
});

describe("export CSV", () => {
  it("neutralise les formules et échappe les séparateurs", () => {
    expect(celluleCsv("=1+1")).toBe("'=1+1");
    expect(celluleCsv("@SOMME")).toBe("'@SOMME");
    expect(celluleCsv('a;b"c')).toBe('"a;b""c"');
    expect(celluleCsv(null)).toBe("");
  });

  it("produit un fichier lisible par Excel et journalise l'export", async () => {
    const r = await exporterJournal(db, admin, { categorie: "communautes" });
    expect(r.csv.startsWith("﻿Date (Lomé);Acteur;")).toBe(true);
    expect(r.csv).toContain("Communauté modifiée");
    expect(r.csv).not.toMatch(/;=HYPERLINK/);
    const [trace] = await db
      .select({ m: auditLogs.metadata })
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "journal.exporte"), eq(auditLogs.actorId, admin.id)));
    expect(trace!.m).toMatchObject({ lignes: r.lignes, tronque: false, filtres: ["categorie"] });
  });
});
