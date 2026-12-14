import { and, asc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { communities, conventions, events } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, peutAccederAuxConventions, type Acteur } from "@/lib/authz";

// Premier aperçu du tableau de bord : tous les chiffres viennent de PostgreSQL et
// sont limités à la portée de la personne. Le tableau de bord complet arrive à l'étape 9.

export async function chargerApercu(db: Db, acteur: Acteur, maintenant = new Date()) {
  const porteeEv = conditionPortee(acteur, events.communityId);
  const debutFrise = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 11, 1));
  const dans30j = new Date(maintenant.getTime() + 30 * 86400000);

  const [communautes] = await db
    .select({
      actives: sql<number>`count(*) filter (where ${communities.status} = 'active')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(communities)
    .where(and(isNull(communities.archivedAt), conditionPortee(acteur, communities.id)));

  const [periode] = await db
    .select({
      evenements: sql<number>`count(*) filter (where ${events.status} = 'realise')::int`,
      participations: sql<number>`coalesce(sum(${events.attendanceCount}) filter (where ${events.status} = 'realise'), 0)::int`,
      jeunes: sql<number>`coalesce(sum(${events.youthCount}) filter (where ${events.status} = 'realise'), 0)::int`,
    })
    .from(events)
    .where(and(porteeEv, gte(events.startsAt, debutFrise), lt(events.startsAt, maintenant)));

  const mois = await db
    .select({
      mois: sql<string>`to_char(date_trunc('month', ${events.startsAt} at time zone 'UTC'), 'YYYY-MM')`,
      evenements: sql<number>`count(*)::int`,
      participations: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int`,
    })
    .from(events)
    .where(and(porteeEv, eq(events.status, "realise"), gte(events.startsAt, debutFrise)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  const aVenir = await db
    .select({
      id: events.id,
      titre: events.title,
      debut: events.startsAt,
      type: events.type,
      statut: events.status,
      communaute: communities.name,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(porteeEv, gte(events.startsAt, maintenant), lt(events.startsAt, dans30j), sql`${events.status} <> 'annule'`))
    .orderBy(asc(events.startsAt))
    .limit(5);

  // Les conventions ne sont même pas interrogées pour un responsable.
  let conventionsAlerte: { aEcheance: number; expirees: number } | null = null;
  if (peutAccederAuxConventions(acteur)) {
    const [c] = await db
      .select({
        aEcheance: sql<number>`count(*) filter (where ${conventions.expiresAt} >= current_date and ${conventions.expiresAt} <= current_date + 90)::int`,
        expirees: sql<number>`count(*) filter (where ${conventions.expiresAt} < current_date)::int`,
      })
      .from(conventions)
      .where(and(eq(conventions.status, "active"), isNull(conventions.archivedAt)));
    conventionsAlerte = c ?? { aEcheance: 0, expirees: 0 };
  }

  // Frise complète sur douze mois, y compris les mois sans activité.
  const parMois = new Map(mois.map((m) => [m.mois, m]));
  const frise = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(debutFrise.getUTCFullYear(), debutFrise.getUTCMonth() + i, 1));
    const cle = d.toISOString().slice(0, 7);
    const m = parMois.get(cle);
    return { mois: cle, evenements: m?.evenements ?? 0, participations: m?.participations ?? 0 };
  });

  return {
    communautes: communautes ?? { actives: 0, total: 0 },
    periode: periode ?? { evenements: 0, participations: 0, jeunes: 0 },
    frise,
    aVenir,
    conventionsAlerte,
  };
}
