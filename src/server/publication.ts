import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, ne, or, sql, sum } from "drizzle-orm";
import { communities, events } from "@/db/schema";
import type { Db } from "@/db/types";
import { introuvable, peutPublierCommunaute, peutPublierEvenement, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { urlLogo } from "@/lib/logos";
import type { FiltresAgenda } from "@/lib/validation/agenda";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { colonnesLogo } from "./logos";

// Espace public. Règle unique : n'est visible sans compte que ce qui a été publié
// explicitement (published_at renseigné), d'une communauté non archivée. Les lectures
// publiques choisissent leurs colonnes une à une : jamais de contact, d'effectif déclaré,
// de compte rendu, de chiffres par événement ni de donnée nominative.

// Publication (actions authentifiées)

export async function publierCommunaute(db: Db, acteur: Acteur, id: string, publier: boolean) {
  if (!peutPublierCommunaute(acteur, id)) throw introuvable();
  const [c] = await db
    .update(communities)
    .set({ publishedAt: publier ? new Date() : null })
    .where(and(eq(communities.id, id), isNull(communities.archivedAt)))
    .returning({ id: communities.id });
  if (!c) throw introuvable();
  await journaliser(db, {
    acteurId: acteur.id,
    action: publier ? ACTIONS_AUDIT.communautePubliee : ACTIONS_AUDIT.communauteDepubliee,
    typeRessource: "communaute",
    idRessource: id,
  });
}

export async function publierEvenement(db: Db, acteur: Acteur, id: string, publier: boolean) {
  const [ev] = await db
    .select({ communityId: events.communityId, status: events.status, archivee: communities.archivedAt })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(eq(events.id, id))
    .limit(1);
  // Hors portée, inexistant ou d'une communauté archivée : même réponse, rien n'est révélé.
  if (!ev || ev.archivee || !peutPublierEvenement(acteur, ev)) throw introuvable();
  if (publier && ev.status === "brouillon") {
    throw new ErreurMetier("Un brouillon ne peut pas être publié : planifiez d'abord l'événement.");
  }
  await db.update(events).set({ publishedAt: publier ? new Date() : null }).where(eq(events.id, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: publier ? ACTIONS_AUDIT.evenementPublie : ACTIONS_AUDIT.evenementDepublie,
    typeRessource: "evenement",
    idRessource: id,
  });
}

// Lectures publiques (sans compte)

const evenementVisible = and(
  isNotNull(events.publishedAt),
  ne(events.status, "brouillon"),
  isNull(communities.archivedAt),
);

const colonnesEvenementPublic = {
  id: events.id,
  titre: events.title,
  description: events.description,
  type: events.type,
  statut: events.status,
  lieu: events.location,
  debut: events.startsAt,
  fin: events.endsAt,
  communaute: communities.name,
  // Lien vers la fiche seulement si la communauté est publiée elle aussi.
  communauteSlug: sql<string | null>`case when ${communities.publishedAt} is not null then ${communities.slug} end`,
  affiche: sql<{ id: string; largeur: number; hauteur: number } | null>`(
    select json_build_object('id', m.id, 'largeur', m.width, 'hauteur', m.height)
    from event_media m where m.event_id = ${events.id} and m.kind = 'affiche')`,
  photos: sql<number>`(select count(*)::int from event_media m where m.event_id = ${events.id} and m.kind = 'photo')`,
  modifieLe: events.updatedAt,
  inscriptions: sql<boolean>`${events.registrationOpen} and ${events.status} <> 'annule'`,
  // Bilan public : un total agrégé, seulement une fois le bilan validé par l'Institut.
  participants: sql<number | null>`case when ${events.status} = 'realise' and ${events.validatedAt} is not null then ${events.attendanceCount} end`,
};

export const TAILLE_PAGE_AGENDA = 12;

/** Échappe les jokers de LIKE : la recherche porte sur le texte tel que saisi. */
const motif = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function agendaPublic(db: Db, quand: "a_venir" | "passes", page = 1, maintenant = new Date(), filtres: FiltresAgenda = {}) {
  const borne = quand === "a_venir" ? gte(events.endsAt, maintenant) : lt(events.endsAt, maintenant);
  const ou = and(
    evenementVisible,
    borne,
    filtres.type ? eq(events.type, filtres.type) : undefined,
    // Filtre par communauté : seulement une communauté dont la fiche est publiée.
    filtres.communaute ? and(eq(communities.slug, filtres.communaute), isNotNull(communities.publishedAt)) : undefined,
    filtres.q
      ? or(ilike(events.title, motif(filtres.q)), ilike(events.description, motif(filtres.q)), ilike(events.location, motif(filtres.q)), ilike(communities.name, motif(filtres.q)))
      : undefined,
  );
  const [{ total }] = (await db
    .select({ total: count() })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(ou)) as [{ total: number }];
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE_AGENDA));
  const p = Math.min(Math.max(1, Math.trunc(page)), pages);
  const lignes = await db
    .select(colonnesEvenementPublic)
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(ou)
    .orderBy(quand === "a_venir" ? asc(events.startsAt) : desc(events.startsAt))
    .limit(TAILLE_PAGE_AGENDA)
    .offset((p - 1) * TAILLE_PAGE_AGENDA);
  return { lignes, total, page: p, pages };
}

/** Flux d'agenda abonnable : événements publiés à venir et du mois écoulé. */
export async function evenementsPourFlux(db: Db, maintenant = new Date()) {
  const depuis = new Date(maintenant.getTime() - 30 * 24 * 60 * 60 * 1000);
  return db
    .select(colonnesEvenementPublic)
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(evenementVisible, gte(events.endsAt, depuis)))
    .orderBy(asc(events.startsAt))
    .limit(300);
}

export async function evenementPublic(db: Db, id: string) {
  const [e] = await db
    .select(colonnesEvenementPublic)
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.id, id), evenementVisible))
    .limit(1);
  return e ?? null;
}

const communauteVisible = and(isNotNull(communities.publishedAt), isNull(communities.archivedAt));

export async function communautesPubliques(db: Db) {
  const lignes = await db
    .select({
      slug: communities.slug,
      nom: communities.name,
      description: communities.description,
      domaines: communities.domains,
      lieu: communities.location,
      active: sql<boolean>`${communities.status} = 'active'`,
      latitude: communities.latitude,
      longitude: communities.longitude,
      ...colonnesLogo,
    })
    .from(communities)
    .where(communauteVisible)
    .orderBy(asc(communities.name));
  // Adresse du logo par le slug : le portail ne divulgue pas les identifiants internes.
  return lignes.map(({ logoMaj, logoLargeur, logoHauteur, ...c }) => ({ ...c, logo: urlLogo(c.slug, { logoMaj, logoLargeur, logoHauteur }) }));
}

export async function communautePublique(db: Db, slug: string, maintenant = new Date()) {
  const [c] = await db
    .select({
      id: communities.id,
      slug: communities.slug,
      nom: communities.name,
      description: communities.description,
      domaines: communities.domains,
      lieu: communities.location,
      creeeLe: communities.foundedOn,
      liens: communities.socialLinks,
      active: sql<boolean>`${communities.status} = 'active'`,
      ...colonnesLogo,
    })
    .from(communities)
    .where(and(eq(communities.slug, slug), communauteVisible))
    .limit(1);
  if (!c) return null;
  const evenementsPublics = await db
    .select(colonnesEvenementPublic)
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.communityId, c.id), evenementVisible))
    .orderBy(desc(events.startsAt))
    .limit(30);
  const { id: _id, logoMaj, logoLargeur, logoHauteur, ...publique } = c;
  void _id;
  return {
    ...publique,
    logo: urlLogo(c.slug, { logoMaj, logoLargeur, logoHauteur }),
    aVenir: evenementsPublics.filter((e) => e.fin >= maintenant).reverse(),
    passes: evenementsPublics.filter((e) => e.fin < maintenant),
  };
}

/**
 * Chiffres agrégés de l'année, calculés en SQL sur l'ensemble du réseau (publié ou non) :
 * ils ne révèlent rien d'individuel. Seuls les bilans validés par l'Institut comptent.
 */
export async function chiffresPublics(db: Db, maintenant = new Date()) {
  const annee = maintenant.getUTCFullYear();
  const debut = new Date(Date.UTC(annee, 0, 1));
  const fin = new Date(Date.UTC(annee + 1, 0, 1));
  const [{ actives }] = (await db
    .select({ actives: count() })
    .from(communities)
    .where(and(isNull(communities.archivedAt), eq(communities.status, "active")))) as [{ actives: number }];
  const [r] = await db
    .select({
      evenements: count(),
      participants: sum(events.attendanceCount).mapWith(Number),
      jeunes: sum(events.youthCount).mapWith(Number),
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(
      and(
        eq(events.status, "realise"),
        isNotNull(events.validatedAt),
        isNull(communities.archivedAt),
        gte(events.startsAt, debut),
        lt(events.startsAt, fin),
      ),
    );
  const domaines = await db
    .select({ domaine: sql<string>`unnest(${communities.domains})`.as("domaine"), n: count() })
    .from(communities)
    .where(and(isNull(communities.archivedAt), inArray(communities.status, ["active"])))
    .groupBy(sql`domaine`)
    .orderBy(desc(count()))
    .limit(6);
  return {
    annee,
    communautesActives: actives,
    evenements: r?.evenements ?? 0,
    participants: r?.participants ?? 0,
    jeunes: r?.jeunes ?? 0,
    domaines,
  };
}
