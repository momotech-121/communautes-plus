import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { communities, eventAttachments, events, users } from "@/db/schema";
import type { Db } from "@/db/types";
import {
  chargerCommunauteAutorisee,
  conditionPortee,
  estAdmin,
  exiger,
  introuvable,
  peutCreerEvenement,
  peutModifierEvenement,
  peutValiderEvenement,
  type Acteur,
} from "@/lib/authz";
import type { StatutEvenement, TypeEvenement } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { detecterType, nettoyerNomFichier, PIECES_MAX_PAR_EVENEMENT, TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import { schemaEvenement, schemaModificationEvenement, TAILLE_PAGE_EVENEMENTS } from "@/lib/validation/evenements";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { colonnesLogo } from "./logos";
import { clesMediasEvenement } from "./medias";
import type { Stockage } from "./stockage/types";

// Événements. Toute lecture filtre par conditionPortee(events.communityId), y compris
// les pièces jointes, qui ne sont jamais lues sans repasser par leur événement.

export type FiltresEvenements = {
  recherche?: string;
  communaute?: string;
  type?: TypeEvenement;
  statut?: StatutEvenement;
  du?: Date;
  au?: Date;
  aValider?: boolean;
  page?: number;
};

const echapperMotif = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listerEvenements(db: Db, acteur: Acteur, f: FiltresEvenements = {}) {
  const conditions: SQL[] = [conditionPortee(acteur, events.communityId)];
  const q = f.recherche?.trim();
  if (q) {
    const motif = echapperMotif(q);
    conditions.push(or(ilike(events.title, motif), ilike(events.description, motif), ilike(events.location, motif))!);
  }
  if (f.communaute) conditions.push(eq(events.communityId, f.communaute));
  if (f.type) conditions.push(eq(events.type, f.type));
  if (f.statut) conditions.push(eq(events.status, f.statut));
  if (f.du) conditions.push(gte(events.startsAt, f.du));
  if (f.au) conditions.push(lt(events.startsAt, f.au));
  if (f.aValider) conditions.push(and(eq(events.status, "realise"), isNull(events.validatedAt))!);
  const ou = and(...conditions);

  const [{ total }] = (await db.select({ total: count() }).from(events).where(ou)) as [{ total: number }];
  const pages = Math.max(1, Math.ceil(total / TAILLE_PAGE_EVENEMENTS));
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), pages);

  const lignes = await db
    .select({
      id: events.id,
      titre: events.title,
      type: events.type,
      statut: events.status,
      debut: events.startsAt,
      fin: events.endsAt,
      lieu: events.location,
      participants: events.attendanceCount,
      jeunes: events.youthCount,
      valideLe: events.validatedAt,
      communauteId: communities.id,
      communaute: communities.name,
      domaine: sql<string | null>`${communities.domains}[1]`,
      pieces: sql<number>`(select count(*)::int from event_attachments a where a.event_id = ${events.id})`,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(ou)
    .orderBy(desc(events.startsAt), asc(events.title))
    .limit(TAILLE_PAGE_EVENEMENTS)
    .offset((page - 1) * TAILLE_PAGE_EVENEMENTS);

  return { lignes, total, page, pages };
}

/** Nombre d'événements réalisés qui attendent la validation de l'Institut (admin seulement). */
export async function compterAValider(db: Db, acteur: Acteur) {
  if (!estAdmin(acteur)) return 0;
  const [{ n }] = (await db
    .select({ n: count() })
    .from(events)
    .where(and(eq(events.status, "realise"), isNull(events.validatedAt)))) as [{ n: number }];
  return n;
}

async function chargerBrut(db: Db, acteur: Acteur, id: string) {
  const [ev] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, id), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!ev) throw introuvable();
  return ev;
}

export async function chargerEvenement(db: Db, acteur: Acteur, id: string) {
  const ev = await chargerBrut(db, acteur, id);
  const createur = alias(users, "createur");
  const validateur = alias(users, "validateur");
  const [contexte] = await db
    .select({
      communaute: communities.name,
      communauteArchivee: communities.archivedAt,
      domaine: sql<string | null>`${communities.domains}[1]`,
      ...colonnesLogo,
      createur: createur.name,
      validateur: validateur.name,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .innerJoin(createur, eq(createur.id, events.createdBy))
    .leftJoin(validateur, eq(validateur.id, events.validatedBy))
    .where(eq(events.id, id));

  const pieces = await db
    .select({
      id: eventAttachments.id,
      nom: eventAttachments.filename,
      mime: eventAttachments.mimeType,
      taille: eventAttachments.sizeBytes,
      date: eventAttachments.createdAt,
    })
    .from(eventAttachments)
    .where(eq(eventAttachments.eventId, id))
    .orderBy(asc(eventAttachments.createdAt));

  const modifiable = peutModifierEvenement(acteur, ev) && !contexte!.communauteArchivee;
  return {
    evenement: ev,
    ...contexte!,
    pieces,
    droits: {
      modifier: modifiable,
      supprimer: modifiable && ev.status === "brouillon",
      valider: peutValiderEvenement(acteur) && ev.status === "realise" && !ev.validatedAt,
      rouvrir: peutValiderEvenement(acteur) && Boolean(ev.validatedAt),
      deposer: modifiable && pieces.length < PIECES_MAX_PAR_EVENEMENT,
    },
  };
}

/** Communautés dans lesquelles la personne peut déclarer un événement (non archivées). */
export async function communautesPourEvenement(db: Db, acteur: Acteur) {
  return db
    .select({ id: communities.id, nom: communities.name })
    .from(communities)
    .where(and(conditionPortee(acteur, communities.id), isNull(communities.archivedAt)))
    .orderBy(asc(communities.name));
}

function colonnes(d: ReturnType<ReturnType<typeof schemaModificationEvenement>["parse"]>) {
  return {
    title: d.title,
    type: d.type,
    status: d.status,
    location: d.location ?? null,
    startsAt: d.startsAt,
    endsAt: d.endsAt,
    description: d.description,
    objectives: d.objectives,
    outcomes: d.outcomes,
    attendanceCount: d.attendanceCount ?? null,
    youthCount: d.youthCount ?? null,
    reportText: d.reportText,
  };
}

export async function creerEvenement(db: Db, acteur: Acteur, entree: Record<string, unknown>) {
  const d = schemaEvenement().parse(entree);
  const communaute = await chargerCommunauteAutorisee(db, acteur, d.communityId);
  exiger(peutCreerEvenement(acteur, communaute.id));
  if (communaute.archivedAt) throw new ErreurMetier("Cette communauté est archivée.", { communityId: "Communauté archivée." });

  // Un événement réalisé saisi par l'Institut lui-même n'a pas à être validé une seconde fois.
  const autoValide = estAdmin(acteur) && d.status === "realise";
  const [ev] = await db
    .insert(events)
    .values({
      ...colonnes(d),
      communityId: communaute.id,
      createdBy: acteur.id,
      validatedAt: autoValide ? new Date() : null,
      validatedBy: autoValide ? acteur.id : null,
    })
    .returning({ id: events.id });
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.evenementCree,
    typeRessource: "evenement",
    idRessource: ev!.id,
    metadonnees: { communaute: communaute.id, statut: d.status },
  });
  return { id: ev!.id };
}

export async function modifierEvenement(db: Db, acteur: Acteur, id: string, entree: Record<string, unknown>) {
  const actuel = await chargerBrut(db, acteur, id);
  exiger(peutModifierEvenement(acteur, actuel));
  if ("communityId" in entree && entree.communityId !== actuel.communityId) {
    throw new ErreurMetier("Un événement ne change pas de communauté organisatrice.");
  }
  const [c] = await db.select({ archivee: communities.archivedAt }).from(communities).where(eq(communities.id, actuel.communityId));
  if (c?.archivee) throw new ErreurMetier("La communauté est archivée : ses événements ne sont plus modifiables.");

  const reste = { ...entree };
  delete reste.communityId;
  const d = schemaModificationEvenement().parse(reste);
  const valeurs = colonnes(d);
  const changes = (Object.keys(valeurs) as (keyof typeof valeurs)[]).filter((k) => {
    const avant = actuel[k];
    const apres = valeurs[k];
    return avant instanceof Date && apres instanceof Date ? avant.getTime() !== apres.getTime() : avant !== apres;
  });
  if (changes.length === 0) return;

  // Un événement qui n'est plus « réalisé » perd sa validation : elle portait sur un bilan.
  const perdValidation = actuel.validatedAt && d.status !== "realise";
  await db
    .update(events)
    .set({ ...valeurs, ...(perdValidation ? { validatedAt: null, validatedBy: null } : {}) })
    .where(eq(events.id, id));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.evenementModifie,
    typeRessource: "evenement",
    idRessource: id,
    metadonnees: { champs: changes, validationRetiree: Boolean(perdValidation) },
  });
}

export async function validerEvenement(db: Db, acteur: Acteur, id: string) {
  exiger(peutValiderEvenement(acteur));
  const ev = await chargerBrut(db, acteur, id);
  if (ev.status !== "realise") throw new ErreurMetier("Seul un événement réalisé peut être validé.");
  if (ev.attendanceCount === null) throw new ErreurMetier("Le nombre de participants doit être renseigné avant validation.");
  const [ok] = await db
    .update(events)
    .set({ validatedAt: new Date(), validatedBy: acteur.id })
    .where(and(eq(events.id, id), isNull(events.validatedAt)))
    .returning({ id: events.id });
  if (!ok) throw new ErreurMetier("Cet événement est déjà validé.");
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.evenementValide, typeRessource: "evenement", idRessource: id });
}

/** Retire la validation pour permettre au responsable de corriger son bilan. */
export async function rouvrirEvenement(db: Db, acteur: Acteur, id: string) {
  exiger(peutValiderEvenement(acteur));
  await chargerBrut(db, acteur, id);
  const [ok] = await db
    .update(events)
    .set({ validatedAt: null, validatedBy: null })
    .where(and(eq(events.id, id), isNotNull(events.validatedAt)))
    .returning({ id: events.id });
  if (!ok) throw new ErreurMetier("Cet événement n'est pas validé.");
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.evenementRouvert, typeRessource: "evenement", idRessource: id });
}

/** Seuls les brouillons se suppriment : un événement planifié ou réalisé fait partie de l'historique. */
export async function supprimerEvenement(db: Db, stockage: Stockage, acteur: Acteur, id: string) {
  const ev = await chargerBrut(db, acteur, id);
  exiger(peutModifierEvenement(acteur, ev));
  if (ev.status !== "brouillon") throw new ErreurMetier("Seul un brouillon peut être supprimé. Passer l'événement en « annulé » sinon.");
  const cles = await db.select({ cle: eventAttachments.storageKey }).from(eventAttachments).where(eq(eventAttachments.eventId, id));
  const clesMedias = await clesMediasEvenement(db, id);
  await db.delete(events).where(eq(events.id, id));
  await Promise.all([...cles.map((c) => c.cle), ...clesMedias].map((c) => stockage.supprimer(c).catch(() => undefined)));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.evenementSupprime,
    typeRessource: "evenement",
    idRessource: id,
    metadonnees: { communaute: ev.communityId, pieces: cles.length },
  });
  return { communauteId: ev.communityId };
}

// Pièces jointes

export async function deposerPieceJointe(
  db: Db,
  stockage: Stockage,
  acteur: Acteur,
  evenementId: string,
  fichier: { nom: string; octets: Uint8Array },
) {
  const ev = await chargerBrut(db, acteur, evenementId);
  exiger(peutModifierEvenement(acteur, ev));
  if (fichier.octets.length === 0) throw new ErreurMetier("Le fichier est vide.");
  if (fichier.octets.length > TAILLE_MAX_FICHIER) throw new ErreurMetier("Fichier trop lourd : 4 Mo au maximum.");
  const type = detecterType(fichier.octets, fichier.nom);
  if (!type) {
    throw new ErreurMetier("Format refusé. Formats acceptés : PDF, PNG, JPEG, WebP, Word, Excel, PowerPoint. L'extension doit correspondre au contenu.");
  }
  const [{ n }] = (await db.select({ n: count() }).from(eventAttachments).where(eq(eventAttachments.eventId, evenementId))) as [{ n: number }];
  if (n >= PIECES_MAX_PAR_EVENEMENT) throw new ErreurMetier(`${PIECES_MAX_PAR_EVENEMENT} pièces jointes au maximum par événement.`);

  const id = randomUUID();
  const cle = `evenements/${evenementId}/${id}`;
  await stockage.deposer(cle, fichier.octets, type.mime);
  try {
    await db.insert(eventAttachments).values({
      id,
      eventId: evenementId,
      storageKey: cle,
      filename: nettoyerNomFichier(fichier.nom, type.extension),
      mimeType: type.mime,
      sizeBytes: fichier.octets.length,
      uploadedBy: acteur.id,
    });
  } catch (e) {
    await stockage.supprimer(cle).catch(() => undefined);
    throw e;
  }
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.pieceDeposee,
    typeRessource: "evenement",
    idRessource: evenementId,
    metadonnees: { piece: id, type: type.mime, taille: fichier.octets.length },
  });
  return { id };
}

async function chargerPiece(db: Db, acteur: Acteur, pieceId: string) {
  const [p] = await db
    .select({ piece: eventAttachments, communityId: events.communityId, validatedAt: events.validatedAt })
    .from(eventAttachments)
    .innerJoin(events, eq(events.id, eventAttachments.eventId))
    .where(and(eq(eventAttachments.id, pieceId), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!p) throw introuvable();
  return p;
}

export async function lirePieceJointe(db: Db, stockage: Stockage, acteur: Acteur, pieceId: string) {
  const { piece } = await chargerPiece(db, acteur, pieceId);
  const octets = await stockage.lire(piece.storageKey);
  return { nom: piece.filename, mime: piece.mimeType, octets };
}

export async function supprimerPieceJointe(db: Db, stockage: Stockage, acteur: Acteur, pieceId: string) {
  const p = await chargerPiece(db, acteur, pieceId);
  exiger(peutModifierEvenement(acteur, p));
  await db.delete(eventAttachments).where(eq(eventAttachments.id, pieceId));
  await stockage.supprimer(p.piece.storageKey).catch(() => undefined);
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.pieceSupprimee,
    typeRessource: "evenement",
    idRessource: p.piece.eventId,
    metadonnees: { piece: pieceId },
  });
  return { evenementId: p.piece.eventId };
}
