// Vocabulaires fixes partagés entre la base, la validation et l'interface.

// Domaine réservé des comptes fictifs : .invalid ne peut jamais exister sur Internet.
export const DOMAINE_DEMO = "demo.communautes-plus.invalid";

export const ROLES = ["admin", "responsable"] as const;
export type Role = (typeof ROLES)[number];

export const STATUTS_UTILISATEUR = ["actif", "desactive"] as const;
export type StatutUtilisateur = (typeof STATUTS_UTILISATEUR)[number];

export const STATUTS_COMMUNAUTE = ["active", "inactive"] as const;
export type StatutCommunaute = (typeof STATUTS_COMMUNAUTE)[number];

export const TYPES_EVENEMENT = ["atelier", "formation", "conference", "meetup", "hackathon", "autre"] as const;
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number];

export const LIBELLES_TYPE_EVENEMENT: Record<TypeEvenement, string> = {
  atelier: "Atelier",
  formation: "Formation",
  conference: "Conférence",
  meetup: "Meetup",
  hackathon: "Hackathon",
  autre: "Autre",
};

export const STATUTS_EVENEMENT = ["brouillon", "planifie", "realise", "annule"] as const;
export type StatutEvenement = (typeof STATUTS_EVENEMENT)[number];

export const LIBELLES_STATUT_EVENEMENT: Record<StatutEvenement, string> = {
  brouillon: "Brouillon",
  planifie: "Planifié",
  realise: "Réalisé",
  annule: "Annulé",
};

// Statuts enregistrés. "Expire bientôt" et "expirée" sont calculés à partir de la date d'expiration.
export const STATUTS_CONVENTION = ["en_preparation", "active", "resiliee"] as const;
export type StatutConvention = (typeof STATUTS_CONVENTION)[number];

export const RESULTATS_AUDIT = ["succes", "refuse", "erreur"] as const;
export type ResultatAudit = (typeof RESULTATS_AUDIT)[number];

export const TYPES_GENERATION_IA = ["resume_compte_rendu", "brouillon_rapport"] as const;
export type TypeGenerationIa = (typeof TYPES_GENERATION_IA)[number];

export const STATUTS_GENERATION_IA = ["reussie", "erreur", "non_configuree"] as const;
export const STATUTS_DEMANDE_ACCES = ["en_attente", "acceptee", "refusee"] as const;
export type StatutDemandeAcces = (typeof STATUTS_DEMANDE_ACCES)[number];

export const DOMAINES = [
  "Développement web",
  "Développement mobile",
  "Données et IA",
  "Cybersécurité",
  "Réseaux et cloud",
  "Design et produit",
  "Robotique et objets connectés",
  "Logiciel libre",
  "Entrepreneuriat numérique",
  "Inclusion et jeunesse",
] as const;
export type Domaine = (typeof DOMAINES)[number];

// Seuils d'alerte d'expiration des conventions, en jours (valeurs initiales du cahier des charges).
export const SEUILS_ALERTE_PAR_DEFAUT = [90, 30, 7] as const;
