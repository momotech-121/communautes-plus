import { eq, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { auditLogs, communities, eventCheckins, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import type { StatutEvenement } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { formaterTelephone, normaliserNom, normaliserTelephone } from "@/lib/validation/presences";
import { classeurPresences } from "@/server/presences-excel";
import {
  contexteExportPresences,
  enregistrerPresence,
  evenementsDuJour,
  exporterPresences,
  preparerExportPresences,
  purgerContactsPresences,
  statistiquesPresences,
  jetonPresence,
  jetonValide,
  listerPresences,
  regenererJetonPresence,
  REGLE_PRESENCE_IP,
  reporterPresencesDansBilan,
  retirerPresence,
} from "@/server/presences";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur; // Lomé Web, Données et IA
let resp2: Acteur; // Cyber Sécurité
let jeton: string;

// Mardi 15 décembre 2026, 10 h à Lomé (UTC).
const MAINTENANT = new Date("2026-12-15T10:00:00Z");
const h = (iso: string) => new Date(iso);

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

async function creerEvenement(titre: string, slug: string, debut: string, fin: string, status: StatutEvenement = "planifie") {
  const [c] = await db.select({ id: communities.id }).from(communities).where(eq(communities.slug, slug));
  const [e] = await db
    .insert(events)
    .values({ communityId: c!.id, title: titre, startsAt: h(debut), endsAt: h(fin), status, createdBy: admin.id })
    .returning({ id: events.id });
  return e!.id;
}

const presence = (evenementId: string, nom: string, extra: Record<string, unknown> = {}) => ({
  evenementId,
  nom,
  tranche: "jeune",
  consentement: true,
  ...extra,
});

let duJour: string;
let surDeuxJours: string;
let hier: string;
let demain: string;
let brouillon: string;
let annule: string;
let archive: string;
let autreCommunaute: string;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  duJour = await creerEvenement("Atelier du jour", "lome-web-demo", "2026-12-15T14:00:00Z", "2026-12-15T17:00:00Z");
  surDeuxJours = await creerEvenement("Hackathon sur deux jours", "donnees-ia-togo-demo", "2026-12-14T09:00:00Z", "2026-12-15T18:00:00Z");
  hier = await creerEvenement("Atelier d'hier", "lome-web-demo", "2026-12-14T14:00:00Z", "2026-12-14T17:00:00Z", "realise");
  demain = await creerEvenement("Atelier de demain", "lome-web-demo", "2026-12-16T09:00:00Z", "2026-12-16T12:00:00Z");
  brouillon = await creerEvenement("Brouillon du jour", "lome-web-demo", "2026-12-15T09:00:00Z", "2026-12-15T12:00:00Z", "brouillon");
  annule = await creerEvenement("Annulé du jour", "lome-web-demo", "2026-12-15T09:00:00Z", "2026-12-15T12:00:00Z", "annule");
  archive = await creerEvenement("Événement d'un club archivé", "ancien-club-demo", "2026-12-15T09:00:00Z", "2026-12-15T12:00:00Z");
  autreCommunaute = await creerEvenement("Atelier cyber du jour", "cybersecurite-lome-demo", "2026-12-15T08:00:00Z", "2026-12-15T11:00:00Z");
  jeton = await jetonPresence(db, admin);
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("code du QR", () => {
  it("est stable, réservé à l'Institut, et vérifié strictement", async () => {
    expect(await jetonPresence(db, admin)).toBe(jeton);
    expect(jeton.length).toBeGreaterThanOrEqual(24);
    expect(await codeDe(jetonPresence(db, resp1))).toBe("interdit");
    expect(await jetonValide(db, jeton)).toBe(true);
    expect(await jetonValide(db, `${jeton}x`)).toBe(false);
    expect(await jetonValide(db, "")).toBe(false);
    expect(await jetonValide(db, null)).toBe(false);
  });
});

describe("événements proposés", () => {
  it("seulement ceux du jour, planifiés ou réalisés, d'une communauté active", async () => {
    const proposes = (await evenementsDuJour(db, MAINTENANT)).map((e) => e.id);
    expect(proposes).toEqual(expect.arrayContaining([duJour, surDeuxJours, autreCommunaute]));
    for (const exclu of [hier, demain, brouillon, annule, archive]) expect(proposes).not.toContain(exclu);
  });
});

describe("déclaration de présence", () => {
  it("refuse un code absent ou faux, sans rien enregistrer", async () => {
    expect(await codeDe(enregistrerPresence(db, "faux", presence(duJour, "Ama Démo"), "10.0.0.1", MAINTENANT))).toBe("metier");
    expect(await codeDe(enregistrerPresence(db, null, presence(duJour, "Ama Démo"), "10.0.0.1", MAINTENANT))).toBe("metier");
    expect(await db.select().from(eventCheckins)).toHaveLength(0);
  });

  it("refuse un événement passé, à venir ou en brouillon", async () => {
    for (const id of [hier, demain, brouillon]) {
      expect(await codeDe(enregistrerPresence(db, jeton, presence(id, "Ama Démo"), "10.0.0.1", MAINTENANT))).toBe("metier");
    }
  });

  it("enregistre une présence et ignore le doublon, même écrit autrement", async () => {
    const r = await enregistrerPresence(db, jeton, presence(duJour, "Kossi  Amégah"), "10.0.0.2", MAINTENANT);
    expect(r).toEqual({ statut: "enregistree", evenement: "Atelier du jour" });
    const bis = await enregistrerPresence(db, jeton, presence(duJour, "kossi amegah", { tranche: "adulte" }), "10.0.0.2", MAINTENANT);
    expect(bis.statut).toBe("deja_enregistree");
    const lignes = await db.select().from(eventCheckins).where(eq(eventCheckins.eventId, duJour));
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ fullName: "Kossi Amégah", nameKey: "kossi amegah", isYouth: true });
  });

  it("exige un nom, une tranche d'âge et l'accord", async () => {
    expect(await codeDe(enregistrerPresence(db, jeton, presence(duJour, "X"), "10.0.0.3", MAINTENANT))).toBe("validation");
    expect(await codeDe(enregistrerPresence(db, jeton, presence(duJour, "Ama Démo", { tranche: "" }), "10.0.0.3", MAINTENANT))).toBe("validation");
    expect(await codeDe(enregistrerPresence(db, jeton, presence(duJour, "Ama Démo", { consentement: false }), "10.0.0.3", MAINTENANT))).toBe("validation");
  });

  it("limite les envois en rafale depuis une même adresse", async () => {
    const ip = "10.9.9.9";
    for (let i = 0; i < REGLE_PRESENCE_IP.max; i++) {
      await enregistrerPresence(db, jeton, presence(surDeuxJours, `Participant Rafale ${i}`), ip, MAINTENANT);
    }
    expect((await enregistrerPresence(db, jeton, presence(surDeuxJours, "Participant De Trop"), ip, MAINTENANT)).statut).toBe("limite");
    // Le compteur ne conserve qu'une empreinte : jamais l'adresse en clair.
    const { rows } = (await db.execute(sql`select key from rate_limits where key like 'presence:%'`)) as { rows: { key: string }[] };
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toContain(ip);
  });

  it("un code régénéré invalide l'ancien", async () => {
    const nouveau = await regenererJetonPresence(db, admin);
    expect(await codeDe(enregistrerPresence(db, jeton, presence(duJour, "Afi Démo"), "10.0.0.4", MAINTENANT))).toBe("metier");
    expect((await enregistrerPresence(db, nouveau, presence(duJour, "Afi Démo", { tranche: "adulte" }), "10.0.0.4", MAINTENANT)).statut).toBe("enregistree");
    expect(await codeDe(regenererJetonPresence(db, resp1))).toBe("interdit");
    jeton = nouveau;
  });
});

describe("liste nominative et bilan", () => {
  it("seuls le responsable de la communauté et l'Institut voient les noms", async () => {
    const vue = await listerPresences(db, resp1, duJour);
    expect(vue).toMatchObject({ total: 2, jeunes: 1 });
    expect(vue.liste.map((p) => p.nom)).toEqual(["Kossi Amégah", "Afi Démo"]);
    expect((await listerPresences(db, admin, duJour)).total).toBe(2);
    expect(await codeDe(listerPresences(db, resp2, duJour))).toBe("introuvable");
  });

  it("reporter dans le bilan recopie les décomptes et le journalise", async () => {
    expect(await codeDe(reporterPresencesDansBilan(db, resp2, duJour))).toBe("introuvable");
    expect(await reporterPresencesDansBilan(db, resp1, duJour)).toEqual({ total: 2, jeunes: 1 });
    const [e] = await db.select().from(events).where(eq(events.id, duJour));
    expect(e).toMatchObject({ attendanceCount: 2, youthCount: 1 });
  });

  it("retirer une présence ne journalise pas le nom ; un autre responsable est refusé", async () => {
    const [p] = await db.select().from(eventCheckins).where(eq(eventCheckins.nameKey, "afi demo"));
    expect(await codeDe(retirerPresence(db, resp2, p!.id))).toBe("introuvable");
    await retirerPresence(db, resp1, p!.id);
    expect(await db.select().from(eventCheckins).where(eq(eventCheckins.id, p!.id))).toHaveLength(0);
    const traces = await db.select().from(auditLogs).where(eq(auditLogs.action, "presence.retiree"));
    expect(traces).toHaveLength(1);
    expect(JSON.stringify(traces)).not.toMatch(/afi/i);
  });

  it("après validation par l'Institut, le responsable ne peut plus ni retirer ni reporter", async () => {
    await db.update(events).set({ status: "realise", validatedAt: new Date(), validatedBy: admin.id }).where(eq(events.id, duJour));
    const vue = await listerPresences(db, resp1, duJour);
    expect(vue.droits).toEqual({ retirer: false, reporter: false });
    expect(await codeDe(reporterPresencesDansBilan(db, resp1, duJour))).toBe("interdit");
    expect((await listerPresences(db, admin, duJour)).droits.reporter).toBe(true);
  });
});

describe("coordonnées des participants", () => {
  it("enregistre e-mail et téléphone au format international, tous deux facultatifs", async () => {
    await enregistrerPresence(
      db,
      jeton,
      presence(autreCommunaute, "Yawa Contact", { email: " Yawa@Exemple.TG ", indicatif: "+228", telephone: "90 12 34 56" }),
      "10.1.0.1",
      MAINTENANT,
    );
    await enregistrerPresence(db, jeton, presence(autreCommunaute, "Edem Sans Contact", { email: "", telephone: "" }), "10.1.0.1", MAINTENANT);
    const [avec] = await db.select().from(eventCheckins).where(eq(eventCheckins.nameKey, "yawa contact"));
    expect(avec).toMatchObject({ email: "yawa@exemple.tg", phone: "+22890123456" });
    const [sans] = await db.select().from(eventCheckins).where(eq(eventCheckins.nameKey, "edem sans contact"));
    expect(sans).toMatchObject({ email: null, phone: null });
  });

  it("refuse un e-mail ou un numéro invalide, et accepte un numéro déjà complet", async () => {
    const essai = (extra: Record<string, unknown>) =>
      codeDe(enregistrerPresence(db, jeton, presence(autreCommunaute, "Essai Numéro", extra), "10.1.0.2", MAINTENANT));
    expect(await essai({ email: "pas-une-adresse" })).toBe("validation");
    expect(await essai({ indicatif: "+228", telephone: "1234" })).toBe("validation");
    expect(await essai({ indicatif: "+228", telephone: "=1+1" })).toBe("validation");
    expect(await essai({ indicatif: "autre", telephone: "151 2345 6789" })).toBe("validation");
    expect(normaliserTelephone("+33", "06 12 34 56 78")).toEqual({ ok: true, valeur: "+33612345678" });
    expect(normaliserTelephone("autre", "+49 151 2345 6789")).toEqual({ ok: true, valeur: "+4915123456789" });
    expect(formaterTelephone("+22890123456")).toBe("+228 90 12 34 56");
  });

  it("une seconde déclaration complète les coordonnées manquantes sans écraser les existantes", async () => {
    await enregistrerPresence(db, jeton, presence(autreCommunaute, "Yawa Contact", { email: "autre@pirate.tg", indicatif: "+228", telephone: "99 99 99 99" }), "10.1.0.3", MAINTENANT);
    await enregistrerPresence(db, jeton, presence(autreCommunaute, "Edem Sans Contact", { email: "edem@exemple.tg" }), "10.1.0.3", MAINTENANT);
    const [yawa] = await db.select().from(eventCheckins).where(eq(eventCheckins.nameKey, "yawa contact"));
    expect(yawa).toMatchObject({ email: "yawa@exemple.tg", phone: "+22890123456" });
    const [edem] = await db.select().from(eventCheckins).where(eq(eventCheckins.nameKey, "edem sans contact"));
    expect(edem!.email).toBe("edem@exemple.tg");
  });

  it("la liste donne les coordonnées et les décomptes, dans la portée seulement", async () => {
    const vue = await listerPresences(db, resp2, autreCommunaute);
    expect(vue).toMatchObject({ total: 2, avecEmail: 2, avecTelephone: 1 });
    expect(await codeDe(listerPresences(db, resp1, autreCommunaute))).toBe("introuvable");
  });

  it("l'export CSV suit la portée, protège le tableur et ne journalise ni nom ni coordonnée", async () => {
    const csv = await exporterPresences(db, resp2, { evenementId: autreCommunaute });
    expect(csv.startsWith("﻿Communauté;Événement")).toBe(true);
    expect(csv).toContain("yawa@exemple.tg");
    expect(csv).toContain("(+228) 90 12 34 56");
    expect(await codeDe(exporterPresences(db, resp1, { evenementId: autreCommunaute }))).toBe("introuvable");

    // Export global : l'Institut voit tout, un responsable seulement ses communautés.
    const tout = await exporterPresences(db, admin);
    expect(tout).toContain("Yawa Contact");
    expect(tout).toContain("Kossi Amégah");
    const sien = await exporterPresences(db, resp1);
    expect(sien).toContain("Kossi Amégah");
    expect(sien).not.toContain("Yawa Contact");

    const traces = await db.select().from(auditLogs).where(eq(auditLogs.action, "presences.exportees"));
    expect(traces.length).toBe(3);
    expect(JSON.stringify(traces)).not.toMatch(/yawa|exemple\.tg|22890/i);
  });

  it("le classeur Excel porte les deux logos, les indicateurs et un tableau bordé, sans formule", async () => {
    const lignes = await preparerExportPresences(db, resp2, { evenementId: autreCommunaute, format: "xlsx" });
    // Un nom piégé reste un texte dans le classeur, jamais une formule.
    lignes.push({ ...lignes[0]!, nom: "=HYPERLINK(\"http://x\")", email: null, telephone: null });
    const ctx = await contexteExportPresences(db, resp2, autreCommunaute);
    expect(ctx.titre).toBe("Présences · Atelier cyber du jour");
    const tampon = await classeurPresences(lignes, ctx);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(tampon as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Présences")!;
    expect(ws.getImages()).toHaveLength(2);
    expect(ws.getCell("B1").value).toBe(ctx.titre);
    expect(ws.getCell("A7").value).toBe(3); // indicateur « Présences »
    const entete = ws.getCell("A10");
    expect(entete.value).toBe("Communauté");
    expect((entete.fill as { fgColor?: { argb?: string } }).fgColor?.argb).toBe("FF3558A2");
    expect(ws.getCell("D11").border?.bottom?.style).toBe("thin");
    expect(ws.getCell("F11").value).toMatchObject({ text: "yawa@exemple.tg", hyperlink: "mailto:yawa@exemple.tg" });
    expect(ws.getCell("G11").value).toBe("+228 90 12 34 56");
    const piege = ws.getCell("D13");
    expect(piege.type).toBe(ExcelJS.ValueType.String);
    expect(piege.value).toBe("=HYPERLINK(\"http://x\")");

    const [trace] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "presences.exportees"))
      .orderBy(sql`${auditLogs.createdAt} desc`)
      .limit(1);
    expect(trace!.metadata).toMatchObject({ format: "xlsx", lignes: 2 });
    expect(await codeDe(contexteExportPresences(db, resp1, autreCommunaute))).toBe("introuvable");
  });

  it("les indicateurs sont calculés en base sur la portée", async () => {
    const s = await statistiquesPresences(db, resp2);
    expect(s).toMatchObject({ total: 2, avecEmail: 2, avecTelephone: 1, evenements: 1 });
    expect((await statistiquesPresences(db, admin)).total).toBeGreaterThan(s.total);
  });

  it("efface les coordonnées un an après la fin de l'événement, en gardant le nom", async () => {
    await db.update(events).set({ startsAt: h("2025-10-01T09:00:00Z"), endsAt: h("2025-10-01T12:00:00Z") }).where(eq(events.id, autreCommunaute));
    await purgerContactsPresences(db, MAINTENANT);
    const lignes = await db.select().from(eventCheckins).where(eq(eventCheckins.eventId, autreCommunaute));
    expect(lignes).toHaveLength(2);
    expect(lignes.every((l) => l.email === null && l.phone === null)).toBe(true);
  });
});

describe("normalisation des noms", () => {
  it("ignore casse, accents, ponctuation et espaces", () => {
    expect(normaliserNom("  Éléonore   D'ALMEIDA ")).toBe("eleonore d almeida");
    expect(normaliserNom("Kodjo-Amégah")).toBe(normaliserNom("kodjo amegah"));
  });
});
