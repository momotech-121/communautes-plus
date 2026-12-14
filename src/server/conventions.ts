import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, ilike, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { auditLogs, communities, conventions, settings, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { exiger, introuvable, peutAccederAuxConventions, peutModifierReglages, type Acteur } from "@/lib/authz";
import type { StatutConvention } from "@/lib/constantes";
import { aujourdhuiLome, normaliserSeuils, statutAffiche, transitionPermise, type StatutAffiche } from "@/lib/conventions";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { detecterType, nettoyerNomFichier, TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import {
  schemaModificationConvention,
  schemaNouvelleConvention,
  schemaSeuils,
  schemaStatutConvention,
  TAILLE_PAGE_CONVENTIONS,
  TYPES_FICHIER_CONVENTION,
} from "@/lib/validation/conventions";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import type { Stockage } from "./stockage/types";

// Espace hautement confidentiel. Chaque fonction exportée commence par vérifier
// peutAccederAuxConventions : un responsable n'obtient jamais une ligne, même par un
// identifiant forgé. Les notes internes et les clés de stockage ne sortent pas d'ici
// autrement que vers les écrans de l'Institut, et jamais vers le journal.

const CLE_SEUILS = "convention_alert_days";

function exigerAcces(acteur: Acteur) {
  exiger(peutAccederAuxConventions(acteur));
}

export async function lireSeuils(db: Db): Promise<number[]> {
  const [s] = await db.select({ v: settings.value }).from(settings).where(eq(settings.key, CLE_SEUILS));
  return normaliserSeuils(s?.v);
}

export async function modifierSeuils(db: Db, acteur: Acteur, entree: unknown) {
  exiger(peutModifierReglages(acteur));
  const seuils = [...schemaSeuils.parse(entree)].sort((a, b) => b - a);
  await db
    .insert(settings)
    .values({ key: CLE_SEUILS, value: seuils, updatedBy: acteur.id })
    .onConflictDoUpdate({ target: settings.key, set: { value: seuils, updatedBy: acteur.id, updatedAt: new Date() } });
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.seuilsModifies, typeRessource: "reglage", metadonnees: { seuils } });
  return seuils;
}

export type FiltresConventions = { recherche?: string; communaute?: string; statut?: StatutAffiche; archivees?: boolean; page?: number };

const echapperMotif = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function conditionStatut(statut: StatutAffiche, max: number): SQL {
  const actif = eq(conventions.status, "active");
  switch (statut) {
    case "expiree":
      return and(actif, sql`${conventions.expiresAt} < current_date`)!;
    case "expire_bientot":
      return and(actif, sql`${conventions.expiresAt} between current_date and current_date + ${max}::int`)!;
    case "active":
      return and(actif, sql`${conventions.expiresAt} > current_date + ${max}::int`)!;
    default:
      return eq(conventions.status, statut);
  }
}

export async function listerConventions(db: Db, acteur: Acteur, f: FiltresConventions = {}) {
  exigerAcces(acteur);
  const seuils = await lireSeuils(db);
  const max = Math.max(...seuils);
  const conditions: SQL[] = [f.archivees ? isNotNull(conventions.archivedAt) : isNull(conventions.archivedAt)];
  const q = f.recherche?.trim();
  if (q) {
    const motif = echapperMotif(q);
    conditions.push(or(ilike(conventions.reference, motif), ilike(conventions.purpose, motif), ilike(communities.name, motif))!);
  }
  if (f.communaute) conditions.push(eq(conventions.communityId, f.communaute));
  if (f.statut) conditions.push(conditionStatut(f.statut, max));
  const ou = and(...conditions);

  const [{ total }] = (await db
    .select({ total: count() })
    .from(conventions)
    .innerJoin(communities, eq(communities.id, conventions.communityId))
    .where(ou)) as [{ total: number }];
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE_CONVENTIONS));
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), pages);

  const suivi = alias(users, "suivi");
  const lignes = await db
    .select({
      id: conventions.id,
      reference: conventions.reference,
      objet: conventions.purpose,
      status: conventions.status,
      startsAt: conventions.startsAt,
      expiresAt: conventions.expiresAt,
      fichier: sql<boolean>`${conventions.privateStorageKey} is not null`,
      communauteId: communities.id,
      communaute: communities.name,
      suivi: suivi.name,
    })
    .from(conventions)
    .innerJoin(communities, eq(communities.id, conventions.communityId))
    .leftJoin(suivi, eq(suivi.id, conventions.followUpUserId))
    .where(ou)
    // Les résiliées en dernier, puis les échéances les plus proches d'abord.
    .orderBy(sql`(${conventions.status} = 'resiliee')`, asc(conventions.expiresAt), asc(conventions.reference))
    .limit(TAILLE_PAGE_CONVENTIONS)
    .offset((page - 1) * TAILLE_PAGE_CONVENTIONS);

  const jour = aujourdhuiLome();
  return {
    lignes: lignes.map((l) => ({ ...l, statut: statutAffiche(l, jour, seuils) })),
    total,
    page,
    pages,
    seuils,
  };
}

/** Comptage par statut affiché, pour les pastilles de filtre. */
export async function compterParStatut(db: Db, acteur: Acteur) {
  exigerAcces(acteur);
  const max = Math.max(...(await lireSeuils(db)));
  const [r] = await db
    .select({
      en_preparation: sql<number>`count(*) filter (where ${conventions.status} = 'en_preparation')::int`,
      active: sql<number>`count(*) filter (where ${conventions.status} = 'active' and ${conventions.expiresAt} > current_date + ${max}::int)::int`,
      expire_bientot: sql<number>`count(*) filter (where ${conventions.status} = 'active' and ${conventions.expiresAt} between current_date and current_date + ${max}::int)::int`,
      expiree: sql<number>`count(*) filter (where ${conventions.status} = 'active' and ${conventions.expiresAt} < current_date)::int`,
      resiliee: sql<number>`count(*) filter (where ${conventions.status} = 'resiliee')::int`,
    })
    .from(conventions)
    .where(isNull(conventions.archivedAt));
  return r as Record<StatutAffiche, number>;
}

async function chargerBrute(db: Db, id: string) {
  const [c] = await db.select().from(conventions).where(eq(conventions.id, id)).limit(1);
  if (!c) throw introuvable();
  return c;
}

/** Fiche complète. La consultation est journalisée, comme le demande le cahier. */
export async function chargerConvention(db: Db, acteur: Acteur, id: string, options: { journaliser?: boolean } = {}) {
  exigerAcces(acteur);
  const c = await chargerBrute(db, id);
  const suivi = alias(users, "suivi");
  const auteur = alias(users, "auteur");
  const [contexte] = await db
    .select({ communaute: communities.name, communauteArchivee: communities.archivedAt, suivi: suivi.name, auteur: auteur.name })
    .from(conventions)
    .innerJoin(communities, eq(communities.id, conventions.communityId))
    .innerJoin(auteur, eq(auteur.id, conventions.createdBy))
    .leftJoin(suivi, eq(suivi.id, conventions.followUpUserId))
    .where(eq(conventions.id, id));

  if (options.journaliser !== false) {
    await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.conventionConsultee, typeRessource: "convention", idRessource: id });
  }

  const acteurJournal = alias(users, "acteur_journal");
  const historique = await db
    .select({ id: auditLogs.id, action: auditLogs.action, date: auditLogs.createdAt, acteur: acteurJournal.name, metadonnees: auditLogs.metadata })
    .from(auditLogs)
    .leftJoin(acteurJournal, eq(acteurJournal.id, auditLogs.actorId))
    .where(and(eq(auditLogs.resourceType, "convention"), eq(auditLogs.resourceId, id), ne(auditLogs.action, ACTIONS_AUDIT.conventionConsultee)))
    .orderBy(desc(auditLogs.createdAt))
    .limit(15);

  const [{ consultations }] = (await db
    .select({ consultations: count() })
    .from(auditLogs)
    .where(and(eq(auditLogs.resourceType, "convention"), eq(auditLogs.resourceId, id), eq(auditLogs.action, ACTIONS_AUDIT.conventionConsultee)))) as [
    { consultations: number },
  ];

  const seuils = await lireSeuils(db);
  const { privateStorageKey, ...visible } = c;
  return {
    convention: visible,
    aFichier: privateStorageKey !== null,
    ...contexte!,
    statut: statutAffiche(c, aujourdhuiLome(), seuils),
    transitions: (["active", "resiliee"] as const).filter((s) => transitionPermise(c.status, s)),
    historique,
    consultations,
    seuils,
  };
}

export async function optionsFormulaire(db: Db, acteur: Acteur) {
  exigerAcces(acteur);
  const [communautes, suivis] = await Promise.all([
    db.select({ id: communities.id, nom: communities.name }).from(communities).where(isNull(communities.archivedAt)).orderBy(asc(communities.name)),
    db
      .select({ id: users.id, nom: users.name })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.status, "actif")))
      .orderBy(asc(users.name)),
  ]);
  return { communautes, suivis };
}

async function verifierSuivi(db: Db, userId: string | null | undefined) {
  if (!userId) return;
  const [u] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.role, "admin"), eq(users.status, "actif")));
  // Le suivi est une personne de l'Institut : jamais un responsable de communauté.
  if (!u) throw new ErreurMetier("Le suivi doit être confié à un administrateur actif.", { followUpUserId: "Choisir un administrateur actif." });
}

async function verifierReference(db: Db, reference: string, saufId?: string) {
  const [r] = await db
    .select({ id: conventions.id })
    .from(conventions)
    .where(and(sql`upper(${conventions.reference}) = ${reference}`, saufId ? ne(conventions.id, saufId) : undefined));
  if (r) throw new ErreurMetier("Cette référence existe déjà.", { reference: "Référence déjà utilisée." });
}

export async function creerConvention(db: Db, acteur: Acteur, entree: Record<string, unknown>) {
  exigerAcces(acteur);
  const d = schemaNouvelleConvention.parse(entree);
  const [communaute] = await db.select({ archivee: communities.archivedAt }).from(communities).where(eq(communities.id, d.communityId));
  if (!communaute) throw new ErreurMetier("Communauté inconnue.", { communityId: "Communauté inconnue." });
  if (communaute.archivee) throw new ErreurMetier("Cette communauté est archivée.", { communityId: "Communauté archivée." });
  await verifierReference(db, d.reference);
  await verifierSuivi(db, d.followUpUserId);

  const [c] = await db
    .insert(conventions)
    .values({
      communityId: d.communityId,
      reference: d.reference,
      purpose: d.purpose,
      signedAt: d.signedAt ?? null,
      startsAt: d.startsAt,
      expiresAt: d.expiresAt,
      status: d.status,
      internalNotes: d.internalNotes,
      followUpUserId: d.followUpUserId ?? null,
      createdBy: acteur.id,
    })
    .returning({ id: conventions.id });
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.conventionCreee,
    typeRessource: "convention",
    idRessource: c!.id,
    metadonnees: { reference: d.reference, statut: d.status },
  });
  return { id: c!.id };
}

export async function modifierConvention(db: Db, acteur: Acteur, id: string, entree: Record<string, unknown>) {
  exigerAcces(acteur);
  const actuelle = await chargerBrute(db, id);
  if (actuelle.archivedAt) throw new ErreurMetier("Restaurer la convention avant de la modifier.");
  const d = schemaModificationConvention.parse(entree);
  if (actuelle.status === "active" && !d.signedAt) {
    throw new ErreurMetier("Une convention active garde sa date de signature.", { signedAt: "Date de signature requise." });
  }
  if (d.reference !== actuelle.reference) await verifierReference(db, d.reference, id);
  await verifierSuivi(db, d.followUpUserId);

  const valeurs = {
    reference: d.reference,
    purpose: d.purpose,
    signedAt: d.signedAt ?? null,
    startsAt: d.startsAt,
    expiresAt: d.expiresAt,
    internalNotes: d.internalNotes,
    followUpUserId: d.followUpUserId ?? null,
  };
  const changes = (Object.keys(valeurs) as (keyof typeof valeurs)[]).filter((k) => actuelle[k] !== valeurs[k]);
  if (changes.length === 0) return;
  await db.update(conventions).set(valeurs).where(eq(conventions.id, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.conventionModifiee,
    typeRessource: "convention",
    idRessource: id,
    // Les noms de champs seulement ; « internalNotes » est d'ailleurs filtré par le nettoyage du journal.
    metadonnees: { champs: changes.map((c) => (c === "internalNotes" ? "notes_internes" : c)) },
  });
}

export async function changerStatutConvention(db: Db, acteur: Acteur, id: string, entree: unknown) {
  exigerAcces(acteur);
  const vers = schemaStatutConvention.parse(entree) as StatutConvention;
  const c = await chargerBrute(db, id);
  if (c.archivedAt) throw new ErreurMetier("Restaurer la convention avant de changer son statut.");
  if (!transitionPermise(c.status, vers)) throw new ErreurMetier("Ce changement de statut n'est pas prévu.");
  if (vers === "active" && !c.signedAt) throw new ErreurMetier("Renseigner la date de signature avant d'activer la convention.");
  const [ok] = await db
    .update(conventions)
    .set({ status: vers })
    .where(and(eq(conventions.id, id), eq(conventions.status, c.status)))
    .returning({ id: conventions.id });
  if (!ok) throw new ErreurMetier("La convention a été modifiée entre-temps. Recharger la page.");
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.conventionStatut,
    typeRessource: "convention",
    idRessource: id,
    metadonnees: { de: c.status, vers },
  });
}

export async function archiverConvention(db: Db, acteur: Acteur, id: string, archiver: boolean) {
  exigerAcces(acteur);
  await chargerBrute(db, id);
  const [ok] = await db
    .update(conventions)
    .set({ archivedAt: archiver ? new Date() : null })
    .where(and(eq(conventions.id, id), archiver ? isNull(conventions.archivedAt) : isNotNull(conventions.archivedAt)))
    .returning({ id: conventions.id });
  if (!ok) throw new ErreurMetier(archiver ? "Déjà archivée." : "Cette convention n'est pas archivée.");
  await journaliser(db, {
    acteurId: acteur.id,
    action: archiver ? ACTIONS_AUDIT.conventionArchivee : ACTIONS_AUDIT.conventionRestauree,
    typeRessource: "convention",
    idRessource: id,
  });
}

export async function deposerFichierConvention(db: Db, stockage: Stockage, acteur: Acteur, id: string, fichier: { nom: string; octets: Uint8Array }) {
  exigerAcces(acteur);
  const c = await chargerBrute(db, id);
  if (c.archivedAt) throw new ErreurMetier("Restaurer la convention avant d'y joindre un fichier.");
  if (fichier.octets.length === 0) throw new ErreurMetier("Le fichier est vide.");
  if (fichier.octets.length > TAILLE_MAX_FICHIER) throw new ErreurMetier("Fichier trop lourd : 4 Mo au maximum.");
  const type = detecterType(fichier.octets, fichier.nom);
  if (!type || !TYPES_FICHIER_CONVENTION.has(type.mime)) {
    throw new ErreurMetier("Format refusé : la convention doit être un PDF ou un document Word dont l'extension correspond au contenu.");
  }

  const cle = `conventions/${id}/${randomUUID()}`;
  await stockage.deposer(cle, fichier.octets, type.mime);
  const [ok] = await db
    .update(conventions)
    .set({
      privateStorageKey: cle,
      fileName: nettoyerNomFichier(fichier.nom, type.extension),
      fileMimeType: type.mime,
      fileSizeBytes: fichier.octets.length,
    })
    .where(and(eq(conventions.id, id), c.privateStorageKey ? eq(conventions.privateStorageKey, c.privateStorageKey) : isNull(conventions.privateStorageKey)))
    .returning({ id: conventions.id });
  if (!ok) {
    await stockage.supprimer(cle).catch(() => undefined);
    throw new ErreurMetier("Le fichier a été remplacé entre-temps. Recharger la page.");
  }
  // L'ancienne version n'est supprimée qu'une fois la nouvelle enregistrée.
  if (c.privateStorageKey) await stockage.supprimer(c.privateStorageKey).catch(() => undefined);
  await journaliser(db, {
    acteurId: acteur.id,
    action: c.privateStorageKey ? ACTIONS_AUDIT.conventionFichierRemplace : ACTIONS_AUDIT.conventionFichierAjoute,
    typeRessource: "convention",
    idRessource: id,
    metadonnees: { type: type.mime, taille: fichier.octets.length },
  });
}

export async function telechargerConvention(db: Db, stockage: Stockage, acteur: Acteur, id: string) {
  exigerAcces(acteur);
  const c = await chargerBrute(db, id);
  if (!c.privateStorageKey || !c.fileName || !c.fileMimeType) throw introuvable();
  const octets = await stockage.lire(c.privateStorageKey);
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.conventionTelechargee, typeRessource: "convention", idRessource: id });
  return { nom: c.fileName, mime: c.fileMimeType, octets };
}
