import { z } from "zod";
import { ROLES } from "@/lib/constantes";

export const LONGUEUR_MIN_MDP = 12;

const email = z
  .string({ error: "Adresse e-mail requise." })
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue.")
  .pipe(z.email({ error: "Adresse e-mail invalide." }));

export const schemaConnexion = z.object({
  email,
  motDePasse: z.string({ error: "Mot de passe requis." }).min(1, "Mot de passe requis.").max(128, "Mot de passe trop long."),
});

export const schemaNouveauMotDePasse = z
  .object({
    actuel: z.string().min(1, "Saisir le mot de passe actuel.").max(128),
    nouveau: z
      .string()
      .min(LONGUEUR_MIN_MDP, `Au moins ${LONGUEUR_MIN_MDP} caractères.`)
      .max(128, "128 caractères au maximum.")
      .regex(/[a-zA-Z]/, "Au moins une lettre.")
      .regex(/[0-9]/, "Au moins un chiffre."),
    confirmation: z.string(),
  })
  .refine((v) => v.nouveau === v.confirmation, { path: ["confirmation"], message: "Les deux saisies ne correspondent pas." })
  .refine((v) => v.nouveau !== v.actuel, { path: ["nouveau"], message: "Choisir un mot de passe différent de l'actuel." });

export const schemaNouvelUtilisateur = z
  .object({
    nom: z.string().trim().min(2, "Nom trop court.").max(120, "Nom trop long."),
    email,
    role: z.enum(ROLES, { error: "Rôle inconnu." }),
    communauteIds: z.array(z.uuid({ error: "Communauté invalide." })).max(20).default([]),
  })
  .refine((v) => v.role === "responsable" || v.communauteIds.length === 0, {
    path: ["communauteIds"],
    message: "Seul un responsable est rattaché à des communautés.",
  });

export const schemaUuid = z.uuid({ error: "Identifiant invalide." });
