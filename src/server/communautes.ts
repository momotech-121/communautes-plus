import { and, arrayOverlaps, asc, count, desc, eq, ilike, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditLogs, communities, communityMemberships, events, users } from "@/db/schema";
import type { Db } from "@/db/types";
import {
  chargerCommunauteAutorisee,
  champsModifiablesCommunaute,
  conditionPortee,
  estAdmin,
  exiger,
  interdit,
  introuvable,
  peutArchiverCommunaute,
  peutAttribuerResponsable,
  peutCreerCommunaute,
  type Acteur,
} from "@/lib/authz";
import type { Domaine, StatutCommunaute } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  schemaModificationCommunaute,
  schemaNouvelleCommunaute,
  slugDepuisNom,
  TAILLE_PAGE_COMMUNAUTES,
} from "@/lib/validation/communautes";
import { schemaPosition } from "@/lib/validation/communautes";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { colonnesLogo } from "./logos";

// Répertoire des communautés. Toute lecture passe par conditionPortee : un responsable
// ne voit que ses communautés, même en forgeant une recherche ou un identifiant.

export type FiltresCommunautes = {
  recherche?: string;
  domaine?: Domaine;
  statut?: StatutCommunaute;
  archivees?: boolean;
  page?: number;
};

const echapperMotif = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listerCommunautes(db: Db, acteur: Acteur, f: FiltresCommunautes = {}) {
  const conditions: SQL[] = [conditionPortee(acteur, communities.id)];
  // Les archives ne sont consultables que par l'administrateur.
  conditions.push(f.archivees && estAdmin(acteur) ? isNotNull(communities.archivedAt) : isNull(communities.archivedAt));
  const terme = f.recherche?.trim();
  if (terme) {
    const motif = echapperMotif(terme);
    conditions.push(or(ilike(communities.name, motif), ilike(communities.description, motif), ilike(communities.location, motif))!);
  }
  if (f.domaine) conditions.push(arrayOverlaps(communities.domains, [f.domaine]));
  if (f.statut) conditions.push(eq(communities.status, f.statut));
  const ou = and(...conditions);

  const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(communities).where(ou);
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE_COMMUNAUTES));
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), pages);

  const lignes = await db
    .select({
      id: communities.id,
      nom: communities.name,
      slug: communities.slug,
      description: communities.description,
      domaines: communities.domains,
      ...colonnesLogo,
      lieu: communities.location,
      statut: communities.status,
      effectif: communities.estimatedMembers,
      archiveeLe: communities.archivedAt,
      // Sous-requêtes écrites avec des noms complets : Drizzle omet le préfixe de table
      // quand une seule table est sélectionnée, ce qui rendrait « id » ambigu.
      evenements: sql<number>`(select count(*)::int from events e where e.community_id = communities.id and e.status = 'realise')`,
      responsables: sql<string[]>`coalesce((
        select array_agg(u.name order by u.name)
        from community_memberships m join users u on u.id = m.user_id
        where m.community_id = communities.id and u.status = 'actif'
      ), '{}')`,
    })
    .from(communities)
    .where(ou)
    .orderBy(asc(communities.name))
    .limit(TAILLE_PAGE_COMMUNAUTES)
    .offset((page - 1) * TAILLE_PAGE_COMMUNAUTES);

  return { lignes, total, page, pages };
}

/** Liste courte pour la palette de commandes et les menus : nom et identifiant seulement. */
export async function listerCommunautesCourtes(db: Db, acteur: Acteur) {
  return db
    .select({ id: communities.id, nom: communities.name })
    .from(communities)
    .where(and(conditionPortee(acteur, communities.id), isNull(communities.archivedAt)))
    .orderBy(asc(communities.name));
}

export async function chargerFicheCommunaute(db: Db, acteur: Acteur, id: string) {
  const c = await chargerCommunauteAutorisee(db, acteur, id);
  // Une communauté archivée sort de la portée des responsables (voir chargerActeur) ;
  // la vérification est refaite ici par prudence.
  if (c.archivedAt && !estAdmin(acteur)) throw introuvable();

  const responsables = await db
    .select({ id: users.id, nom: users.name, email: users.email, statut: users.status })
    .from(communityMemberships)
    .innerJoin(users, eq(users.id, communityMemberships.userId))
    .where(eq(communityMemberships.communityId, id))
    .orderBy(asc(users.name));

  const [chiffres] = await db
    .select({
      realises: sql<number>`count(*) filter (where ${events.status} = 'realise')::int`,
      aVenir: sql<number>`count(*) filter (where ${events.startsAt} >= now() and ${events.status} in ('planifie', 'brouillon'))::int`,
      participations: sql<number>`coalesce(sum(${events.attendanceCount}) filter (where ${events.status} = 'realise'), 0)::int`,
      jeunes: sql<number>`coalesce(sum(${events.youthCount}) filter (where ${events.status} = 'realise'), 0)::int`,
    })
    .from(events)
    .where(eq(events.communityId, id));

  const evenements = await db
    .select({
      id: events.id,
      titre: events.title,
      type: events.type,
      statut: events.status,
      debut: events.startsAt,
      participants: events.attendanceCount,
      valideLe: events.validatedAt,
    })
    .from(events)
    .where(eq(events.communityId, id))
    .orderBy(desc(events.startsAt))
    .limit(8);

  // L'historique des actions n'est montré qu'à l'Institut.
  let historique: { id: string; action: string; date: Date; acteur: string | null; resultat: string }[] = [];
  if (estAdmin(acteur)) {
    const auteur = alias(users, "auteur");
    historique = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        date: auditLogs.createdAt,
        acteur: auteur.name,
        resultat: auditLogs.result,
      })
      .from(auditLogs)
      .leftJoin(auteur, eq(auteur.id, auditLogs.actorId))
      .where(and(eq(auditLogs.resourceType, "communaute"), eq(auditLogs.resourceId, id)))
      .orderBy(desc(auditLogs.createdAt))
      .limit(12);
  }

  return {
    communaute: c,
    responsables,
    chiffres: chiffres ?? { realises: 0, aVenir: 0, participations: 0, jeunes: 0 },
    evenements,
    historique,
    champsModifiables: champsModifiablesCommunaute(acteur, id),
  };
}

async function verifierUnicite(db: Db, nom: string, slug: string, saufId?: string) {
  const [memeNom] = await db
    .select({ id: communities.id })
    .from(communities)
    .where(and(sql`lower(${communities.name}) = lower(${nom})`, isNull(communities.archivedAt), saufId ? ne(communities.id, saufId) : undefined))
    .limit(1);
  if (memeNom) throw new ErreurMetier("Une communauté active porte déjà ce nom.", { name: "Nom déjà utilisé." });
  const [memeSlug] = await db
    .select({ id: communities.id })
    .from(communities)
    .where(and(eq(communities.slug, slug), saufId ? ne(communities.id, saufId) : undefined))
    .limit(1);
  if (memeSlug) throw new ErreurMetier("Cet identifiant public est déjà pris.", { slug: "Identifiant déjà utilisé." });
}

export async function creerCommunaute(db: Db, acteur: Acteur, entree: Record<string, unknown>) {
  exiger(peutCreerCommunaute(acteur));
  const brut = { ...entree, slug: entree.slug || slugDepuisNom(String(entree.name ?? "")) };
  const d = schemaNouvelleCommunaute.parse(brut);
  await verifierUnicite(db, d.name, d.slug);

  const [c] = await db
    .insert(communities)
    .values({
      name: d.name,
      slug: d.slug,
      description: d.description,
      domains: d.domains,
      foundedOn: d.foundedOn ?? null,
      location: d.location ?? null,
      contactEmail: d.contactEmail ?? null,
      contactPhone: d.contactPhone ?? null,
      socialLinks: d.socialLinks as Record<string, string>,
      status: d.status,
      estimatedMembers: d.estimatedMembers ?? null,
    })
    .returning({ id: communities.id });

  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.communauteCreee,
    typeRessource: "communaute",
    idRessource: c!.id,
    metadonnees: { slug: d.slug },
  });
  return { id: c!.id };
}

export async function modifierCommunaute(db: Db, acteur: Acteur, id: string, entree: Record<string, unknown>) {
  const actuelle = await chargerCommunauteAutorisee(db, acteur, id);
  if (actuelle.archivedAt) throw new ErreurMetier("Une communauté archivée doit être restaurée avant toute modification.");

  // Chaque champ envoyé doit faire partie de ceux que ce rôle peut modifier.
  // Un responsable qui tente de changer le nom ou le statut est refusé, et le refus est journalisé.
  const autorises = new Set(champsModifiablesCommunaute(acteur, id));
  const horsDroits = Object.keys(entree).filter((k) => !autorises.has(k));
  if (horsDroits.length > 0) throw interdit();

  const d = schemaModificationCommunaute.parse(entree);
  if (d.name !== undefined || d.slug !== undefined) {
    await verifierUnicite(db, d.name ?? actuelle.name, d.slug ?? actuelle.slug, id);
  }

  const valeurs: Partial<typeof communities.$inferInsert> = {};
  if (d.name !== undefined) valeurs.name = d.name;
  if (d.slug !== undefined) valeurs.slug = d.slug;
  if (d.description !== undefined) valeurs.description = d.description;
  if (d.domains !== undefined) valeurs.domains = d.domains;
  if (d.foundedOn !== undefined) valeurs.foundedOn = d.foundedOn;
  if (d.location !== undefined) valeurs.location = d.location;
  if (d.contactEmail !== undefined) valeurs.contactEmail = d.contactEmail;
  if (d.contactPhone !== undefined) valeurs.contactPhone = d.contactPhone;
  if (d.socialLinks !== undefined) valeurs.socialLinks = d.socialLinks as Record<string, string>;
  if (d.status !== undefined) valeurs.status = d.status;
  if (d.estimatedMembers !== undefined) valeurs.estimatedMembers = d.estimatedMembers;
  if (Object.keys(valeurs).length === 0) return;

  await db.update(communities).set(valeurs).where(eq(communities.id, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.communauteModifiee,
    typeRessource: "communaute",
    idRessource: id,
    // Seule la liste des champs modifiés est conservée, pas leurs valeurs.
    metadonnees: { champs: Object.keys(valeurs) },
  });
}

export async function archiverCommunaute(db: Db, acteur: Acteur, id: string) {
  exiger(peutArchiverCommunaute(acteur));
  const [c] = await db
    .update(communities)
    .set({ archivedAt: new Date() })
    .where(and(eq(communities.id, id), isNull(communities.archivedAt)))
    .returning({ id: communities.id });
  if (!c) throw introuvable();
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.communauteArchivee, typeRessource: "communaute", idRessource: id });
}

export async function restaurerCommunaute(db: Db, acteur: Acteur, id: string) {
  exiger(peutArchiverCommunaute(acteur));
  const [c] = await db.select().from(communities).where(and(eq(communities.id, id), isNotNull(communities.archivedAt))).limit(1);
  if (!c) throw introuvable();
  await verifierUnicite(db, c.name, c.slug, id).catch((e: unknown) => {
    if (e instanceof ErreurMetier) {
      throw new ErreurMetier("Une communauté active porte déjà ce nom : renommez-la avant de restaurer celle-ci.");
    }
    throw e;
  });
  await db.update(communities).set({ archivedAt: null }).where(eq(communities.id, id));
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.communauteRestauree, typeRessource: "communaute", idRessource: id });
}

/** Comptes responsables actifs, pour l'attribution depuis la fiche d'une communauté. */
export async function listerResponsablesAttribuables(db: Db, acteur: Acteur, communauteId: string) {
  exiger(peutAttribuerResponsable(acteur));
  const deja = db
    .select({ userId: communityMemberships.userId })
    .from(communityMemberships)
    .where(eq(communityMemberships.communityId, communauteId));
  return db
    .select({ id: users.id, nom: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.role, "responsable"), eq(users.status, "actif"), sql`${users.id} not in (${deja})`))
    .orderBy(asc(users.name));
}

/**
 * Place la communauté sur la carte, ou l'en retire (null). Même droit que le champ « lieu » :
 * l'Institut, ou le responsable de cette communauté. Journalisé sans les coordonnées.
 */
export async function positionnerCommunaute(
  db: Db,
  acteur: Acteur,
  id: string,
  entree: unknown,
) {
  const actuelle = await chargerCommunauteAutorisee(db, acteur, id);
  if (actuelle.archivedAt)
    throw new ErreurMetier(
      "Une communauté archivée doit être restaurée avant toute modification.",
    );
  if (!champsModifiablesCommunaute(acteur, id).includes("location"))
    throw interdit();
  const p = schemaPosition.parse(entree);
  await db
    .update(communities)
    .set({
      latitude: p?.latitude ?? null,
      longitude: p?.longitude ?? null,
      updatedAt: new Date(),
    })
    .where(eq(communities.id, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.communauteModifiee,
    typeRessource: "communaute",
    idRessource: id,
    metadonnees: { champs: [p ? "position" : "position_retiree"] },
  });
}
