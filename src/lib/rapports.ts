// Filtres et vocabulaire des rapports. Module pur : partagé par la page, les routes
// d'export et les tests, pour que l'écran et les fichiers lisent les filtres de la même façon.

import { DOMAINES, LIBELLES_TYPE_EVENEMENT, TYPES_EVENEMENT, type TypeEvenement } from "./constantes";
import { resoudrePeriode, type Periode } from "./periode";

export type ParametresRapport = {
  periode?: string;
  du?: string;
  au?: string;
  communaute?: string;
  domaine?: string;
  type?: string;
  attente?: string;
};

export type FiltresRapport = {
  periode: Periode;
  communaute?: string;
  domaine?: string;
  type?: TypeEvenement;
  inclureAttente: boolean;
};

export const FORMATS_EXPORT = {
  pdf: { libelle: "Rapport PDF", extension: "pdf" },
  synthese: { libelle: "Synthèse CSV", extension: "csv" },
  evenements: { libelle: "Événements CSV", extension: "csv" },
} as const;
export type FormatExport = keyof typeof FORMATS_EXPORT;

export function estFormatExport(v: string | null): v is FormatExport {
  return v !== null && Object.hasOwn(FORMATS_EXPORT, v);
}

/**
 * Lit les paramètres d'URL. Toute valeur inconnue est ignorée : une communauté hors de la
 * liste permise, un domaine ou un type qui n'existe pas ne filtrent rien et ne lèvent rien.
 */
export function lireFiltresRapport(p: ParametresRapport, maintenant: Date, communautesPermises: { id: string }[]): FiltresRapport {
  const unique = (v: unknown) => (typeof v === "string" ? v : undefined);
  const communaute = unique(p.communaute);
  const domaine = unique(p.domaine);
  const type = unique(p.type);
  return {
    periode: resoudrePeriode({ periode: unique(p.periode), du: unique(p.du), au: unique(p.au) }, maintenant),
    communaute: communaute && communautesPermises.some((c) => c.id === communaute) ? communaute : undefined,
    domaine: domaine && (DOMAINES as readonly string[]).includes(domaine) ? domaine : undefined,
    type: type && (TYPES_EVENEMENT as readonly string[]).includes(type) ? (type as TypeEvenement) : undefined,
    inclureAttente: p.attente === "1",
  };
}

/** Paramètres d'URL qui reproduisent exactement ces filtres (lien d'export, lien de partage interne). */
export function parametresRapport(f: FiltresRapport): URLSearchParams {
  const u = new URLSearchParams();
  u.set("periode", f.periode.preset);
  if (f.periode.preset === "perso") {
    u.set("du", f.periode.duSaisi);
    u.set("au", f.periode.auSaisi);
  }
  if (f.communaute) u.set("communaute", f.communaute);
  if (f.domaine) u.set("domaine", f.domaine);
  if (f.type) u.set("type", f.type);
  if (f.inclureAttente) u.set("attente", "1");
  return u;
}

const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Filtres en clair, dans l'ordre où le rapport les imprime. */
export function libellesFiltres(f: FiltresRapport, nomCommunaute?: string): { libelle: string; valeur: string }[] {
  const fin = new Date(f.periode.au.getTime() - 86_400_000);
  return [
    { libelle: "Période", valeur: `${f.periode.libelle} (du ${fmtJour.format(f.periode.du)} au ${fmtJour.format(fin)})` },
    { libelle: "Communauté", valeur: nomCommunaute ?? "Toutes celles du périmètre" },
    { libelle: "Domaine", valeur: f.domaine ?? "Tous" },
    { libelle: "Type d'événement", valeur: f.type ? LIBELLES_TYPE_EVENEMENT[f.type] : "Tous" },
    { libelle: "Bilans retenus", valeur: f.inclureAttente ? "Validés et en attente de validation" : "Validés par l'Institut seulement" },
  ];
}

/** Définitions imprimées dans chaque rapport et dans la synthèse CSV. */
export const DEFINITIONS_INDICATEURS: { terme: string; definition: string }[] = [
  {
    terme: "Événement compté",
    definition:
      "Événement au statut « réalisé » dont la date de début tombe dans la période et dont le bilan a été validé par l'Institut. Lorsque le rapport l'indique dans ses critères, les bilans en attente de validation sont également retenus. Les brouillons, les événements planifiés et les événements annulés ne sont jamais comptés.",
  },
  {
    terme: "Participations cumulées",
    definition:
      "Somme des présences déclarées dans les bilans. Une même personne venue à trois événements compte trois fois : ce n'est pas un nombre de personnes distinctes, faute de liste nominative.",
  },
  {
    terme: "Jeunes bénéficiaires",
    definition: "Somme des effectifs « jeunes » déclarés dans les bilans, quand la donnée a été renseignée. Même réserve sur les doublons.",
  },
  {
    terme: "Communautés actives",
    definition: "Communautés non archivées au statut « active » dans le périmètre, à la date d'établissement du rapport.",
  },
  {
    terme: "Répartition par domaine",
    definition: "Un événement compte pour chacun des domaines de sa communauté : la somme peut dépasser le nombre d'événements.",
  },
  {
    terme: "Période précédente",
    definition: "Période de même durée qui se termine juste avant le début de la période choisie.",
  },
];
