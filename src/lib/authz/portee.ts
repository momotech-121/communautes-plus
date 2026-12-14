import { and, eq, inArray, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { communities } from "@/db/schema";
import type { Db } from "@/db/types";
import type { Acteur } from "./acteur";
import { introuvable } from "./erreurs";
import { porteeCommunautes } from "./politiques";

/**
 * Condition SQL à ajouter à toute requête qui lit une ressource rattachée à une communauté
 * (événements, pièces jointes, statistiques...). C'est elle qui garantit l'isolation :
 * une requête sans cette condition est une faille.
 */
export function conditionPortee(a: Acteur, colonneCommunaute: AnyColumn): SQL {
  const portee = porteeCommunautes(a);
  if (portee === "toutes") return sql`true`;
  if (portee.length === 0) return sql`false`;
  return inArray(colonneCommunaute, [...portee]);
}

/** Charge une communauté seulement si la personne a le droit de la voir, sinon "introuvable". */
export async function chargerCommunauteAutorisee(db: Db, a: Acteur, communauteId: string) {
  const [communaute] = await db
    .select()
    .from(communities)
    .where(and(eq(communities.id, communauteId), conditionPortee(a, communities.id)))
    .limit(1);
  if (!communaute) throw introuvable();
  return communaute;
}
