// Logique du bouton « Retour », sans dépendance au navigateur pour être testée.
//
// Le bouton ramène à la page d'où l'on vient dans le site (historique tenu en session).
// Il saute les formulaires déjà quittés (créer, modifier, mot de passe) : revenir sur un
// formulaire envoyé n'a pas de sens. Sans historique utilisable, par exemple quand la page
// a été ouverte depuis un lien ou un favori, il remonte d'un niveau dans l'arborescence.

export type Destination = { href: string; libelle: string };

const RACINES = new Set(["/tableau-de-bord", "/public"]);

const SECTIONS: Record<string, string> = {
  "/tableau-de-bord": "Tableau de bord",
  "/communautes": "Communautés",
  "/evenements": "Événements",
  "/rapports": "Rapports",
  "/presences": "QR de présence",
  "/conventions": "Conventions",
  "/utilisateurs": "Utilisateurs",
  "/utilisateurs/demandes": "Demandes d'accès",
  "/journal": "Journal d'audit",
  "/mot-de-passe": "Mot de passe",
  "/affiche-presence": "Affiche du QR code",
  "/public": "Accueil du portail",
  "/public/agenda": "Agenda public",
  "/public/communautes": "Annuaire",
  "/public/archives": "Archives photos",
  "/connexion": "Connexion",
  "/demande-acces": "Demande d'accès",
};

// Fiche d'un élément : le libellé dépend de la section qui la contient.
const FICHES: Record<string, string> = {
  "/communautes": "Fiche de la communauté",
  "/evenements": "Fiche de l'événement",
  "/conventions": "Fiche de la convention",
  "/utilisateurs": "Fiche du compte",
  "/public/communautes": "Fiche de la communauté",
  "/public/evenements": "Fiche de l'événement",
};

const FORMULAIRES = /\/(nouveau|nouvelle|modifier)$|^\/mot-de-passe$|^\/connexion$|^\/demande-acces$/;

const sansRequete = (url: string) => url.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/";

export const estFormulaire = (url: string) => FORMULAIRES.test(sansRequete(url));

/** Nom lisible d'une page, pour l'étiquette du bouton. */
export function libelleDe(url: string): string {
  const chemin = sansRequete(url);
  if (SECTIONS[chemin]) return SECTIONS[chemin];
  const parent = chemin.slice(0, chemin.lastIndexOf("/"));
  if (FICHES[parent]) return FICHES[parent];
  return "Page précédente";
}

/** Page parente dans l'arborescence ; null pour les deux pages d'accueil. */
export function parentDe(url: string): Destination | null {
  const chemin = sansRequete(url);
  if (RACINES.has(chemin)) return null;
  // Un événement public relève de l'agenda (il n'y a pas de liste /public/evenements).
  if (chemin.startsWith("/public/evenements/")) return { href: "/public/agenda", libelle: SECTIONS["/public/agenda"]! };
  if (chemin.startsWith("/public/")) {
    const p = chemin.slice(0, chemin.lastIndexOf("/"));
    return { href: p, libelle: libelleDe(p) };
  }
  if (["/connexion", "/demande-acces", "/presence"].includes(chemin)) return { href: "/public", libelle: SECTIONS["/public"]! };
  const p = chemin.slice(0, chemin.lastIndexOf("/"));
  const href = p === "" ? "/tableau-de-bord" : p;
  return { href, libelle: libelleDe(href) };
}

const MAX = 30;

/**
 * Met à jour l'historique quand l'adresse change. Si l'adresse est l'avant-dernière,
 * c'est un retour (bouton du navigateur ou du site) : on dépile au lieu d'empiler.
 */
export function enregistrerVisite(pile: readonly string[], url: string): string[] {
  if (pile.at(-1) === url) return [...pile];
  if (pile.at(-2) === url) return pile.slice(0, -1);
  return [...pile, url].slice(-MAX);
}

/**
 * Où mène le bouton depuis l'adresse courante, et l'historique à garder une fois arrivé.
 * Les formulaires et la page courante elle-même (avec d'autres filtres) sont sautés.
 */
export function destinationRetour(pile: readonly string[], url: string): { destination: Destination | null; pile: string[] } {
  const courant = sansRequete(url);
  const base = pile.at(-1) === url ? pile.slice(0, -1) : [...pile];
  for (let i = base.length - 1; i >= 0; i--) {
    const candidat = base[i]!;
    if (estFormulaire(candidat) || sansRequete(candidat) === courant) continue;
    return { destination: { href: candidat, libelle: libelleDe(candidat) }, pile: base.slice(0, i + 1) };
  }
  const parent = parentDe(url);
  return { destination: parent, pile: parent ? [parent.href] : [] };
}
