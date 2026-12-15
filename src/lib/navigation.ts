import type { Role } from "./constantes";

// Sections de l'application. Une section n'apparaît que lorsqu'elle existe vraiment
// et que le rôle y a accès (le contrôle réel reste fait côté serveur par chaque page).
export type Section = { href: string; libelle: string; court: string; roles: readonly Role[] };
export type Raccourci = { href: string; libelle: string; motsCles: string; roles: readonly Role[] };

export const SECTIONS: readonly Section[] = [
  { href: "/tableau-de-bord", libelle: "Tableau de bord", court: "Accueil", roles: ["admin", "responsable"] },
  { href: "/communautes", libelle: "Communautés", court: "Communautés", roles: ["admin", "responsable"] },
  { href: "/evenements", libelle: "Événements", court: "Agenda", roles: ["admin", "responsable"] },
  { href: "/rapports", libelle: "Rapports", court: "Rapports", roles: ["admin", "responsable"] },
  { href: "/presences", libelle: "QR de présence", court: "Présences", roles: ["admin"] },
  { href: "/conventions", libelle: "Conventions", court: "Conventions", roles: ["admin"] },
  { href: "/utilisateurs", libelle: "Utilisateurs", court: "Comptes", roles: ["admin"] },
  { href: "/journal", libelle: "Journal d'audit", court: "Journal", roles: ["admin"] },
];

export const RACCOURCIS: readonly Raccourci[] = [
  { href: "/evenements/nouveau", libelle: "Déclarer un événement", motsCles: "nouvel atelier meetup formation créer", roles: ["admin", "responsable"] },
  { href: "/evenements?avalider=1", libelle: "Événements à valider", motsCles: "bilan validation compte rendu", roles: ["admin"] },
  { href: "/journal?resultat=refuse", libelle: "Refus d'accès récents", motsCles: "audit sécurité journal tentative", roles: ["admin"] },
  { href: "/conventions/nouvelle", libelle: "Nouvelle convention", motsCles: "partenariat accord signer", roles: ["admin"] },
  { href: "/conventions?statut=expire_bientot", libelle: "Conventions à échéance", motsCles: "expiration alerte renouveler", roles: ["admin"] },
  { href: "/communautes/nouvelle", libelle: "Nouvelle communauté", motsCles: "créer ajouter répertoire", roles: ["admin"] },
  { href: "/utilisateurs/nouveau", libelle: "Créer un compte", motsCles: "nouveau utilisateur responsable inviter", roles: ["admin"] },
  { href: "/rapports?periode=trimestre", libelle: "Rapport du trimestre", motsCles: "export pdf excel xlsx bilan statistiques", roles: ["admin", "responsable"] },
  { href: "/affiche-presence", libelle: "Imprimer l'affiche du QR code", motsCles: "présence qr code participants scanner", roles: ["admin"] },
  { href: "/mot-de-passe", libelle: "Changer mon mot de passe", motsCles: "sécurité compte", roles: ["admin", "responsable"] },
];

// Pages du portail public, accessibles depuis l'espace de travail pour voir ce que
// voient les visiteurs. Rien n'y est privé : ces liens valent pour tous les rôles.
export const PORTAIL_PUBLIC = [
  { href: "/public", libelle: "Accueil du portail", motsCles: "site visiteur vitrine public" },
  { href: "/public/agenda", libelle: "Agenda public", motsCles: "événements à venir calendrier visiteurs" },
  { href: "/public/communautes", libelle: "Annuaire et carte", motsCles: "communautés carte visiteurs fiches" },
  { href: "/public/archives", libelle: "Archives photos", motsCles: "photos albums images souvenirs" },
] as const;

export const sectionsPour =(role: Role) => SECTIONS.filter((s) => s.roles.includes(role));
export const raccourcisPour = (role: Role) => RACCOURCIS.filter((r) => r.roles.includes(role));
