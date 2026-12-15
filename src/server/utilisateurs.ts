import { and, asc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { accounts, communities, communityMemberships, sessions, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { exiger, introuvable, peutAttribuerResponsable, peutGererUtilisateurs, type Acteur } from "@/lib/authz";
import type { Role, StatutUtilisateur } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { genererMotDePasseTemporaire } from "@/lib/mot-de-passe-temporaire";
import { schemaNouvelUtilisateur } from "@/lib/validation/comptes";
import { ACTIONS_AUDIT, journaliser } from "./audit";

// Gestion des comptes, réservée à l'administrateur. Chaque fonction vérifie elle-même
// le droit : peu importe d'où elle est appelée, une personne non autorisée est refusée.

export type FiltresUtilisateurs = { recherche?: string; role?: Role; statut?: StatutUtilisateur };

export async function listerUtilisateurs(db: Db, acteur: Acteur, filtres: FiltresUtilisateurs = {}) {
  exiger(peutGererUtilisateurs(acteur));
  const conditions: SQL[] = [];
  const terme = filtres.recherche?.trim();
  if (terme) {
    const motif = `%${terme.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(or(ilike(users.name, motif), ilike(users.email, motif))!);
  }
  if (filtres.role) conditions.push(eq(users.role, filtres.role));
  if (filtres.statut) conditions.push(eq(users.status, filtres.statut));

  const lignes = await db
    .select({
      id: users.id,
      nom: users.name,
      email: users.email,
      role: users.role,
      statut: users.status,
      doitChangerMotDePasse: users.mustChangePassword,
      creeLe: users.createdAt,
      communautes: sql<string[]>`coalesce(
        array_agg(${communities.name} order by ${communities.name}) filter (where ${communities.id} is not null),
        '{}'
      )`,
    })
    .from(users)
    .leftJoin(communityMemberships, eq(communityMemberships.userId, users.id))
    .leftJoin(communities, and(eq(communities.id, communityMemberships.communityId), isNull(communities.archivedAt)))
    .where(conditions.length ? and(...conditions) : undefined)
    .groupBy(users.id)
    .orderBy(asc(users.role), asc(users.name));
  return lignes;
}

export async function chargerUtilisateur(db: Db, acteur: Acteur, id: string) {
  exiger(peutGererUtilisateurs(acteur));
  const [u] = await db
    .select({
      id: users.id,
      nom: users.name,
      email: users.email,
      role: users.role,
      statut: users.status,
      doitChangerMotDePasse: users.mustChangePassword,
      creeLe: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!u) throw introuvable();

  const rattachements = await db
    .select({ id: communities.id, nom: communities.name, slug: communities.slug, depuis: communityMemberships.createdAt })
    .from(communityMemberships)
    .innerJoin(communities, eq(communities.id, communityMemberships.communityId))
    .where(and(eq(communityMemberships.userId, id), isNull(communities.archivedAt)))
    .orderBy(asc(communities.name));

  const [{ sessionsActives } = { sessionsActives: 0 }] = await db
    .select({ sessionsActives: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(eq(sessions.userId, id), sql`${sessions.expiresAt} > now()`));

  return { ...u, rattachements, sessionsActives };
}

/** Communautés non archivées, pour les listes de choix de l'administrateur. */
export async function listerCommunautesAttribuables(db: Db, acteur: Acteur) {
  exiger(peutAttribuerResponsable(acteur));
  return db
    .select({ id: communities.id, nom: communities.name })
    .from(communities)
    .where(isNull(communities.archivedAt))
    .orderBy(asc(communities.name));
}

async function verifierCommunautesAttribuables(db: Db, ids: readonly string[]) {
  if (ids.length === 0) return;
  const trouvees = await db
    .select({ id: communities.id })
    .from(communities)
    .where(and(inArray(communities.id, [...ids]), isNull(communities.archivedAt)));
  if (trouvees.length !== new Set(ids).size) {
    throw new ErreurMetier("Une des communautés choisies n'existe pas ou est archivée.", {
      communauteIds: "Communauté introuvable ou archivée.",
    });
  }
}

export type CompteACreer = { nom: string; email: string; role: Role; communauteIds: readonly string[] };

/**
 * Cœur de la création d'un compte, partagé par la création manuelle et l'acceptation
 * d'une demande d'accès. À appeler dans une transaction ; l'appelant a déjà vérifié le droit
 * et validé l'entrée. Le mot de passe temporaire n'est renvoyé qu'ici, jamais stocké en clair.
 */
export async function insererCompte(tx: Db, donnees: CompteACreer) {
  const [existant] = await tx.select({ id: users.id }).from(users).where(eq(users.email, donnees.email)).limit(1);
  if (existant) throw new ErreurMetier("Un compte utilise déjà cette adresse.", { email: "Adresse déjà utilisée." });
  await verifierCommunautesAttribuables(tx, donnees.communauteIds);

  const motDePasseTemporaire = genererMotDePasseTemporaire();
  const hache = await hashPassword(motDePasseTemporaire);
  const [u] = await tx
    .insert(users)
    .values({
      name: donnees.nom,
      email: donnees.email,
      emailVerified: true,
      role: donnees.role,
      status: "actif",
      mustChangePassword: true,
    })
    .returning({ id: users.id });
  await tx.insert(accounts).values({ userId: u!.id, accountId: u!.id, providerId: "credential", password: hache });
  for (const communityId of new Set(donnees.communauteIds)) {
    await tx.insert(communityMemberships).values({ userId: u!.id, communityId });
  }
  return { id: u!.id, motDePasseTemporaire };
}

/** Traces d'une création de compte : le compte lui-même, puis chaque rattachement. */
export async function journaliserCreationCompte(
  db: Db,
  acteurId: string,
  id: string,
  donnees: CompteACreer,
  origine?: string,
) {
  await journaliser(db, {
    acteurId,
    action: ACTIONS_AUDIT.utilisateurCree,
    typeRessource: "utilisateur",
    idRessource: id,
    metadonnees: { role: donnees.role, communautes: new Set(donnees.communauteIds).size, ...(origine ? { origine } : {}) },
  });
  for (const communityId of new Set(donnees.communauteIds)) {
    await journaliser(db, {
      acteurId,
      action: ACTIONS_AUDIT.responsableAttribue,
      typeRessource: "communaute",
      idRessource: communityId,
      metadonnees: { utilisateurId: id },
    });
  }
}

export async function creerUtilisateur(db: Db, acteur: Acteur, entree: unknown) {
  exiger(peutGererUtilisateurs(acteur));
  const donnees = schemaNouvelUtilisateur.parse(entree);
  const r = await db.transaction((tx) => insererCompte(tx as unknown as Db, donnees));
  await journaliserCreationCompte(db, acteur.id, r.id, donnees);
  // Le mot de passe temporaire est renvoyé une seule fois pour être transmis à la personne.
  return r;
}
export async function changerStatutUtilisateur(db: Db, acteur: Acteur, id: string, statut: StatutUtilisateur) {
  exiger(peutGererUtilisateurs(acteur));
  if (id === acteur.id && statut === "desactive") {
    throw new ErreurMetier("Vous ne pouvez pas désactiver votre propre compte.");
  }
  const [maj] = await db.update(users).set({ status: statut }).where(eq(users.id, id)).returning({ id: users.id });
  if (!maj) throw introuvable();
  // Désactiver coupe aussi les sessions ouvertes : la personne est déconnectée tout de suite.
  if (statut === "desactive") await db.delete(sessions).where(eq(sessions.userId, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: statut === "actif" ? ACTIONS_AUDIT.utilisateurActive : ACTIONS_AUDIT.utilisateurDesactive,
    typeRessource: "utilisateur",
    idRessource: id,
  });
}

export async function reinitialiserMotDePasse(db: Db, acteur: Acteur, id: string) {
  exiger(peutGererUtilisateurs(acteur));
  if (id === acteur.id) {
    throw new ErreurMetier("Pour votre propre compte, utilisez « Changer mon mot de passe ».");
  }
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.id, id)).limit(1);
  if (!u) throw introuvable();

  const motDePasseTemporaire = genererMotDePasseTemporaire();
  const hache = await hashPassword(motDePasseTemporaire);
  await db.transaction(async (tx) => {
    const maj = await tx
      .update(accounts)
      .set({ password: hache })
      .where(and(eq(accounts.userId, id), eq(accounts.providerId, "credential")))
      .returning({ id: accounts.id });
    if (maj.length === 0) {
      await tx.insert(accounts).values({ userId: id, accountId: id, providerId: "credential", password: hache });
    }
    await tx.update(users).set({ mustChangePassword: true }).where(eq(users.id, id));
    await tx.delete(sessions).where(eq(sessions.userId, id));
  });
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.motDePasseReinitialise,
    typeRessource: "utilisateur",
    idRessource: id,
  });
  return { motDePasseTemporaire };
}

export async function attribuerResponsable(db: Db, acteur: Acteur, userId: string, communauteId: string) {
  exiger(peutAttribuerResponsable(acteur));
  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  if (!u) throw introuvable();
  if (u.role !== "responsable") {
    throw new ErreurMetier("Seul un compte « responsable » peut être rattaché à une communauté.");
  }
  await verifierCommunautesAttribuables(db, [communauteId]);
  const ajout = await db
    .insert(communityMemberships)
    .values({ userId, communityId: communauteId })
    .onConflictDoNothing()
    .returning({ id: communityMemberships.id });
  if (ajout.length === 0) throw new ErreurMetier("Cette personne est déjà responsable de cette communauté.");
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.responsableAttribue,
    typeRessource: "communaute",
    idRessource: communauteId,
    metadonnees: { utilisateurId: userId },
  });
}

export async function retirerResponsable(db: Db, acteur: Acteur, userId: string, communauteId: string) {
  exiger(peutAttribuerResponsable(acteur));
  const suppr = await db
    .delete(communityMemberships)
    .where(and(eq(communityMemberships.userId, userId), eq(communityMemberships.communityId, communauteId)))
    .returning({ id: communityMemberships.id });
  if (suppr.length === 0) throw introuvable();
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.responsableRetire,
    typeRessource: "communaute",
    idRessource: communauteId,
    metadonnees: { utilisateurId: userId },
  });
}
