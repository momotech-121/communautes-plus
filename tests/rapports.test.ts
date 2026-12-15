import { and, eq } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, type Acteur } from "@/lib/authz";
import { lireFiltresRapport, parametresRapport } from "@/lib/rapports";
import { listerCommunautesCourtes } from "@/server/communautes";
import { chargerRapport, exporterRapport } from "@/server/rapports";
import { genererXlsxRapport } from "@/server/rapports-xlsx";
import { crc32 } from "@/server/xlsx";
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
    // L'archive n'est pas compressée : le texte XML des feuilles se lit directement.
    const classeur = new TextDecoder().decode(genererXlsxRapport(r));
    for (const nom of nomsResp1) expect(classeur).toContain(nom);
    for (const nom of nomsAutres) expect(classeur).not.toContain(nom);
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

  it("produit un classeur Excel valide : archive intègre, huit feuilles, styles", async () => {
    const permises = await listerCommunautesCourtes(db, resp1);
    const { contenu, type, nom } = await exporterRapport(db, resp1, filtresDe({}, permises), "excel", MAINTENANT);
    expect(type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(nom).toMatch(/\.xlsx$/);
    const entrees = lireZip(contenu);
    expect(entrees.map((e) => e.nom)).toEqual(
      expect.arrayContaining(["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/styles.xml", "xl/_rels/workbook.xml.rels", "xl/worksheets/sheet8.xml"]),
    );
    for (const e of entrees) expect(crc32(e.octets)).toBe(e.crc);
    const classeur = new TextDecoder().decode(entrees.find((e) => e.nom === "xl/workbook.xml")!.octets);
    expect([...classeur.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual(["Synthèse", "Évolution", "Année précédente", "Domaines", "Types", "Communautés", "Événements", "Méthodologie"]);
    const liste = new TextDecoder().decode(entrees.find((e) => e.nom === "xl/worksheets/sheet7.xml")!.octets);
    expect(liste).toMatch(/<autoFilter ref="A5:I\d+"\/>/);
    expect(liste).toContain('state="frozen"');
  });

  it("écrit une formule de l'utilisateur comme du texte, jamais comme une formule", async () => {
    const permises = await listerCommunautesCourtes(db, resp1);
    const { contenu } = await exporterRapport(db, resp1, filtresDe({}, permises), "excel", MAINTENANT);
    const liste = new TextDecoder().decode(lireZip(contenu).find((e) => e.nom === "xl/worksheets/sheet7.xml")!.octets);
    expect(liste).toContain(`t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;http://exemple.invalid&quot;) Fusée 🚀 Lomé</t>`);
    expect(liste).not.toContain("<f>");
  });

  it("journalise chaque export avec son format et ses filtres, sans contenu", async () => {
    const permises = await listerCommunautesCourtes(db, admin);
    await exporterRapport(db, admin, filtresDe({ domaine: "Cybersécurité" }, permises), "excel", MAINTENANT);
    const lignes = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "rapport.exporte"), eq(auditLogs.actorId, admin.id)));
    expect(lignes).toHaveLength(1);
    expect(lignes[0]!.metadata).toMatchObject({ format: "excel", filtres: ["domaine"], attente: false });
    expect(JSON.stringify(lignes[0]!.metadata)).not.toContain("Cybersécurité Lomé");
    const parResp = await db.select().from(auditLogs).where(and(eq(auditLogs.action, "rapport.exporte"), eq(auditLogs.actorId, resp1.id)));
    expect(parResp.map((l) => l.metadata.format).sort()).toEqual(["excel", "excel", "pdf"]);
  });
});

/** Lecteur zip minimal (entrées stockées) : parcourt le répertoire central. */
function lireZip(contenu: Uint8Array) {
  const v = new DataView(contenu.buffer, contenu.byteOffset, contenu.byteLength);
  let fin = contenu.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  expect(fin).toBeGreaterThanOrEqual(0);
  const nombre = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const entrees: { nom: string; crc: number; octets: Uint8Array }[] = [];
  for (let i = 0; i < nombre; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const crc = v.getUint32(p + 16, true);
    const taille = v.getUint32(p + 20, true);
    const lNom = v.getUint16(p + 28, true);
    const lExtra = v.getUint16(p + 30, true);
    const lCom = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nom = new TextDecoder().decode(contenu.slice(p + 46, p + 46 + lNom));
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    const donnees = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    entrees.push({ nom, crc, octets: contenu.slice(donnees, donnees + taille) });
    p += 46 + lNom + lExtra + lCom;
  }
  return entrees;
}
