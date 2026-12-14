import { and, eq } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, type Acteur } from "@/lib/authz";
import { lireFiltresRapport, parametresRapport } from "@/lib/rapports";
import { listerCommunautesCourtes } from "@/server/communautes";
import { chargerRapport, csvEvenements, exporterRapport } from "@/server/rapports";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let nomsResp1: string[];
let nomsAutres: string[];

const MAINTENANT = new Date();
const filtresDe = (p: Record<string, string>, permises: { id: string }[]) => lireFiltresRapport(p, MAINTENANT, permises);

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  const toutes = await db.select({ id: communities.id, nom: communities.name }).from(communities);
  nomsResp1 = toutes.filter((c) => resp1.communauteIds.includes(c.id)).map((c) => c.nom);
  nomsAutres = toutes.filter((c) => !resp1.communauteIds.includes(c.id)).map((c) => c.nom);

  // Un bilan piégé dans une communauté du responsable 1 : formule de tableur et caractère hors Windows-1252.
  const hier = new Date(MAINTENANT.getTime() - 86_400_000);
  await db.insert(events).values({
    communityId: ids.communautes["lome-web-demo"]!,
    title: "=HYPERLINK(\"http://exemple.invalid\") Fusée 🚀 Lomé",
    type: "atelier",
    location: "Lomé",
    startsAt: new Date(hier.getTime() - 3 * 3_600_000),
    endsAt: hier,
    status: "realise",
    attendanceCount: 12,
    youthCount: null,
    createdBy: ids.utilisateurs.responsable1!,
    validatedAt: hier,
    validatedBy: ids.utilisateurs.admin!,
  });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("lecture des filtres", () => {
  it("ignore une communauté hors du périmètre, un domaine ou un type inconnus", () => {
    const f = filtresDe({ communaute: "00000000-0000-0000-0000-000000000000", domaine: "Astrologie", type: "fete", periode: "annee" }, [{ id: "a" }]);
    expect([f.communaute, f.domaine, f.type, f.periode.preset, f.inclureAttente]).toEqual([undefined, undefined, undefined, "annee", false]);
  });

  it("reproduit les mêmes filtres dans les liens d'export", () => {
    const f = filtresDe({ periode: "perso", du: "2026-02-01", au: "2026-04-30", domaine: "Données et IA", type: "atelier", attente: "1", communaute: "a" }, [{ id: "a" }]);
    const relu = filtresDe(Object.fromEntries(parametresRapport(f)), [{ id: "a" }]);
    expect(relu).toEqual(f);
  });
});

describe("contenu du rapport", () => {
  it("garde des totaux cohérents entre indicateurs, communautés et liste", async () => {
    const r = await chargerRapport(db, admin, filtresDe({}, []), MAINTENANT);
    expect(r.evenements).toHaveLength(r.actuel.evenements);
    expect(r.parCommunaute.reduce((s, c) => s + c.evenements, 0)).toBe(r.actuel.evenements);
    expect(r.parCommunaute.reduce((s, c) => s + c.participants, 0)).toBe(r.actuel.participants);
    expect(r.evenements.reduce((s, e) => s + (e.participants ?? 0), 0)).toBe(r.actuel.participants);
    expect(r.actuel.sansJeunes).toBeGreaterThanOrEqual(1);
    expect(r.filtres.map((x) => x.libelle)).toEqual(["Période", "Communauté", "Domaine", "Type d'événement", "Bilans retenus"]);
    expect(r.definitions.some((d) => d.terme === "Participations cumulées" && d.definition.includes("personnes distinctes"))).toBe(true);
  });

  it("applique les filtres de domaine et de type", async () => {
    const permises = await listerCommunautesCourtes(db, admin);
    const r = await chargerRapport(db, admin, filtresDe({ domaine: "Données et IA", type: "atelier" }, permises), MAINTENANT);
    const domaines = new Map((await db.select({ nom: communities.name, d: communities.domains }).from(communities)).map((c) => [c.nom, c.d]));
    expect(r.evenements.length).toBeGreaterThan(0);
    expect(r.evenements.every((e) => e.type === "atelier" && domaines.get(e.communaute)!.includes("Données et IA"))).toBe(true);
  });
});

describe("isolation des rapports", () => {
  it("un responsable n'exporte que ses communautés", async () => {
    const permises = await listerCommunautesCourtes(db, resp1);
    const r = await chargerRapport(db, resp1, filtresDe({}, permises), MAINTENANT);
    expect(r.evenements.length).toBeGreaterThan(0);
    expect(r.evenements.every((e) => nomsResp1.includes(e.communaute))).toBe(true);
    const csv = csvEvenements(r);
    for (const nom of nomsAutres) expect(csv).not.toContain(nom);
    expect(r.perimetre).not.toContain("Toutes les communautés");
  });

  it("un filtre forcé sur une autre communauté ne renvoie rien, même en contournant la lecture des filtres", async () => {
    const f = { ...filtresDe({}, []), communaute: ids.communautes["cybersecurite-lome-demo"] };
    const r = await chargerRapport(db, resp1, f, MAINTENANT);
    expect([r.actuel.evenements, r.evenements.length, r.parCommunaute.length, r.communautes.total]).toEqual([0, 0, 0, 0]);
  });
});

describe("exports", () => {
  it("produit un PDF valide, même avec des caractères hors de la police", async () => {
    const permises = await listerCommunautesCourtes(db, resp1);
    const { contenu, type, nom } = await exporterRapport(db, resp1, filtresDe({ periode: "annee" }, permises), "pdf", MAINTENANT);
    expect(type).toBe("application/pdf");
    expect(nom).toMatch(/^rapport-activite-annee-\d{4}-\d{2}-\d{2}\.pdf$/);
    const octets = contenu as Uint8Array;
    expect(new TextDecoder().decode(octets.slice(0, 5))).toBe("%PDF-");
    const relu = await PDFDocument.load(octets);
    expect(relu.getPageCount()).toBeGreaterThanOrEqual(2);
    expect(relu.getTitle()).toContain("Rapport d'activité");
  });

  it("neutralise les formules dans le CSV et ajoute le BOM", async () => {
    const permises = await listerCommunautesCourtes(db, resp1);
    const { contenu } = await exporterRapport(db, resp1, filtresDe({}, permises), "evenements", MAINTENANT);
    const csv = contenu as string;
    expect(csv.startsWith("﻿Date;Heure;Communauté")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://exemple.invalid"") Fusée 🚀 Lomé"`);
    expect(csv).not.toMatch(/;=HYPERLINK/);
  });

  it("journalise chaque export avec son format et ses filtres, sans contenu", async () => {
    const permises = await listerCommunautesCourtes(db, admin);
    await exporterRapport(db, admin, filtresDe({ domaine: "Cybersécurité" }, permises), "synthese", MAINTENANT);
    const lignes = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "rapport.exporte"), eq(auditLogs.actorId, admin.id)));
    expect(lignes).toHaveLength(1);
    expect(lignes[0]!.metadata).toMatchObject({ format: "synthese", filtres: ["domaine"], attente: false });
    expect(JSON.stringify(lignes[0]!.metadata)).not.toContain("Cybersécurité Lomé");
    const parResp = await db.select().from(auditLogs).where(and(eq(auditLogs.action, "rapport.exporte"), eq(auditLogs.actorId, resp1.id)));
    expect(parResp.map((l) => l.metadata.format).sort()).toEqual(["evenements", "pdf"]);
  });
});
