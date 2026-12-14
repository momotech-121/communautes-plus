import { z } from "zod";
import { STATUTS_CONVENTION } from "@/lib/constantes";

const dateIso = (message: string) => z.iso.date({ error: message });

const champs = {
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-/.]{2,39}$/, "Référence de 3 à 40 caractères : lettres, chiffres, tiret, barre, point."),
  purpose: z.string().trim().min(10, "Décrire l'objet en une phrase au moins.").max(1000, "1000 caractères au maximum."),
  signedAt: dateIso("Date de signature invalide.").nullable().optional(),
  startsAt: dateIso("Date de début requise."),
  expiresAt: dateIso("Date d'expiration requise."),
  internalNotes: z.string().trim().max(5000, "5000 caractères au maximum.").default(""),
  followUpUserId: z.uuid({ error: "Choix invalide." }).nullable().optional(),
};

function coherence(v: { startsAt: string; expiresAt: string; signedAt?: string | null }, ctx: z.RefinementCtx) {
  if (v.expiresAt < v.startsAt) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "L'expiration doit suivre le début." });
  if (v.signedAt && v.signedAt > new Date().toISOString().slice(0, 10)) {
    ctx.addIssue({ code: "custom", path: ["signedAt"], message: "Une signature ne peut pas être datée dans le futur." });
  }
}

export const schemaNouvelleConvention = z
  .object({
    ...champs,
    communityId: z.uuid({ error: "Choisir une communauté." }),
    // À la création, une convention est en préparation ou déjà active. Résilier passe par une transition.
    status: z.enum(["en_preparation", "active"], { error: "Statut initial invalide." }),
  })
  .superRefine((v, ctx) => {
    coherence(v, ctx);
    if (v.status === "active" && !v.signedAt) {
      ctx.addIssue({ code: "custom", path: ["signedAt"], message: "Une convention active doit avoir une date de signature." });
    }
  });

export const schemaModificationConvention = z.object(champs).superRefine(coherence);

export const schemaStatutConvention = z.enum(STATUTS_CONVENTION, { error: "Statut inconnu." });

export const schemaSeuils = z
  .array(z.coerce.number().int("Nombre entier attendu.").min(1, "Au moins 1 jour.").max(365, "Au plus 365 jours."))
  .min(1, "Au moins un seuil.")
  .max(5, "Cinq seuils au maximum.")
  .refine((l) => new Set(l).size === l.length, "Chaque seuil doit être différent.");

export const TAILLE_PAGE_CONVENTIONS = 25;
export const TYPES_FICHIER_CONVENTION = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
