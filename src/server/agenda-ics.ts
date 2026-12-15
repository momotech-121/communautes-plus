import "server-only";
import { calendrierIcs } from "@/lib/ics";
import { getEnv } from "@/lib/env";
import type { evenementPublic } from "./publication";

type Ligne = NonNullable<Awaited<ReturnType<typeof evenementPublic>>>;

/** Réponse .ics prête à servir, à partir des seules colonnes publiques. */
export function reponseIcs(nom: string, lignes: Ligne[], fichier: string) {
  const base = new URL(getEnv().BETTER_AUTH_URL);
  const contenu = calendrierIcs(
    nom,
    lignes.map((e) => ({
      id: e.id,
      titre: e.titre,
      description: e.description,
      lieu: e.lieu,
      debut: e.debut,
      fin: e.fin,
      annule: e.statut === "annule",
      url: new URL(`/public/evenements/${e.id}`, base).toString(),
      organisateur: e.communaute,
      modifieLe: e.modifieLe,
    })),
    base.hostname,
  );
  return new Response(contenu, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fichier}"`,
      "Cache-Control": "public, max-age=900",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
