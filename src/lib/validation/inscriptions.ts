import { z } from "zod";

export const CAPACITE_MAX = 5000;

export const schemaInscription = z.object({
  nom: z.string({ error: "Indiquer votre nom." }).trim().min(2, "Indiquer votre nom complet.").max(120, "Nom trop long."),
  email: z.string({ error: "Indiquer votre adresse e-mail." }).trim().toLowerCase().max(254, "Adresse trop longue.").pipe(z.email("Adresse e-mail invalide.")),
  tranche: z.enum(["jeune", "adulte"], {
    error: "Indiquer votre tranche d'âge.",
  }),
  consentement: z.literal(true, {
    error: "Votre accord est nécessaire pour vous inscrire.",
  }),
});

export const schemaReglagesInscription = z.object({
  ouvertes: z.boolean(),
  capacite: z
    .union([z.literal(""), z.coerce.number().int("Nombre entier attendu.").min(1, "Au moins 1 place.").max(CAPACITE_MAX, "Capacité trop grande.")])
    .transform((v) => (v === "" ? null : v)),
});
