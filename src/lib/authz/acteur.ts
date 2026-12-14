import { and, eq, isNull } from "drizzle-orm";
import type { Role, StatutUtilisateur } from "@/lib/constantes";
import { communities, communityMemberships, users } from "@/db/schema";
import type { Db } from "@/db/types";

// Ce que les règles d'autorisation savent d'une personne connectée.
// Il est relu en base à chaque requête : un compte désactivé ou un changement de
// rattachement prend effet immédiatement, sans attendre la fin de la session.
export type Acteur = {
  id: string;
  role: Role;
  statut: StatutUtilisateur;
  /** Communautés actives (non archivées) dont la personne est responsable. */
  communauteIds: readonly string[];
};

export async function chargerActeur(db: Db, userId: string): Promise<Acteur | null> {
  const [u] = await db
    .select({ id: users.id, role: users.role, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!u) return null;

  const liens = await db
    .select({ communityId: communityMemberships.communityId })
    .from(communityMemberships)
    .innerJoin(communities, eq(communities.id, communityMemberships.communityId))
    .where(and(eq(communityMemberships.userId, userId), isNull(communities.archivedAt)));

  return { id: u.id, role: u.role, statut: u.status, communauteIds: liens.map((l) => l.communityId) };
}
