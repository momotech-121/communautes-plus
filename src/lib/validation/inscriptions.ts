import { z } from "zod";
import { normaliserTelephone } from "./presences";

export const CAPACITE_MAX = 5000;

const vide = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

// Téléphone facultatif, normalisé au format international comme pour les présences.
export const schemaInscription = z
  .object({
    nom: z.string({ error: "Indiquer votre nom." }).trim().min(2, "Indiquer votre nom complet.").max(120, "Nom trop long."),
    email: z.string({ error: "Indiquer votre adresse e-mail." }).trim().toLowerCase().max(254, "Adresse trop longue.").pipe(z.email("Adresse e-mail invalide.")),
    indicatif: z.string().max(8).default("+228"),
    telephone: z.preprocess(vide, z.string().max(30, "Numéro trop long.").optional()),
    tranche: z.enum(["jeune", "adulte"], {
      error: "Indiquer votre tranche d'âge.",
    }),
    consentement: z.literal(true, {
      error: "Votre accord est nécessaire pour vous inscrire.",
    }),
  })
  .transform((v, ctx) => {
    let telephone: string | undefined;
    if (v.telephone) {
      const t = normaliserTelephone(v.indicatif, v.telephone);
      if (!t.ok) {
        ctx.addIssue({ code: "custom", path: ["telephone"], message: t.message });
        return z.NEVER;
      }
      telephone = t.valeur;
    }
    return { nom: v.nom, email: v.email, telephone, tranche: v.tranche, consentement: v.consentement };
  });

export const schemaReglagesInscription = z.object({
  ouvertes: z.boolean(),
  capacite: z
    .union([z.literal(""), z.coerce.number().int("Nombre entier attendu.").min(1, "Au moins 1 place.").max(CAPACITE_MAX, "Capacité trop grande.")])
    .transform((v) => (v === "" ? null : v)),
});
