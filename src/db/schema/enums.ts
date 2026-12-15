import { pgEnum } from "drizzle-orm/pg-core";
import {
  RESULTATS_AUDIT,
  ROLES,
  STATUTS_COMMUNAUTE,
  STATUTS_CONVENTION,
  STATUTS_DEMANDE_ACCES,
  STATUTS_EVENEMENT,
  STATUTS_GENERATION_IA,
  STATUTS_UTILISATEUR,
  TYPES_EVENEMENT,
  TYPES_GENERATION_IA,
} from "@/lib/constantes";

export const roleEnum = pgEnum("role_utilisateur", ROLES);
export const statutUtilisateurEnum = pgEnum("statut_utilisateur", STATUTS_UTILISATEUR);
export const statutCommunauteEnum = pgEnum("statut_communaute", STATUTS_COMMUNAUTE);
export const typeEvenementEnum = pgEnum("type_evenement", TYPES_EVENEMENT);
export const statutEvenementEnum = pgEnum("statut_evenement", STATUTS_EVENEMENT);
export const statutConventionEnum = pgEnum("statut_convention", STATUTS_CONVENTION);
export const resultatAuditEnum = pgEnum("resultat_audit", RESULTATS_AUDIT);
export const typeGenerationIaEnum = pgEnum("type_generation_ia", TYPES_GENERATION_IA);
export const statutGenerationIaEnum = pgEnum("statut_generation_ia", STATUTS_GENERATION_IA);
export const statutDemandeAccesEnum = pgEnum("statut_demande_acces", STATUTS_DEMANDE_ACCES);
