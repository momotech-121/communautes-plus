import { z } from "zod";

// Formulaire public : tout est relu et borné côté serveur, rien n'est cru sur parole.

const email = z
  .string({ error: "Adresse e-mail requise." })
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue.")
  .pipe(z.email({ error: "Adresse e-mail invalide." }));

const facultatif = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

export const schemaDemandeAcces = z.object({
  nom: z.string({ error: "Nom requis." }).trim().min(2, "Indiquer votre nom complet.").max(120, "Nom trop long."),
  email,
  communaute: z
    .string({ error: "Communauté requise." })
    .trim()
    .min(2, "Indiquer la communauté que vous représentez.")
    .max(120, "Nom de communauté trop long."),
  role: facultatif(80, "80 caractères au maximum."),
  message: facultatif(1000, "1 000 caractères au maximum."),
  consentement: z.literal(true, { error: "Votre accord est nécessaire pour que l'Institut examine la demande." }),
});
export type DemandeAccesSaisie = z.infer<typeof schemaDemandeAcces>;

export const schemaAcceptationDemande = z.object({
  nom: z.string().trim().min(2, "Nom trop court.").max(120, "Nom trop long."),
  communauteIds: z.array(z.uuid({ error: "Communauté invalide." })).max(20).default([]),
});