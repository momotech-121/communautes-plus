import { and, asc, count, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { auditLogs, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { exiger, peutConsulterAudit, type Acteur } from "@/lib/authz";
import { actionsDeCategorie, libelleAction, LIBELLES_RESULTAT, resumeMetadonnees, type CategorieAudit } from "@/lib/audit-libelles";
import type { ResultatAudit } from "@/lib/constantes";
import { ACTIONS_AUDIT, journaliser } from "./audit";

// Lecture du journal d'audit, réservée à l'Institut. Le journal est en ajout seul
// (déclencheur PostgreSQL) : cette couche ne fait que lire, filtrer et exporter.

export const TAILLE_PAGE_JOURNAL = 50;
export const MAX_LIGNES_EXPORT = 5000;

export type FiltresJournal = {
  categorie?: CategorieAudit;
  resultat?: ResultatAudit;
  acteur?: string | "anonyme";
  typeRessource?: string;
  idRessource?: string;
  du?: Date;
  au?: Date;
  page?: number;
};

function conditions(f: FiltresJournal): SQL | undefined {
  const c: SQL[] = [];
  if (f.categorie) c.push(inArray(auditLogs.action, actionsDeCategorie(f.categorie)));
  if (f.resultat) c.push(eq(auditLogs.result, f.resultat));
  if (f.acteur === "anonyme") c.push(isNull(auditLogs.actorId));
  else if (f.acteur) c.push(eq(auditLogs.actorId, f.acteur));
  if (f.typeRessource) c.push(eq(auditLogs.resourceType, f.typeRessource));
  if (f.idRessource) c.push(eq(auditLogs.resourceId, f.idRessource));
  if (f.du) c.push(gte(auditLogs.createdAt, f.du));
  if (f.au) c.push(lt(auditLogs.createdAt, f.au));
  return c.length ? and(...c) : undefined;
}

function requeteLignes(db: Db, ou: SQL | undefined) {
  return db
    .select({
      id: auditLogs.id,
      date: auditLogs.createdAt,
      action: auditLogs.action,
      resultat: auditLogs.result,
      typeRessource: auditLogs.resourceType,
      idRessource: auditLogs.resourceId,
      metadonnees: auditLogs.metadata,
      acteurId: auditLogs.actorId,
      acteur: users.name,
      role: users.role,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(ou)
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id));
}

export async function lireJournal(db: Db, acteur: Acteur, f: FiltresJournal = {}) {
  exiger(peutConsulterAudit(acteur));
  const ou = conditions(f);
  const [{ total }] = (await db.select({ total: count() }).from(auditLogs).where(ou)) as [{ total: number }];
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE_JOURNAL));
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), pages);
  const lignes = await requeteLignes(db, ou)
    .limit(TAILLE_PAGE_JOURNAL)
    .offset((page - 1) * TAILLE_PAGE_JOURNAL);
  return { lignes, total, page, pages };
}

/** Personnes apparaissant dans le journal, pour le filtre « acteur ». */
export async function acteursDuJournal(db: Db, acteur: Acteur) {
  exiger(peutConsulterAudit(acteur));
  return db
    .selectDistinct({ id: users.id, nom: users.name, role: users.role })
    .from(auditLogs)
    .innerJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(asc(users.name));
}

const REFUS = [ACTIONS_AUDIT.accesRefuse, ACTIONS_AUDIT.connexionRefusee];

/**
 * Synthèse des sept derniers jours et signaux à surveiller : comptes qui accumulent
 * des refus sur 24 heures (au moins trois), tentatives de connexion sur des comptes inconnus.
 */
export async function syntheseJournal(db: Db, acteur: Acteur, maintenant = new Date()) {
  exiger(peutConsulterAudit(acteur));
  const semaine = new Date(maintenant.getTime() - 7 * 86400000);
  const jour = new Date(maintenant.getTime() - 86400000);

  const [s] = await db
    .select({
      total: sql<number>`count(*)::int`,
      refus: sql<number>`count(*) filter (where ${auditLogs.result} = 'refuse')::int`,
      connexions: sql<number>`count(*) filter (where ${auditLogs.action} = ${ACTIONS_AUDIT.connexion})::int`,
      conventions: sql<number>`count(*) filter (where ${auditLogs.action} in (${ACTIONS_AUDIT.conventionConsultee}, ${ACTIONS_AUDIT.conventionTelechargee}))::int`,
    })
    .from(auditLogs)
    .where(gte(auditLogs.createdAt, semaine));

  const signaux = await db
    .select({ acteurId: auditLogs.actorId, nom: users.name, role: users.role, refus: count(), dernier: sql<Date>`max(${auditLogs.createdAt})` })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(and(inArray(auditLogs.action, REFUS), eq(auditLogs.result, "refuse"), gte(auditLogs.createdAt, jour)))
    .groupBy(auditLogs.actorId, users.name, users.role)
    .having(sql`count(*) >= 3`)
    .orderBy(desc(count()));

  return { semaine: s!, depuis: semaine.toISOString().slice(0, 10), signaux };
}

/** Neutralise l'injection de formules (=, +, -, @) à l'ouverture dans un tableur. */
export function celluleCsv(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const fmtCsv = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium", timeZone: "Africa/Lome" });

/** Export CSV (séparateur « ; » et BOM pour Excel en français). L'export lui-même est journalisé. */
export async function exporterJournal(db: Db, acteur: Acteur, f: FiltresJournal = {}) {
  exiger(peutConsulterAudit(acteur));
  const lignes = await requeteLignes(db, conditions(f)).limit(MAX_LIGNES_EXPORT + 1);
  const tronque = lignes.length > MAX_LIGNES_EXPORT;
  const retenues = lignes.slice(0, MAX_LIGNES_EXPORT);

  const entete = ["Date (Lomé)", "Acteur", "Rôle", "Action", "Code action", "Ressource", "Identifiant", "Résultat", "Détails"];
  const corps = retenues.map((l) =>
    [
      fmtCsv.format(l.date),
      l.acteur ?? "Inconnu",
      l.role ?? "",
      libelleAction(l.action),
      l.action,
      l.typeRessource,
      l.idRessource ?? "",
      LIBELLES_RESULTAT[l.resultat],
      resumeMetadonnees(l.metadonnees),
    ]
      .map(celluleCsv)
      .join(";"),
  );
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.journalExporte,
    typeRessource: "journal",
    metadonnees: {
      lignes: retenues.length,
      tronque,
      filtres: Object.entries(f)
        .filter(([k, v]) => v !== undefined && k !== "page")
        .map(([k]) => k),
    },
  });
  return { csv: "﻿" + [entete.join(";"), ...corps].join("\r\n") + "\r\n", lignes: retenues.length, tronque };
}
