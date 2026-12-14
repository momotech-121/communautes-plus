import { CATEGORIES_AUDIT, LIBELLES_RESSOURCE, type CategorieAudit } from "@/lib/audit-libelles";
import { RESULTATS_AUDIT, type ResultatAudit } from "@/lib/constantes";
import type { FiltresJournal } from "@/server/journal";

// Lecture prudente des paramètres d'URL, commune à la page et à l'export :
// l'export applique exactement les filtres affichés à l'écran.

export type ParametresJournal = { categorie?: string; resultat?: string; acteur?: string; ressource?: string; id?: string; du?: string; au?: string; page?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export function lireFiltres(p: ParametresJournal): { filtres: FiltresJournal; propres: ParametresJournal } {
  const categorie = p.categorie && p.categorie in CATEGORIES_AUDIT ? (p.categorie as CategorieAudit) : undefined;
  const resultat = RESULTATS_AUDIT.includes(p.resultat as ResultatAudit) ? (p.resultat as ResultatAudit) : undefined;
  const acteur = p.acteur === "anonyme" || UUID.test(p.acteur ?? "") ? p.acteur : undefined;
  const ressource = p.ressource && p.ressource in LIBELLES_RESSOURCE ? p.ressource : undefined;
  const id = UUID.test(p.id ?? "") ? p.id : undefined;
  const du = JOUR.test(p.du ?? "") && !Number.isNaN(Date.parse(`${p.du}T00:00:00Z`)) ? p.du : undefined;
  const au = JOUR.test(p.au ?? "") && !Number.isNaN(Date.parse(`${p.au}T00:00:00Z`)) ? p.au : undefined;
  return {
    filtres: {
      categorie,
      resultat,
      acteur,
      typeRessource: ressource,
      idRessource: id,
      du: du ? new Date(`${du}T00:00:00Z`) : undefined,
      // Jour de fin inclus.
      au: au ? new Date(Date.parse(`${au}T00:00:00Z`) + 86400000) : undefined,
      page: Number(p.page) || 1,
    },
    propres: { categorie, resultat, acteur, ressource, id, du, au },
  };
}

export function versUrl(base: string, p: ParametresJournal) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}
