import { z } from "zod";

// Âge en dessous duquel un participant compte parmi les jeunes bénéficiaires.
export const AGE_JEUNE = 25;

/** Clé de comparaison d'un nom : « Kodjo  Amégah » et « kodjo amegah » sont la même personne. */
export function normaliserNom(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const schemaPresence = z.object({
  evenementId: z.uuid({ error: "Choisir l'événement auquel vous assistez." }),
  nom: z
    .string({ error: "Indiquer votre nom." })
    .trim()
    .min(2, "Indiquer votre nom complet.")
    .max(120, "Nom trop long.")
    .refine((v) => normaliserNom(v).length >= 2, "Indiquer votre nom complet."),
  tranche: z.enum(["jeune", "adulte"], { error: "Indiquer votre tranche d'âge." }),
  consentement: z.literal(true, { error: "Votre accord est nécessaire pour enregistrer la présence." }),
});
