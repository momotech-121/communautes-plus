import { z } from "zod";
import { STATUTS_EVENEMENT, TYPES_EVENEMENT } from "@/lib/constantes";

// Lomé vit à l'heure UTC toute l'année : une saisie « 2026-12-16T09:00 » correspond à 09:00 UTC.
export function dateDepuisSaisie(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function saisieDepuisDate(d: Date): string {
  return d.toISOString().slice(0, 16);
}

const dateSaisie = z
  .string({ error: "Date requise." })
  .transform((v, ctx) => {
    const d = dateDepuisSaisie(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Date et heure invalides." });
      return z.NEVER;
    }
    return d;
  });

const nombre = z.coerce
  .number({ error: "Nombre invalide." })
  .int("Nombre entier attendu.")
  .min(0, "Pas de valeur négative.")
  .max(100000, "Valeur trop grande.")
  .nullable()
  .optional();

const texteLong = (max: number) => z.string().trim().max(max, `${max} caractères au maximum.`);

const champs = {
  title: z.string().trim().min(3, "Titre trop court.").max(160, "160 caractères au maximum."),
  type: z.enum(TYPES_EVENEMENT, { error: "Type inconnu." }),
  status: z.enum(STATUTS_EVENEMENT, { error: "Statut inconnu." }),
  location: texteLong(160).nullable().optional(),
  startsAt: dateSaisie,
  endsAt: dateSaisie,
  description: texteLong(4000).default(""),
  objectives: texteLong(4000).default(""),
  outcomes: texteLong(4000).default(""),
  attendanceCount: nombre,
  youthCount: nombre,
  reportText: texteLong(20000).default(""),
};

/** Règles qui croisent plusieurs champs, communes à la création et à la modification. */
function coherence(v: { startsAt: Date; endsAt: Date; status: string; attendanceCount?: number | null; youthCount?: number | null }, ctx: z.RefinementCtx, maintenant: Date) {
  if (v.endsAt < v.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "La fin doit suivre le début." });
  if (v.endsAt.getTime() - v.startsAt.getTime() > 31 * 86400000) {
    ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Un événement ne dure pas plus d'un mois." });
  }
  if (v.status === "realise") {
    if (v.startsAt > maintenant) ctx.addIssue({ code: "custom", path: ["status"], message: "Un événement à venir ne peut pas être « réalisé »." });
    if (v.attendanceCount == null) ctx.addIssue({ code: "custom", path: ["attendanceCount"], message: "Indiquer le nombre de participants." });
  }
  if (v.youthCount != null && v.attendanceCount != null && v.youthCount > v.attendanceCount) {
    ctx.addIssue({ code: "custom", path: ["youthCount"], message: "Ne peut pas dépasser le nombre de participants." });
  }
  if (v.youthCount != null && v.attendanceCount == null) {
    ctx.addIssue({ code: "custom", path: ["attendanceCount"], message: "Indiquer aussi le nombre total de participants." });
  }
}

export function schemaEvenement(maintenant = new Date()) {
  return z
    .object({ ...champs, communityId: z.uuid({ error: "Choisir une communauté." }) })
    .superRefine((v, ctx) => coherence(v, ctx, maintenant));
}
export type SaisieEvenement = z.infer<ReturnType<typeof schemaEvenement>>;

/** Modification : même contrôle, sans changement de communauté. */
export function schemaModificationEvenement(maintenant = new Date()) {
  return z.object(champs).superRefine((v, ctx) => coherence(v, ctx, maintenant));
}

export const TAILLE_PAGE_EVENEMENTS = 20;
