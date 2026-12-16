/** Ce qu'il faut pour afficher un logo : son adresse et, si on les connaît, ses dimensions. */
export type LogoAffiche = { src: string; largeur: number | null; hauteur: number | null };

/** Colonnes de logo telles que les requêtes les sélectionnent (voir colonnesLogo côté serveur). */
export type ColonnesLogo = { logoMaj: Date | string | null; logoLargeur: number | null; logoHauteur: number | null };

/**
 * Logo d'une communauté à afficher, ou null quand elle n'en a pas : les initiales sont alors
 * affichées. L'adresse porte la date du logo pour que le navigateur recharge un logo remplacé.
 * L'espace de travail passe l'identifiant ; le portail public passe l'adresse publique (slug),
 * pour ne pas divulguer les identifiants internes.
 */
export function urlLogo(idOuSlug: string, c: ColonnesLogo): LogoAffiche | null {
  if (!c.logoMaj) return null;
  return {
    src: `/api/communautes/${encodeURIComponent(idOuSlug)}/logo?v=${new Date(c.logoMaj).getTime()}`,
    largeur: c.logoLargeur,
    hauteur: c.logoHauteur,
  };
}
