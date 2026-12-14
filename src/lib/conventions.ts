import { SEUILS_ALERTE_PAR_DEFAUT, type StatutConvention } from "./constantes";

// Règles pures des conventions, sans base de données : testables isolément.
//
// Statut enregistré : en préparation, active, résiliée (choisi par l'Institut).
// Statut affiché : on y ajoute « expire bientôt » et « expirée », déduits de la date
// d'expiration d'une convention active. Ils ne sont jamais enregistrés, donc jamais faux.

export type StatutAffiche = "en_preparation" | "active" | "expire_bientot" | "expiree" | "resiliee";

export const STATUTS_AFFICHES: readonly StatutAffiche[] = ["en_preparation", "active", "expire_bientot", "expiree", "resiliee"];

export const LIBELLES_STATUT_CONVENTION: Record<StatutAffiche, string> = {
  en_preparation: "En préparation",
  active: "Active",
  expire_bientot: "Expire bientôt",
  expiree: "Expirée",
  resiliee: "Résiliée",
};

/**
 * Transitions autorisées du statut enregistré.
 * Une convention résiliée ne revient pas : on en crée une nouvelle (nouvelle référence).
 * Une convention expirée se renouvelle de la même façon, l'historique reste lisible.
 */
export const TRANSITIONS: Record<StatutConvention, readonly StatutConvention[]> = {
  en_preparation: ["active", "resiliee"],
  active: ["resiliee"],
  resiliee: [],
};

export const transitionPermise = (de: StatutConvention, vers: StatutConvention) => TRANSITIONS[de].includes(vers);

/** Date du jour à Lomé (UTC toute l'année), au format AAAA-MM-JJ. */
export const aujourdhuiLome = (maintenant = new Date()) => maintenant.toISOString().slice(0, 10);

export function joursAvant(date: string, aujourdhui: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${aujourdhui}T00:00:00Z`)) / 86_400_000);
}

export function normaliserSeuils(valeur: unknown): number[] {
  const liste = Array.isArray(valeur) ? valeur : [];
  const propres = [...new Set(liste.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 365))].sort((a, b) => b - a);
  return propres.length ? propres.slice(0, 5) : [...SEUILS_ALERTE_PAR_DEFAUT];
}

export function statutAffiche(c: { status: StatutConvention; expiresAt: string }, aujourdhui: string, seuils: readonly number[]): StatutAffiche {
  if (c.status !== "active") return c.status;
  const j = joursAvant(c.expiresAt, aujourdhui);
  if (j < 0) return "expiree";
  if (j <= Math.max(...seuils)) return "expire_bientot";
  return "active";
}

/** Plus petit seuil franchi (ex. 30 quand il reste 12 jours avec 90/30/7), ou null. */
export function seuilAtteint(jours: number, seuils: readonly number[]): number | null {
  if (jours < 0) return null;
  const franchis = seuils.filter((s) => jours <= s);
  return franchis.length ? Math.min(...franchis) : null;
}
