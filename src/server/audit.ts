import { auditLogs } from "@/db/schema";
import type { Db } from "@/db/types";
import { nettoyerMetadonnees, type Metadonnees } from "@/lib/audit-metadonnees";
import type { ResultatAudit } from "@/lib/constantes";

// Actions journalisées. La liste fermée évite les libellés incohérents d'un module à l'autre.
export const ACTIONS_AUDIT = {
  connexion: "connexion",
  connexionRefusee: "connexion.refusee",
  deconnexion: "deconnexion",
  motDePasseChange: "mot_de_passe.change",
  utilisateurCree: "utilisateur.cree",
  utilisateurActive: "utilisateur.active",
  utilisateurDesactive: "utilisateur.desactive",
  motDePasseReinitialise: "utilisateur.mot_de_passe_reinitialise",
  responsableAttribue: "responsable.attribue",
  responsableRetire: "responsable.retire",
  communauteCreee: "communaute.creee",
  communauteModifiee: "communaute.modifiee",
  communauteArchivee: "communaute.archivee",
  communauteRestauree: "communaute.restauree",
  communauteLogoModifie: "communaute.logo_modifie",
  communauteLogoRetire: "communaute.logo_retire",
  evenementCree: "evenement.cree",
  evenementModifie: "evenement.modifie",
  evenementValide: "evenement.valide",
  evenementRouvert: "evenement.rouvert",
  evenementSupprime: "evenement.supprime",
  pieceDeposee: "piece_jointe.deposee",
  pieceSupprimee: "piece_jointe.supprimee",
  conventionCreee: "convention.creee",
  conventionModifiee: "convention.modifiee",
  conventionConsultee: "convention.consultee",
  conventionStatut: "convention.statut_change",
  conventionFichierAjoute: "convention.fichier_ajoute",
  conventionFichierRemplace: "convention.fichier_remplace",
  conventionTelechargee: "convention.telechargee",
  conventionArchivee: "convention.archivee",
  conventionRestauree: "convention.restauree",
  seuilsModifies: "reglages.seuils_alerte",
  journalExporte: "journal.exporte",
  rapportExporte: "rapport.exporte",
  iaGeneration: "ia.generation",
  demandeAccesRecue: "demande_acces.recue",
  demandeAccesAcceptee: "demande_acces.acceptee",
  demandeAccesRefusee: "demande_acces.refusee",
  presenceRetiree: "presence.retiree",
  presencesExportees: "presences.exportees",
  mediaDepose: "media.depose",
  inscriptionsReglees: "inscriptions.reglees",
  inscriptionRetiree: "inscription.retiree",
  inscriptionsExportees: "inscriptions.exportees",
  mediaSupprime: "media.supprime",
  presenceCodeRegenere: "presence.code_regenere",
  communautePubliee: "communaute.publiee",
  communauteDepubliee: "communaute.depubliee",
  evenementPublie: "evenement.publie",
  evenementDepublie: "evenement.depublie",
  vitrineDemonstration: "demonstration.vitrine",
  accesRefuse: "acces.refuse",
} as const;
export type ActionAudit = (typeof ACTIONS_AUDIT)[keyof typeof ACTIONS_AUDIT];

export type EntreeAudit = {
  acteurId: string | null;
  action: ActionAudit;
  typeRessource: string;
  idRessource?: string | null;
  resultat?: ResultatAudit;
  metadonnees?: Metadonnees;
};

export async function journaliser(db: Db, e: EntreeAudit) {
  await db.insert(auditLogs).values({
    actorId: e.acteurId,
    action: e.action,
    resourceType: e.typeRessource,
    resourceId: e.idRessource ?? null,
    result: e.resultat ?? "succes",
    metadata: (nettoyerMetadonnees(e.metadonnees ?? {}) as Metadonnees) ?? {},
  });
}
