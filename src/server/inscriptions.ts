import { createHash } from "node:crypto";
import { and, asc, count, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { communities, eventRegistrations, events } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, exiger, introuvable, peutGererInscriptions, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaInscription, schemaReglagesInscription } from "@/lib/validation/inscriptions";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { celluleCsv } from "./journal";
import { consommerTentative, type RegleLimitation } from "./limitation";
import { telephoneCsv } from "./presences";

// Inscriptions du public. Ouvertes événement par événement par l'organisateur, seulement
// sur un événement publié, avant son début, dans la limite des places. La liste nominative
// suit les règles de portée de l'événement et s'efface un an après sa fin.

export const REGLE_INSCRIPTION_IP: RegleLimitation = {
  max: 20,
  fenetreMs: 60 * 60 * 1000,
};
const CONSERVATION_MS = 365 * 24 * 60 * 60 * 1000;

/** Efface les inscriptions des événements terminés depuis plus d'un an. */
export async function purgerInscriptions(db: Db, maintenant = new Date()) {
  const limite = new Date(maintenant.getTime() - CONSERVATION_MS);
  await db.execute(sql`delete from event_registrations r using events e where e.id = r.event_id and e.ends_at < ${limite.toISOString()}`);
}

const ouvertAuPublic = and(
  isNotNull(events.publishedAt),
  ne(events.status, "brouillon"),
  ne(events.status, "annule"),
  isNull(communities.archivedAt),
  eq(events.registrationOpen, true),
);

/** État public des inscriptions d'un événement : ouvertes, complètes, places restantes. */
export async function etatInscriptionsPublic(db: Db, evenementId: string, maintenant = new Date()) {
  const [e] = await db
    .select({
      ouvert: sql<boolean>`coalesce(${ouvertAuPublic}, false)`,
      debut: events.startsAt,
      capacite: events.capacity,
      inscrits: sql<number>`(select count(*)::int from event_registrations r where r.event_id = ${events.id})`,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(eq(events.id, evenementId))
    .limit(1);
  if (!e || !e.ouvert || e.debut <= maintenant) return { ouvertes: false as const };
  const restantes = e.capacite === null ? null : Math.max(0, e.capacite - e.inscrits);
  return { ouvertes: true as const, complet: restantes === 0, restantes };
}

export type ResultatInscription = { statut: "inscrite" } | { statut: "limite" };

export async function inscrire(db: Db, evenementId: string, entree: unknown, ip: string, maintenant = new Date()): Promise<ResultatInscription> {
  const d = schemaInscription.parse(entree);
  const empreinte = createHash("sha256").update(`inscription:${ip}`).digest("hex").slice(0, 32);
  const limite = await consommerTentative(db, `inscription:ip:${empreinte}`, REGLE_INSCRIPTION_IP, maintenant.getTime());
  if (!limite.autorise) return { statut: "limite" };
  await purgerInscriptions(db, maintenant);

  await db.transaction(async (tx) => {
    // Verrou sur l'événement : deux inscriptions simultanées ne dépassent pas la capacité.
    const [e] = await tx
      .select({
        id: events.id,
        debut: events.startsAt,
        capacite: events.capacity,
        ouvert: sql<boolean>`coalesce(${ouvertAuPublic}, false)`,
      })
      .from(events)
      .innerJoin(communities, eq(communities.id, events.communityId))
      .where(eq(events.id, evenementId))
      .for("update", { of: events })
      .limit(1);
    if (!e || !e.ouvert || e.debut <= maintenant) throw new ErreurMetier("Les inscriptions à cet événement ne sont pas ouvertes.");
    const [deja] = await tx
      .select({ id: eventRegistrations.id })
      .from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, evenementId), eq(eventRegistrations.email, d.email)))
      .limit(1);
    // Déjà inscrite : même réponse qu'une nouvelle inscription, rien n'est révélé.
    if (deja) return;
    if (e.capacite !== null) {
      const [{ n }] = (await tx.select({ n: count() }).from(eventRegistrations).where(eq(eventRegistrations.eventId, evenementId))) as [{ n: number }];
      if (n >= e.capacite) throw new ErreurMetier("Désolé, l'événement est complet.");
    }
    await tx
      .insert(eventRegistrations)
      .values({
        eventId: evenementId,
        fullName: d.nom.replace(/\s+/g, " "),
        email: d.email,
        phone: d.telephone ?? null,
        isYouth: d.tranche === "jeune",
      })
      .onConflictDoNothing();
  });
  return { statut: "inscrite" };
}

// Côté organisateur

async function evenementAutorise(db: Db, acteur: Acteur, evenementId: string) {
  const [ev] = await db
    .select({
      id: events.id,
      communityId: events.communityId,
      archivee: communities.archivedAt,
      statut: events.status,
      publie: events.publishedAt,
      ouvertes: events.registrationOpen,
      capacite: events.capacity,
      debut: events.startsAt,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.id, evenementId), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!ev) throw introuvable();
  return ev;
}

export async function listerInscriptions(db: Db, acteur: Acteur, evenementId: string) {
  const ev = await evenementAutorise(db, acteur, evenementId);
  await purgerInscriptions(db);
  const liste = await db
    .select({
      id: eventRegistrations.id,
      nom: eventRegistrations.fullName,
      email: eventRegistrations.email,
      telephone: eventRegistrations.phone,
      jeune: eventRegistrations.isYouth,
      date: eventRegistrations.createdAt,
    })
    .from(eventRegistrations)
    .where(eq(eventRegistrations.eventId, evenementId))
    .orderBy(asc(eventRegistrations.createdAt));
  return {
    liste,
    ouvertes: ev.ouvertes,
    capacite: ev.capacite,
    publie: Boolean(ev.publie) && ev.statut !== "brouillon",
    gerer: peutGererInscriptions(acteur, ev) && !ev.archivee,
  };
}

export async function reglerInscriptions(db: Db, acteur: Acteur, evenementId: string, entree: unknown) {
  const ev = await evenementAutorise(db, acteur, evenementId);
  exiger(peutGererInscriptions(acteur, ev) && !ev.archivee);
  const d = schemaReglagesInscription.parse(entree);
  if (d.ouvertes && (ev.statut === "brouillon" || ev.statut === "annule")) {
    throw new ErreurMetier("Impossible d'ouvrir les inscriptions d'un brouillon ou d'un événement annulé.");
  }
  await db.update(events).set({ registrationOpen: d.ouvertes, capacity: d.capacite }).where(eq(events.id, evenementId));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.inscriptionsReglees,
    typeRessource: "evenement",
    idRessource: evenementId,
    metadonnees: { ouvertes: d.ouvertes, capacite: d.capacite },
  });
}

export async function retirerInscription(db: Db, acteur: Acteur, inscriptionId: string) {
  const [r] = await db.select({ eventId: eventRegistrations.eventId }).from(eventRegistrations).where(eq(eventRegistrations.id, inscriptionId)).limit(1);
  if (!r) throw introuvable();
  const ev = await evenementAutorise(db, acteur, r.eventId);
  exiger(peutGererInscriptions(acteur, ev) && !ev.archivee);
  await db.delete(eventRegistrations).where(eq(eventRegistrations.id, inscriptionId));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.inscriptionRetiree,
    typeRessource: "evenement",
    idRessource: r.eventId,
  });
  return r.eventId;
}

const fmtCsv = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Africa/Lome",
});

/** Export CSV pour que l'organisateur prévienne les inscrits. Journalisé, sans contenu. */
export async function exporterInscriptions(db: Db, acteur: Acteur, evenementId: string) {
  const { liste, gerer } = await listerInscriptions(db, acteur, evenementId);
  exiger(gerer);
  const lignes = [
    ["Nom", "Adresse e-mail", "Téléphone", "Tranche d'âge", "Inscription"],
    ...liste.map((r) => [r.nom, r.email, telephoneCsv(r.telephone), r.jeune ? "Moins de 25 ans" : "25 ans ou plus", fmtCsv.format(r.date)]),
  ];
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.inscriptionsExportees,
    typeRessource: "evenement",
    idRessource: evenementId,
    metadonnees: { lignes: liste.length },
  });
  return "﻿" + lignes.map((l) => l.map(celluleCsv).join(";")).join("\r\n") + "\r\n";
}
