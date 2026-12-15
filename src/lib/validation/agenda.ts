import { z } from "zod";
import { TYPES_EVENEMENT } from "@/lib/constantes";

// Filtres de l'agenda public, lus dans l'adresse. Une valeur invalide est ignorée
// plutôt que de faire échouer la page : l'adresse est saisie par n'importe qui.
const texte = z
  .string()
  .trim()
  .max(80)
  .transform((s) => s.replace(/\s+/g, " "));

export const schemaFiltresAgenda = z.object({
  type: z.enum(TYPES_EVENEMENT).optional().catch(undefined),
  communaute: z
    .string()
    .regex(/^[a-z0-9-]{1,80}$/)
    .optional()
    .catch(undefined),
  q: texte.optional().catch(undefined),
});

export type FiltresAgenda = z.infer<typeof schemaFiltresAgenda>;

export function lireFiltresAgenda(brut: Record<string, string | string[] | undefined>): FiltresAgenda {
  const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const f = schemaFiltresAgenda.parse({ type: un(brut.type), communaute: un(brut.communaute), q: un(brut.q) });
  return { ...f, q: f.q || undefined };
}
