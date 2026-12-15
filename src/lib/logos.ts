/**
 * Adresse du logo d'une communauté, avec la date du logo pour que le navigateur recharge
 * un logo remplacé. L'espace de travail passe l'identifiant ; le portail public passe
 * l'adresse publique (slug), pour ne pas divulguer les identifiants internes.
 * Renvoie null quand la communauté n'a pas de logo : les initiales sont alors affichées.
 */
export function urlLogo(idOuSlug: string, majLe: Date | string | null | undefined): string | null {
  if (!majLe) return null;
  return `/api/communautes/${encodeURIComponent(idOuSlug)}/logo?v=${new Date(majLe).getTime()}`;
}
