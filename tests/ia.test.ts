import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { aiGenerations, auditLogs, communities, conventions, events, users } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { chiffresAVerifier, masquerCoordonnees, nombresDesDonnees } from "@/lib/ia";
import { lireFiltresRapport } from "@/lib/rapports";
import { listerCommunautesCourtes } from "@/server/communautes";
import { genererBrouillon, genererResume, REGLE_IA } from "@/server/ia";
import { ErreurIa, fournisseurGemini, type DemandeIa, type FournisseurIa } from "@/server/ia/fournisseur";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let evenementResp1: string;
let evenementAutre: string;

const RESUME_VALIDE = { resume: "Atelier d'initiation.", objectifs: ["Découvrir"], activites: [], resultats: [], pointsASuivre: ["Relancer"] };
const BROUILLON_VALIDE = {
  titre: "Projet de rapport",
  sections: [{ titre: "Synthèse", paragraphes: ["Texte."] }],
  limites: [],
};

/** Faux fournisseur : garde chaque demande et rejoue la réponse prévue. */
function faux(reponse: unknown | (() => unknown)) {
  const demandes: DemandeIa[] = [];
  const f: FournisseurIa = {
    nom: "Faux",
    modele: "faux-modele",
    async generer(d) {
      demandes.push(d);
      return typeof reponse === "function" ? (reponse as () => unknown)() : reponse;
    },
  };
  return { f, demandes };
}

const filtres = async (a: Acteur, p: Record<string, string> = {}) => lireFiltresRapport(p, new Date(), await listerCommunautesCourtes(db, a));

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  const avecCr = await db.select({ id: events.id, communaute: events.communityId }).from(events).where(eq(events.status, "realise"));
  evenementResp1 = avecCr.find((e) => resp1.communauteIds.includes(e.communaute))!.id;
  evenementAutre = avecCr.find((e) => !resp1.communauteIds.includes(e.communaute))!.id;
  await db
    .update(events)
    .set({
      reportText:
        "Atelier animé par une intervenante. Contact : awa.mensah@exemple.invalid ou +228 90 12 34 56. Inscriptions sur https://exemple.invalid/form?id=42. 24 participants, dont 15 jeunes.",
    })
    .where(eq(events.id, evenementResp1));
});

afterAll(async () => fermer());

beforeEach(async () => {
  await db.execute(sql`delete from rate_limits where key like 'ia:%'`);
});

describe("règles pures", () => {
  it("masque adresses, liens et numéros sans toucher aux effectifs ni aux dates", () => {
    const { texte, masques } = masquerCoordonnees(
      "Écrire à jean.dupont@exemple.invalid, au 90123456 ou au 0022890123456. Lien https://x.invalid/a?b=1. Le 12/03/2026, 1 780 participants en 2026.",
    );
    expect(masques).toBe(4);
    expect(texte).not.toMatch(/dupont|90123456|0022890123456|x\.invalid/);
    expect(texte).toContain("Le 12/03/2026, 1 780 participants en 2026.");
  });

  it("repère les chiffres absents des données, en lisant les nombres à la française", () => {
    const autorises = nombresDesDonnees({ total: 1780, part: 60, periode: { du: "2026-01-01" } });
    expect(chiffresAVerifier("1 780 participations, 60 % de jeunes, depuis janvier 2026.", autorises)).toEqual([]);
    expect(chiffresAVerifier("Soit 61 % et 1 790 participations.", autorises)).toEqual(["61", "1 790"]);
  });
});

describe("IA non configurée", () => {
  it("ne simule rien : refus explicite, trace non_configuree, aucun appel", async () => {
    await expect(genererResume(db, resp1, null, evenementResp1)).rejects.toThrow(/pas configurée/);
    const traces = await db.select().from(aiGenerations).where(eq(aiGenerations.userId, resp1.id));
    expect(traces.map((t) => t.status)).toContain("non_configuree");
  });
});

describe("résumé de compte rendu", () => {
  it("n'envoie que le compte rendu, coordonnées masquées, dans une balise de données", async () => {
    const { f, demandes } = faux(RESUME_VALIDE);
    const r = await genererResume(db, resp1, f, evenementResp1);
    expect(r.resume.pointsASuivre).toEqual(["Relancer"]);
    expect(r.masques).toBe(3);
    const envoye = demandes[0]!.donnees;
    expect(envoye).toContain("<compte_rendu>");
    expect(envoye).not.toMatch(/awa\.mensah|90 12 34 56|form\?id/);
    expect(envoye).toContain("24 participants, dont 15 jeunes");
    // Ni nom de compte, ni communauté, ni titre de l'événement.
    const [ev] = await db.select({ titre: events.title }).from(events).where(eq(events.id, evenementResp1));
    const noms = (await db.select({ n: users.name }).from(users)).map((u) => u.n);
    for (const interdit of [ev!.titre, ...noms]) expect(envoye).not.toContain(interdit);
  });

  it("refuse l'événement d'une autre communauté avant tout appel", async () => {
    const { f, demandes } = faux(RESUME_VALIDE);
    await expect(genererResume(db, resp1, f, evenementAutre)).rejects.toBeInstanceOf(ErreurAcces);
    expect(demandes).toHaveLength(0);
  });

  it("rejette une réponse hors schéma et la trace en erreur", async () => {
    const { f } = faux({ resume: "", objectifs: "pas une liste" });
    await expect(genererResume(db, admin, f, evenementResp1)).rejects.toThrow(/inutilisable/);
    const [t] = await db.select().from(aiGenerations).where(and(eq(aiGenerations.userId, admin.id), eq(aiGenerations.status, "erreur")));
    expect(t).toBeDefined();
  });

  it("traduit les erreurs du fournisseur", async () => {
    const { f } = faux(() => {
      throw new ErreurIa("quota", "quota");
    });
    await expect(genererResume(db, admin, f, evenementResp1)).rejects.toThrow(/quota/i);
  });

  it(`limite à ${REGLE_IA.max} générations par heure et par personne`, async () => {
    const { f, demandes } = faux(RESUME_VALIDE);
    for (let i = 0; i < REGLE_IA.max; i++) await genererResume(db, admin, f, evenementResp1);
    await expect(genererResume(db, admin, f, evenementResp1)).rejects.toBeInstanceOf(ErreurMetier);
    expect(demandes).toHaveLength(REGLE_IA.max);
  });
});

describe("brouillon de rapport", () => {
  it("un responsable n'envoie que les agrégats de ses communautés", async () => {
    const { f, demandes } = faux(BROUILLON_VALIDE);
    await genererBrouillon(db, resp1, f, await filtres(resp1));
    const envoye = demandes[0]!.donnees;
    const toutes = await db.select({ id: communities.id, nom: communities.name }).from(communities);
    for (const c of toutes) {
      if (resp1.communauteIds.includes(c.id)) expect(envoye).toContain(c.nom);
      else expect(envoye).not.toContain(c.nom);
    }
    const titres = (await db.select({ t: events.title }).from(events)).map((e) => e.t);
    for (const t of titres) expect(envoye).not.toContain(t);
  });

  it("l'administrateur n'envoie ni convention ni nom de compte", async () => {
    const { f, demandes } = faux(BROUILLON_VALIDE);
    await genererBrouillon(db, admin, f, await filtres(admin));
    const envoye = demandes[0]!.donnees;
    const cv = await db.select({ ref: conventions.reference, objet: conventions.purpose, notes: conventions.internalNotes }).from(conventions);
    expect(cv.length).toBeGreaterThan(0);
    for (const c of cv) for (const v of [c.ref, c.objet, c.notes].filter(Boolean)) expect(envoye).not.toContain(v);
    for (const u of await db.select({ n: users.name, e: users.email }).from(users)) {
      expect(envoye).not.toContain(u.n);
      expect(envoye).not.toContain(u.e);
    }
  });

  it("signale les chiffres du texte qui ne viennent pas des données", async () => {
    const { f } = faux({ ...BROUILLON_VALIDE, sections: [{ titre: "Synthèse", paragraphes: ["Hausse de 987 654 participations."] }] });
    const r = await genererBrouillon(db, admin, f, await filtres(admin));
    expect(r.aVerifier).toContain("987 654");
  });

  it("journalise la génération avec le volume, sans aucun contenu", async () => {
    const lignes = await db.select().from(auditLogs).where(and(eq(auditLogs.action, "ia.generation"), eq(auditLogs.actorId, resp1.id)));
    expect(lignes.length).toBeGreaterThanOrEqual(2);
    const texte = JSON.stringify(lignes.map((l) => l.metadata));
    expect(texte).not.toMatch(/participants|<compte_rendu>|Atelier|awa\.mensah|intervenante/);
    expect(lignes.every((l) => typeof l.metadata.caracteres === "number")).toBe(true);
  });
});

describe("adaptateur Gemini", () => {
  it("envoie la clé en en-tête, le schéma de réponse, et ignore les parties de réflexion", async () => {
    let appel: { url: string; init: RequestInit } | undefined;
    const fetchFaux = (async (url: string, init: RequestInit) => {
      appel = { url, init };
      return new Response(
        JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "réflexion", thought: true }, { text: '{"ok":true}' }] } }] }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const g = fournisseurGemini("cle-de-test", "gemini-3.1-flash-lite", fetchFaux);
    expect(await g.generer({ systeme: "s", donnees: "d", schema: { type: "object" } })).toEqual({ ok: true });
    expect(appel!.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
    expect(appel!.url).not.toContain("cle-de-test");
    expect((appel!.init.headers as Record<string, string>)["x-goog-api-key"]).toBe("cle-de-test");
    const corps = JSON.parse(String(appel!.init.body));
    expect(corps.generationConfig).toMatchObject({ responseMimeType: "application/json", responseJsonSchema: { type: "object" } });
  });

  it("traduit les statuts HTTP et les blocages", async () => {
    const avec = (status: number, corps: object = {}) =>
      fournisseurGemini("k", "m", (async () => new Response(JSON.stringify(corps), { status })) as unknown as typeof fetch);
    await expect(avec(429).generer({ systeme: "", donnees: "", schema: {} })).rejects.toMatchObject({ code: "quota" });
    await expect(avec(403).generer({ systeme: "", donnees: "", schema: {} })).rejects.toMatchObject({ code: "cle_refusee" });
    await expect(avec(503).generer({ systeme: "", donnees: "", schema: {} })).rejects.toMatchObject({ code: "indisponible" });
    await expect(avec(200, { promptFeedback: { blockReason: "SAFETY" } }).generer({ systeme: "", donnees: "", schema: {} })).rejects.toMatchObject({
      code: "bloquee",
    });
    await expect(avec(200, { candidates: [{ content: { parts: [{ text: "pas du json" }] } }] }).generer({ systeme: "", donnees: "", schema: {} })).rejects.toMatchObject({
      code: "reponse_invalide",
    });
  });
});
