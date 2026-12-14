import { z } from "zod";

// Partie pure de l'assistance IA : masquage des coordonnées, forme attendue des
// réponses et contrôle des chiffres. Aucun appel réseau ici, tout se teste à part.

export const LIMITE_COMPTE_RENDU = 12_000;

const COURRIEL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
// Au moins 8 chiffres, séparés ou non par des espaces, points ou tirets, avec indicatif
// facultatif : +228 90 12 34 56, 90-12-34-56, 0022890123456. Un effectif ou une année
// (« 1 780 », « 2026 ») reste intact.
const TELEPHONE = /(?<![\p{L}\p{N}])(?:\+|00)?\d(?:[\s.-]?\d){7,14}(?![\p{L}\p{N}])/gu;
const LIEN = /\bhttps?:\/\/\S+/gi;

/**
 * Retire du texte les coordonnées personnelles avant tout envoi à un fournisseur
 * externe. Les noms de personnes ne peuvent pas être repérés de façon fiable : l'écran
 * le rappelle et la consigne du modèle interdit de les reprendre.
 */
export function masquerCoordonnees(texte: string): { texte: string; masques: number } {
  let masques = 0;
  const remplacer = (motif: RegExp, par: string) => (s: string) =>
    s.replace(motif, () => {
      masques++;
      return par;
    });
  const sortie = [remplacer(COURRIEL, "[adresse masquée]"), remplacer(LIEN, "[lien masqué]"), remplacer(TELEPHONE, "[numéro masqué]")].reduce(
    (s, f) => f(s),
    texte,
  );
  return { texte: sortie, masques };
}

const ligne = z.string().trim().min(1).max(600);
const liste = z.array(ligne).max(12);

export const schemaResume = z.object({
  resume: z.string().trim().min(1).max(1500),
  objectifs: liste,
  activites: liste,
  resultats: liste,
  pointsASuivre: liste,
});
export type ResumeCompteRendu = z.infer<typeof schemaResume>;

export const schemaBrouillon = z.object({
  titre: z.string().trim().min(1).max(200),
  sections: z
    .array(z.object({ titre: z.string().trim().min(1).max(160), paragraphes: z.array(z.string().trim().min(1).max(2000)).min(1).max(6) }))
    .min(1)
    .max(8),
  limites: liste,
});
export type BrouillonRapport = z.infer<typeof schemaBrouillon>;

// Schémas JSON transmis au modèle pour contraindre sa réponse (même forme que Zod).
const jsonListe = { type: "array", items: { type: "string" } };
export const JSON_SCHEMA_RESUME = {
  type: "object",
  properties: { resume: { type: "string" }, objectifs: jsonListe, activites: jsonListe, resultats: jsonListe, pointsASuivre: jsonListe },
  required: ["resume", "objectifs", "activites", "resultats", "pointsASuivre"],
};
export const JSON_SCHEMA_BROUILLON = {
  type: "object",
  properties: {
    titre: { type: "string" },
    sections: {
      type: "array",
      items: { type: "object", properties: { titre: { type: "string" }, paragraphes: jsonListe }, required: ["titre", "paragraphes"] },
    },
    limites: jsonListe,
  },
  required: ["titre", "sections", "limites"],
};

/** Valeur numérique d'un nombre écrit à la française : « 1 780 », « 60,5 », « 1780 ». */
const normaliser = (brut: string) => Number(brut.replace(/[\s  ]/g, "").replace(",", "."));

/** Tous les nombres d'un texte, en valeurs. */
export function nombresDuTexte(texte: string): number[] {
  // Les groupes de milliers sont séparés par une espace (insécable ou non) de 3 chiffres.
  const motif = /\d{1,3}(?:[   ]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;
  return [...texte.matchAll(motif)].map((m) => normaliser(m[0]));
}

/** Nombres présents dans les données transmises, à n'importe quelle profondeur. */
export function nombresDesDonnees(donnees: unknown, acc = new Set<number>()): Set<number> {
  if (typeof donnees === "number") acc.add(donnees);
  else if (typeof donnees === "string") for (const n of nombresDuTexte(donnees)) acc.add(n);
  else if (Array.isArray(donnees)) for (const v of donnees) nombresDesDonnees(v, acc);
  else if (donnees && typeof donnees === "object") for (const v of Object.values(donnees)) nombresDesDonnees(v, acc);
  return acc;
}

/**
 * Chiffres du texte produit qui ne figurent pas dans les données transmises : soit un
 * calcul du modèle, soit une invention. L'écran les signale pour vérification.
 */
export function chiffresAVerifier(texte: string, autorises: Set<number>): string[] {
  const vus = new Set<string>();
  const motif = /\d{1,3}(?:[   ]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;
  for (const m of texte.matchAll(motif)) {
    const v = normaliser(m[0]);
    if (!autorises.has(v)) vus.add(m[0].replace(/[   ]/g, " "));
  }
  return [...vus];
}

/** Texte brut d'un brouillon, pour le copier ou le contrôler. */
export function texteBrouillon(b: BrouillonRapport): string {
  return [b.titre, ...b.sections.flatMap((s) => ["", s.titre, ...s.paragraphes]), "", "Limites", ...b.limites.map((l) => `• ${l}`)].join("\n");
}

export function texteResume(r: ResumeCompteRendu): string {
  const bloc = (titre: string, l: string[]) => (l.length ? ["", titre, ...l.map((x) => `• ${x}`)] : []);
  return [
    "Résumé",
    r.resume,
    ...bloc("Objectifs", r.objectifs),
    ...bloc("Activités réalisées", r.activites),
    ...bloc("Résultats", r.resultats),
    ...bloc("Points à suivre", r.pointsASuivre),
  ].join("\n");
}
