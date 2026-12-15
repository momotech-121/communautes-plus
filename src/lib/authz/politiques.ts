import type { Acteur } from "./acteur";
import { ErreurAcces, interdit } from "./erreurs";

// Toutes les règles d'accès de l'application sont ici, sous forme de fonctions pures.
// Les routes et les actions serveur doivent les appeler : aucun contrôle ne se fait
// uniquement par l'affichage ou le masquage d'un bouton.

const estActif = (a: Acteur) => a.statut === "actif";

export const estAdmin = (a: Acteur) => estActif(a) && a.role === "admin";

export const estResponsableDe = (a: Acteur, communauteId: string) =>
  estActif(a) && a.role === "responsable" && a.communauteIds.includes(communauteId);

/** Communautés visibles : toutes pour l'administrateur, sinon la liste rattachée. */
export type Portee = "toutes" | readonly string[];

export function porteeCommunautes(a: Acteur): Portee {
  if (!estActif(a)) return [];
  return a.role === "admin" ? "toutes" : a.communauteIds;
}

// Communautés
export const peutLireCommunaute = (a: Acteur, communauteId: string) => estAdmin(a) || estResponsableDe(a, communauteId);
export const peutCreerCommunaute = (a: Acteur) => estAdmin(a);
export const peutArchiverCommunaute = (a: Acteur) => estAdmin(a);
export const peutAttribuerResponsable = (a: Acteur) => estAdmin(a);

export const CHAMPS_COMMUNAUTE_ADMIN = [
  "name", "slug", "description", "logoUrl", "domains", "foundedOn", "location",
  "contactEmail", "contactPhone", "socialLinks", "status", "estimatedMembers",
] as const;

// Un responsable ne modifie que les informations de présentation et de contact.
// Le nom, l'identifiant public, le statut et les domaines restent à l'Institut.
export const CHAMPS_COMMUNAUTE_RESPONSABLE = [
  "description", "logoUrl", "location", "contactEmail", "contactPhone", "socialLinks", "estimatedMembers",
] as const;

export function champsModifiablesCommunaute(a: Acteur, communauteId: string): readonly string[] {
  if (estAdmin(a)) return CHAMPS_COMMUNAUTE_ADMIN;
  if (estResponsableDe(a, communauteId)) return CHAMPS_COMMUNAUTE_RESPONSABLE;
  return [];
}

// Événements
export type EvenementPourDroits = { communityId: string; validatedAt: Date | null };

export const peutLireEvenement = (a: Acteur, ev: Pick<EvenementPourDroits, "communityId">) => peutLireCommunaute(a, ev.communityId);
export const peutCreerEvenement = (a: Acteur, communauteId: string) => estAdmin(a) || estResponsableDe(a, communauteId);
export const peutValiderEvenement = (a: Acteur) => estAdmin(a);

// Un responsable corrige ses événements tant que l'Institut ne les a pas validés.
export const peutModifierEvenement = (a: Acteur, ev: EvenementPourDroits) =>
  estAdmin(a) || (estResponsableDe(a, ev.communityId) && ev.validatedAt === null);

// Publication dans l'espace public : l'Institut, ou le responsable pour sa propre communauté.
// Publier ne touche pas au bilan, d'où l'absence de condition sur la validation.
export const peutPublierCommunaute = (a: Acteur, communauteId: string) => estAdmin(a) || estResponsableDe(a, communauteId);
// Affiche et photos : n'entrent pas dans les statistiques, donc gérables même après validation.
export const peutGererMediasEvenement = (a: Acteur, ev: Pick<EvenementPourDroits, "communityId">) => peutPublierCommunaute(a, ev.communityId);
// Inscriptions du public : l'organisateur ouvre, ferme, consulte et exporte.
export const peutGererInscriptions = (a: Acteur, ev: Pick<EvenementPourDroits, "communityId">) => peutPublierCommunaute(a, ev.communityId);
export const peutPublierEvenement = (a: Acteur, ev: Pick<EvenementPourDroits, "communityId">) => peutPublierCommunaute(a, ev.communityId);

// Conventions : espace réservé à l'Institut, sans exception pour les responsables.
export const peutAccederAuxConventions = (a: Acteur) => estAdmin(a);

// Administration
export const peutGererUtilisateurs = (a: Acteur) => estAdmin(a);
export const peutConsulterAudit = (a: Acteur) => estAdmin(a);
export const peutModifierReglages = (a: Acteur) => estAdmin(a);
// Demandes d'accès : les lire et les trancher revient à créer des comptes.
export const peutTraiterDemandesAcces = (a: Acteur) => estAdmin(a);

// Rapports et IA : les données restent limitées à la portée de la personne.
export const peutProduireRapport = (a: Acteur) => estActif(a);
export const peutUtiliserIa = (a: Acteur) => estActif(a);

/** Lève une erreur 403 quand la règle n'est pas satisfaite. */
export function exiger(autorise: boolean): void {
  if (!autorise) throw interdit();
}

export { ErreurAcces };
