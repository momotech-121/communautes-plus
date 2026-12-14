// Périodes du tableau de bord et des rapports. Lomé est en UTC toute l'année :
// les bornes sont calculées en UTC, sans décalage. La borne de fin est exclusive.

export const PRESETS_PERIODE = {
  mois: "Ce mois-ci",
  trimestre: "Ce trimestre",
  annee: "Cette année",
  "12mois": "12 derniers mois",
  perso: "Période choisie",
} as const;
export type PresetPeriode = keyof typeof PRESETS_PERIODE;

export type Granularite = "semaine" | "mois";

export type Periode = {
  preset: PresetPeriode;
  du: Date;
  au: Date; // exclusive
  /** Saisie AAAA-MM-JJ des bornes, fin incluse, pour réafficher les champs. */
  duSaisi: string;
  auSaisi: string;
  libelle: string;
  granularite: Granularite;
  /** Période de même durée juste avant, pour les comparaisons. */
  precedente: { du: Date; au: Date };
};

const JOUR = 86_400_000;
const utc = (a: number, m: number, j = 1) => new Date(Date.UTC(a, m, j));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function lireJour(v: string | undefined): Date | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || iso(d) !== v ? null : d;
}

export function resoudrePeriode(p: { periode?: string; du?: string; au?: string }, maintenant = new Date()): Periode {
  const a = maintenant.getUTCFullYear();
  const m = maintenant.getUTCMonth();
  let preset: PresetPeriode = p.periode && p.periode in PRESETS_PERIODE ? (p.periode as PresetPeriode) : "12mois";
  let du: Date;
  let au: Date;
  let libelle: string;

  const debutPerso = lireJour(p.du);
  const finPerso = lireJour(p.au);
  if (preset === "perso" && (!debutPerso || !finPerso || finPerso < debutPerso || finPerso.getTime() - debutPerso.getTime() > 5 * 366 * JOUR)) {
    // Période incomplète, inversée ou de plus de cinq ans : on revient au défaut plutôt que d'échouer.
    preset = "12mois";
  }

  switch (preset) {
    case "mois":
      du = utc(a, m);
      au = utc(a, m + 1);
      libelle = fmtMois.format(du);
      break;
    case "trimestre": {
      const t = Math.floor(m / 3);
      du = utc(a, t * 3);
      au = utc(a, t * 3 + 3);
      libelle = `${t + 1}${t === 0 ? "er" : "e"} trimestre ${a}`;
      break;
    }
    case "annee":
      du = utc(a, 0);
      au = utc(a + 1, 0);
      libelle = `Année ${a}`;
      break;
    case "perso":
      du = debutPerso!;
      au = new Date(finPerso!.getTime() + JOUR);
      libelle = `Du ${fmtJour.format(du)} au ${fmtJour.format(finPerso!)}`;
      break;
    default:
      du = utc(a, m - 11);
      au = utc(a, m + 1);
      libelle = "12 derniers mois";
  }

  const duree = au.getTime() - du.getTime();
  return {
    preset,
    du,
    au,
    duSaisi: iso(du),
    auSaisi: iso(new Date(au.getTime() - JOUR)),
    libelle,
    // Au-delà de trois mois, une colonne par semaine devient illisible.
    granularite: duree <= 93 * JOUR ? "semaine" : "mois",
    precedente: { du: new Date(du.getTime() - duree), au: du },
  };
}

/** Débuts de tranche (lundi ou 1er du mois) couvrant la période, y compris les tranches vides. */
export function tranches(p: Pick<Periode, "du" | "au" | "granularite">): Date[] {
  const sortie: Date[] = [];
  if (p.granularite === "mois") {
    for (let d = utc(p.du.getUTCFullYear(), p.du.getUTCMonth()); d < p.au; d = utc(d.getUTCFullYear(), d.getUTCMonth() + 1)) sortie.push(d);
  } else {
    // Semaine ISO : on recule jusqu'au lundi, comme date_trunc('week') dans PostgreSQL.
    const decalage = (p.du.getUTCDay() + 6) % 7;
    for (let d = new Date(p.du.getTime() - decalage * JOUR); d < p.au; d = new Date(d.getTime() + 7 * JOUR)) sortie.push(d);
  }
  return sortie;
}

export const cleTranche = (d: Date) => iso(d);
