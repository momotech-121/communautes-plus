// Lecture humaine du journal : libellés, familles d'actions et lien vers la ressource.
// Module pur, partagé par l'écran, l'export CSV et les tests.

export const CATEGORIES_AUDIT = {
  securite: "Sécurité",
  comptes: "Comptes",
  communautes: "Communautés",
  evenements: "Événements",
  conventions: "Conventions",
  reglages: "Réglages, exports et IA",
} as const;
export type CategorieAudit = keyof typeof CATEGORIES_AUDIT;

type Definition = { libelle: string; categorie: CategorieAudit };

export const DEFINITIONS_AUDIT: Record<string, Definition> = {
  connexion: { libelle: "Connexion", categorie: "securite" },
  "connexion.refusee": { libelle: "Connexion refusée", categorie: "securite" },
  deconnexion: { libelle: "Déconnexion", categorie: "securite" },
  "mot_de_passe.change": { libelle: "Mot de passe changé", categorie: "securite" },
  "acces.refuse": { libelle: "Accès refusé", categorie: "securite" },
  "utilisateur.cree": { libelle: "Compte créé", categorie: "comptes" },
  "utilisateur.active": { libelle: "Compte réactivé", categorie: "comptes" },
  "utilisateur.desactive": { libelle: "Compte désactivé", categorie: "comptes" },
  "utilisateur.mot_de_passe_reinitialise": { libelle: "Mot de passe réinitialisé", categorie: "comptes" },
  "responsable.attribue": { libelle: "Responsable attribué", categorie: "comptes" },
  "responsable.retire": { libelle: "Responsable retiré", categorie: "comptes" },
  "demande_acces.recue": { libelle: "Demande d'accès reçue", categorie: "comptes" },
  "demande_acces.acceptee": { libelle: "Demande d'accès acceptée", categorie: "comptes" },
  "demande_acces.refusee": { libelle: "Demande d'accès refusée", categorie: "comptes" },
  "communaute.creee": { libelle: "Communauté créée", categorie: "communautes" },
  "communaute.modifiee": { libelle: "Communauté modifiée", categorie: "communautes" },
  "communaute.archivee": { libelle: "Communauté archivée", categorie: "communautes" },
  "communaute.restauree": { libelle: "Communauté restaurée", categorie: "communautes" },
  "communaute.logo_modifie": { libelle: "Logo de communauté ajouté ou remplacé", categorie: "communautes" },
  "communaute.logo_retire": { libelle: "Logo de communauté retiré", categorie: "communautes" },
  "evenement.cree": { libelle: "Événement déclaré", categorie: "evenements" },
  "evenement.modifie": { libelle: "Événement modifié", categorie: "evenements" },
  "evenement.valide": { libelle: "Bilan validé", categorie: "evenements" },
  "evenement.rouvert": { libelle: "Bilan rouvert", categorie: "evenements" },
  "evenement.supprime": { libelle: "Brouillon supprimé", categorie: "evenements" },
  "piece_jointe.deposee": { libelle: "Pièce jointe ajoutée", categorie: "evenements" },
  "piece_jointe.supprimee": { libelle: "Pièce jointe retirée", categorie: "evenements" },
  "presence.retiree": { libelle: "Présence retirée", categorie: "evenements" },
  "presences.exportees": { libelle: "Liste des présences exportée", categorie: "evenements" },
  "media.depose": { libelle: "Affiche ou photo ajoutée", categorie: "evenements" },
  "inscriptions.reglees": { libelle: "Inscriptions ouvertes ou fermées", categorie: "evenements" },
  "inscription.retiree": { libelle: "Inscription retirée", categorie: "evenements" },
  "inscriptions.exportees": { libelle: "Liste des inscrits exportée", categorie: "evenements" },
  "media.supprime": { libelle: "Affiche ou photo retirée", categorie: "evenements" },
  "evenement.publie": { libelle: "Événement publié", categorie: "evenements" },
  "evenement.depublie": { libelle: "Événement retiré du public", categorie: "evenements" },
  "communaute.publiee": { libelle: "Communauté publiée", categorie: "communautes" },
  "communaute.depubliee": { libelle: "Communauté retirée du public", categorie: "communautes" },
  "presence.code_regenere": { libelle: "QR code de présence régénéré", categorie: "securite" },
  "convention.creee": { libelle: "Convention créée", categorie: "conventions" },
  "convention.modifiee": { libelle: "Convention modifiée", categorie: "conventions" },
  "convention.consultee": { libelle: "Convention consultée", categorie: "conventions" },
  "convention.statut_change": { libelle: "Statut de convention changé", categorie: "conventions" },
  "convention.fichier_ajoute": { libelle: "Fichier de convention ajouté", categorie: "conventions" },
  "convention.fichier_remplace": { libelle: "Fichier de convention remplacé", categorie: "conventions" },
  "convention.telechargee": { libelle: "Convention téléchargée", categorie: "conventions" },
  "convention.archivee": { libelle: "Convention archivée", categorie: "conventions" },
  "convention.restauree": { libelle: "Convention restaurée", categorie: "conventions" },
  "reglages.seuils_alerte": { libelle: "Seuils d'alerte modifiés", categorie: "reglages" },
  "demonstration.vitrine": { libelle: "Démonstration remise en vitrine", categorie: "reglages" },
  "journal.exporte": { libelle: "Journal exporté", categorie: "reglages" },
  "rapport.exporte": { libelle: "Rapport exporté", categorie: "reglages" },
  "ia.generation": { libelle: "Génération IA demandée", categorie: "reglages" },
};

export const libelleAction = (action: string) => DEFINITIONS_AUDIT[action]?.libelle ?? action;
export const categorieAction = (action: string): CategorieAudit | null => DEFINITIONS_AUDIT[action]?.categorie ?? null;
export const actionsDeCategorie = (c: CategorieAudit) => Object.keys(DEFINITIONS_AUDIT).filter((a) => DEFINITIONS_AUDIT[a]!.categorie === c);

export const LIBELLES_RESSOURCE: Record<string, string> = {
  session: "Session",
  utilisateur: "Compte",
  demande_acces: "Demande d'accès",
  communaute: "Communauté",
  evenement: "Événement",
  convention: "Convention",
  reglage: "Réglage",
  journal: "Journal",
  rapport: "Rapport",
  presence: "Présences",
};

/** Lien interne vers la ressource, quand elle a une page. Jamais vers un fichier. */
export function lienRessource(type: string, id: string | null): string | null {
  if (!id) return null;
  switch (type) {
    case "utilisateur":
      return `/utilisateurs/${id}`;
    case "communaute":
      return `/communautes/${id}`;
    case "demande_acces":
      return "/utilisateurs/demandes?statut=toutes";
    case "evenement":
      return `/evenements/${id}`;
    case "convention":
      return `/conventions/${id}`;
    default:
      return null;
  }
}

export const LIBELLES_RESULTAT = { succes: "Réussi", refuse: "Refusé", erreur: "Erreur" } as const;

/** Mise en forme lisible des métadonnées (déjà nettoyées à l'écriture). */
export function resumeMetadonnees(m: unknown): string {
  if (!m || typeof m !== "object" || Array.isArray(m)) return "";
  return Object.entries(m as Record<string, unknown>)
    .map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(", ") : typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}
