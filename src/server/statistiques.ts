import { and, asc, count, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { accessRequests, communities, communityMemberships, conventions, events, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, estAdmin, peutAccederAuxConventions, peutValiderEvenement, type Acteur } from "@/lib/authz";
import type { TypeEvenement } from "@/lib/constantes";
import { cleTranche, tranches, type Periode } from "@/lib/periode";
import { lireSeuils } from "./conventions";

// Statistiques du tableau de bord, toutes calculées par PostgreSQL et limitées à la
// portée de la personne (conditionPortee). Rien n'est codé en dur.
//
// Règle de comptage : un événement compte quand il est « réalisé » et que son bilan a
// été validé par l'Institut. L'option inclureAttente ajoute les bilans réalisés pas
// encore validés ; leur nombre est toujours donné à part pour rester transparent.

export type OptionsStatistiques = {
  periode: Periode;
  /** Restreint à une communauté. Hors de la portée, le résultat est vide : la condition de portée reste appliquée. */
  communaute?: string;
  /** Restreint aux communautés qui portent ce domaine. */
  domaine?: string;
  /** Restreint à un type d'événement. */
  type?: TypeEvenement;
  inclureAttente?: boolean;
};

function porteeEvenements(acteur: Acteur, o: OptionsStatistiques): SQL {
  return and(
    conditionPortee(acteur, events.communityId),
    o.communaute ? eq(events.communityId, o.communaute) : undefined,
    o.domaine ? sql`${events.communityId} in (select c.id from ${communities} c where ${o.domaine} = any(c.domains))` : undefined,
    o.type ? eq(events.type, o.type) : undefined,
  )!;
}

function porteeCommunautes(acteur: Acteur, o: OptionsStatistiques): SQL {
  return and(
    isNull(communities.archivedAt),
    conditionPortee(acteur, communities.id),
    o.communaute ? eq(communities.id, o.communaute) : undefined,
    o.domaine ? sql`${o.domaine} = any(${communities.domains})` : undefined,
  )!;
}

function comptes(o: OptionsStatistiques): SQL {
  return o.inclureAttente ? eq(events.status, "realise") : and(eq(events.status, "realise"), sql`${events.validatedAt} is not null`)!;
}

async function chiffresPeriode(db: Db, acteur: Acteur, o: OptionsStatistiques, du: Date, au: Date) {
  const [r] = await db
    .select({
      evenements: sql<number>`count(*) filter (where ${comptes(o)})::int`,
      participants: sql<number>`coalesce(sum(${events.attendanceCount}) filter (where ${comptes(o)}), 0)::int`,
      jeunes: sql<number>`coalesce(sum(${events.youthCount}) filter (where ${comptes(o)}), 0)::int`,
      sansJeunes: sql<number>`count(*) filter (where ${comptes(o)} and ${events.youthCount} is null)::int`,
      enAttente: sql<number>`count(*) filter (where ${events.status} = 'realise' and ${events.validatedAt} is null)::int`,
      annules: sql<number>`count(*) filter (where ${events.status} = 'annule')::int`,
      communautesActives: sql<number>`count(distinct ${events.communityId}) filter (where ${comptes(o)})::int`,
    })
    .from(events)
    .where(and(porteeEvenements(acteur, o), gte(events.startsAt, du), lt(events.startsAt, au)));
  return r!;
}

/** Indicateurs, séries et répartitions : le socle commun au tableau de bord et aux rapports. */
export async function chargerIndicateurs(db: Db, acteur: Acteur, o: OptionsStatistiques) {
  const { periode } = o;
  const portee = porteeEvenements(acteur, o);
  const dansPeriode = and(portee, gte(events.startsAt, periode.du), lt(events.startsAt, periode.au));

  const [communautes] = await db
    .select({
      total: sql<number>`count(*)::int`,
      actives: sql<number>`count(*) filter (where ${communities.status} = 'active')::int`,
    })
    .from(communities)
    .where(porteeCommunautes(acteur, o));

  const [actuel, precedent] = await Promise.all([
    chiffresPeriode(db, acteur, o, periode.du, periode.au),
    chiffresPeriode(db, acteur, o, periode.precedente.du, periode.precedente.au),
  ]);

  // Séries par tranche (semaine ou mois), complétées par les tranches vides.
  const trunc = periode.granularite === "mois" ? sql.raw("'month'") : sql.raw("'week'");
  const brutes = await db
    .select({
      tranche: sql<string>`to_char(date_trunc(${trunc}, ${events.startsAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
      evenements: sql<number>`count(*)::int`,
      participants: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int`,
    })
    .from(events)
    .where(and(dansPeriode, comptes(o)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const parCle = new Map(brutes.map((b) => [b.tranche, b]));
  const serie = tranches(periode).map((d) => {
    const b = parCle.get(cleTranche(d));
    return { debut: cleTranche(d), evenements: b?.evenements ?? 0, participants: b?.participants ?? 0 };
  });

  // Répartition par domaine : un événement compte pour chacun des domaines de sa communauté.
  const parDomaine = await db
    .select({
      domaine: sql<string>`d.domaine`,
      evenements: sql<number>`count(*)::int`,
      participants: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int`,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .innerJoin(sql`unnest(${communities.domains}) as d(domaine)`, sql`true`)
    .where(and(dansPeriode, comptes(o)))
    .groupBy(sql`d.domaine`)
    .orderBy(desc(sql`count(*)`), asc(sql`d.domaine`));

  const parType = await db
    .select({ type: events.type, evenements: sql<number>`count(*)::int`, participants: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int` })
    .from(events)
    .where(and(dansPeriode, comptes(o)))
    .groupBy(events.type)
    .orderBy(desc(sql`count(*)`), asc(events.type));

  return { communautes: communautes ?? { total: 0, actives: 0 }, actuel, precedent, serie, parDomaine, parType };
}

/** Événements comptés dans les indicateurs : portée, filtres, période et règle de validation. */
export function conditionEvenementsComptes(acteur: Acteur, o: OptionsStatistiques): SQL {
  return and(porteeEvenements(acteur, o), gte(events.startsAt, o.periode.du), lt(events.startsAt, o.periode.au), comptes(o))!;
}

export async function chargerTableauDeBord(db: Db, acteur: Acteur, o: OptionsStatistiques, maintenant = new Date()) {
  const indicateurs = await chargerIndicateurs(db, acteur, o);
  const portee = porteeEvenements(acteur, o);

  const dans30j = new Date(maintenant.getTime() + 30 * 86_400_000);
  const aVenir = await db
    .select({ id: events.id, titre: events.title, debut: events.startsAt, type: events.type, statut: events.status, communaute: communities.name })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(portee, gte(events.startsAt, maintenant), lt(events.startsAt, dans30j), inArray(events.status, ["planifie", "brouillon"])))
    .orderBy(asc(events.startsAt))
    .limit(6);

  // Flux des dernières activités : événements récemment créés, modifiés ou validés, dans la portée.
  const flux = await db
    .select({
      id: events.id,
      titre: events.title,
      statut: events.status,
      valideLe: events.validatedAt,
      creeLe: events.createdAt,
      modifieLe: events.updatedAt,
      communaute: communities.name,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(portee)
    .orderBy(desc(sql`greatest(${events.updatedAt}, coalesce(${events.validatedAt}, ${events.updatedAt}))`))
    .limit(8);

  const alertes = await chargerAlertes(db, acteur, o, maintenant);

  return {
    ...indicateurs,
    aVenir,
    flux,
    alertes: alertes.liste,
    conventions: alertes.conventions,
  };
}

export type Alerte = { niveau: "critique" | "attention" | "info"; texte: string; href: string; nombre: number };

async function chargerAlertes(db: Db, acteur: Acteur, o: OptionsStatistiques, maintenant: Date) {
  const liste: Alerte[] = [];
  const portee = porteeEvenements(acteur, o);

  // Événements passés restés « planifiés » ou en brouillon : le bilan n'a pas été déclaré.
  const [{ n: sansBilan }] = (await db
    .select({ n: count() })
    .from(events)
    .where(and(portee, lt(events.endsAt, maintenant), inArray(events.status, ["planifie", "brouillon"])))) as [{ n: number }];
  if (sansBilan > 0) {
    liste.push({
      niveau: "attention",
      nombre: sansBilan,
      texte: `événement${sansBilan > 1 ? "s" : ""} passé${sansBilan > 1 ? "s" : ""} sans bilan déclaré`,
      href: "/evenements?statut=planifie",
    });
  }

  let conventionsChiffres: { actives: number; aEcheance: number; expirees: number; urgentes: number; seuilMin: number } | null = null;

  if (peutValiderEvenement(acteur)) {
    const [{ n: aValider }] = (await db
      .select({ n: count() })
      .from(events)
      .where(and(portee, eq(events.status, "realise"), isNull(events.validatedAt)))) as [{ n: number }];
    if (aValider > 0) liste.push({ niveau: "attention", nombre: aValider, texte: `bilan${aValider > 1 ? "s" : ""} à valider`, href: "/evenements?avalider=1" });
  }

  if (estAdmin(acteur) && !o.communaute) {
    const [{ n: orphelines }] = (await db
      .select({ n: count() })
      .from(communities)
      .where(
        and(
          isNull(communities.archivedAt),
          eq(communities.status, "active"),
          sql`not exists (select 1 from ${communityMemberships} m join ${users} u on u.id = m.user_id where m.community_id = ${communities.id} and u.status = 'actif')`,
        ),
      )) as [{ n: number }];
    const [{ n: demandes }] = (await db
      .select({ n: count() })
      .from(accessRequests)
      .where(eq(accessRequests.status, "en_attente"))) as [{ n: number }];
    if (demandes > 0) {
      liste.push({ niveau: "info", nombre: demandes, texte: `demande${demandes > 1 ? "s" : ""} d'accès en attente`, href: "/utilisateurs/demandes" });
    }
    if (orphelines > 0) {
      liste.push({ niveau: "info", nombre: orphelines, texte: `communauté${orphelines > 1 ? "s" : ""} active${orphelines > 1 ? "s" : ""} sans responsable`, href: "/communautes" });
    }
  }

  // Les conventions ne sont même pas interrogées pour un responsable.
  if (peutAccederAuxConventions(acteur)) {
    const seuils = await lireSeuils(db);
    const max = Math.max(...seuils);
    const min = Math.min(...seuils);
    const [c] = await db
      .select({
        actives: sql<number>`count(*) filter (where ${conventions.expiresAt} >= current_date)::int`,
        aEcheance: sql<number>`count(*) filter (where ${conventions.expiresAt} between current_date and current_date + ${max}::int)::int`,
        urgentes: sql<number>`count(*) filter (where ${conventions.expiresAt} between current_date and current_date + ${min}::int)::int`,
        expirees: sql<number>`count(*) filter (where ${conventions.expiresAt} < current_date)::int`,
      })
      .from(conventions)
      .where(and(eq(conventions.status, "active"), isNull(conventions.archivedAt), o.communaute ? eq(conventions.communityId, o.communaute) : undefined));
    conventionsChiffres = { ...c!, seuilMin: min };
    if (c!.expirees > 0) {
      liste.push({ niveau: "critique", nombre: c!.expirees, texte: `convention${c!.expirees > 1 ? "s" : ""} expirée${c!.expirees > 1 ? "s" : ""} encore active${c!.expirees > 1 ? "s" : ""}`, href: "/conventions?statut=expiree" });
    }
    if (c!.urgentes > 0) {
      liste.push({ niveau: "critique", nombre: c!.urgentes, texte: `convention${c!.urgentes > 1 ? "s" : ""} expire${c!.urgentes > 1 ? "nt" : ""} sous ${min} jours`, href: "/conventions?statut=expire_bientot" });
    }
    const bientot = c!.aEcheance - c!.urgentes;
    if (bientot > 0) {
      liste.push({ niveau: "attention", nombre: bientot, texte: `convention${bientot > 1 ? "s" : ""} à échéance sous ${max} jours`, href: "/conventions?statut=expire_bientot" });
    }
  }

  const ordre = { critique: 0, attention: 1, info: 2 } as const;
  liste.sort((a, b) => ordre[a.niveau] - ordre[b.niveau]);
  return { liste, conventions: conventionsChiffres };
}

const unAnPlusTot = (d: Date) => {
  const x = new Date(d.getTime());
  x.setUTCFullYear(x.getUTCFullYear() - 1);
  return x;
};

/**
 * Comparaison d'une année sur l'autre, avec la même portée et les mêmes règles de comptage
 * que les autres indicateurs : la période choisie face à la même période un an plus tôt,
 * puis les totaux des cinq dernières années civiles. Tout est calculé en SQL.
 */
export async function comparaisonAnnuelle(
  db: Db,
  acteur: Acteur,
  o: OptionsStatistiques,
  maintenant = new Date(),
) {
  const portee = porteeEvenements(acteur, o);
  const mesures = {
    evenements: sql<number>`count(*)::int`,
    participants: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int`,
    jeunes: sql<number>`coalesce(sum(${events.youthCount}), 0)::int`,
  };
  const sur = (du: Date, au: Date) =>
    db
      .select(mesures)
      .from(events)
      .where(
        and(
          portee,
          gte(events.startsAt, du),
          lt(events.startsAt, au),
          comptes(o),
        ),
      );

  const anneeCourante = maintenant.getUTCFullYear();
  const premiere = anneeCourante - 4;
  const annee = sql<number>`extract(year from ${events.startsAt} at time zone 'UTC')::int`;
  const du = unAnPlusTot(o.periode.du);
  const au = unAnPlusTot(o.periode.au);

  const [[actuel], [anPasse], parAnnee] = await Promise.all([
    sur(o.periode.du, o.periode.au),
    sur(du, au),
    db
      .select({ annee, ...mesures })
      .from(events)
      .where(
        and(
          portee,
          gte(events.startsAt, new Date(Date.UTC(premiere, 0, 1))),
          lt(events.startsAt, new Date(Date.UTC(anneeCourante + 1, 0, 1))),
          comptes(o),
        ),
      )
      .groupBy(annee)
      .orderBy(annee),
  ]);

  return {
    actuel: actuel!,
    anPasse: anPasse!,
    bornesAnPasse: { du, au },
    annees: Array.from({ length: 5 }, (_, i) => premiere + i).map(
      (a) =>
        parAnnee.find((p) => p.annee === a) ?? {
          annee: a,
          evenements: 0,
          participants: 0,
          jeunes: 0,
        },
    ),
  };
}

/** Évolution en pourcentage, ou null si la référence est nulle (pas de division par zéro). */
export function evolution(avant: number, apres: number) {
  return avant === 0 ? null : Math.round(((apres - avant) / avant) * 100);
}
