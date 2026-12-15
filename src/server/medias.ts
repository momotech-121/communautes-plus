import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { communities, eventMedia, events } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, exiger, introuvable, peutGererMediasEvenement, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { traiterImage } from "./images";
import type { Stockage } from "./stockage/types";

// Affiches et photos d'événements. Écriture : Institut ou responsable de la communauté.
// Lecture : publique si l'événement est publié (non brouillon, communauté non archivée),
// sinon réservée à la portée de l'événement, comme ses pièces jointes.

export const PHOTOS_MAX_PAR_EVENEMENT = 30;

export const schemaMedia = z
  .object({
    type: z.enum(["affiche", "photo"], { error: "Type d'image inconnu." }),
    legende: z.string().trim().max(140, "Légende trop longue : 140 caractères au plus.").default(""),
    consentement: z.boolean(),
  })
  .refine((d) => d.type === "affiche" || d.consentement, {
    message: "Confirmez l'accord des personnes reconnaissables sur la photo.",
    path: ["consentement"],
  });

async function evenementGerable(db: Db, acteur: Acteur, evenementId: string) {
  const [ev] = await db
    .select({ id: events.id, communityId: events.communityId, archivee: communities.archivedAt })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.id, evenementId), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!ev) throw introuvable();
  exiger(peutGererMediasEvenement(acteur, ev) && !ev.archivee);
  return ev;
}

export async function deposerMedia(
  db: Db,
  stockage: Stockage,
  acteur: Acteur,
  evenementId: string,
  entree: { octets: Uint8Array; type: unknown; legende?: unknown; consentement?: unknown },
) {
  await evenementGerable(db, acteur, evenementId);
  const d = schemaMedia.parse({ type: entree.type, legende: entree.legende ?? "", consentement: entree.consentement === true });
  if (entree.octets.length === 0) throw new ErreurMetier("L'image est vide.");
  if (entree.octets.length > TAILLE_MAX_FICHIER) throw new ErreurMetier("Image trop lourde : 4 Mo au maximum.");

  if (d.type === "photo") {
    const [{ n }] = (await db
      .select({ n: count() })
      .from(eventMedia)
      .where(and(eq(eventMedia.eventId, evenementId), eq(eventMedia.kind, "photo")))) as [{ n: number }];
    if (n >= PHOTOS_MAX_PAR_EVENEMENT) throw new ErreurMetier(`${PHOTOS_MAX_PAR_EVENEMENT} photos au maximum par événement.`);
  }

  const image = await traiterImage(entree.octets);
  const id = randomUUID();
  const cle = `evenements/${evenementId}/${id}`;
  const cleVignette = `evenements/${evenementId}/${randomUUID()}`;
  await stockage.deposer(cle, image.grande, "image/webp");
  await stockage.deposer(cleVignette, image.vignette, "image/webp");

  // Une nouvelle affiche remplace la précédente.
  let anciennes: { storageKey: string; thumbKey: string }[] = [];
  try {
    await db.transaction(async (tx) => {
      if (d.type === "affiche") {
        anciennes = await tx
          .delete(eventMedia)
          .where(and(eq(eventMedia.eventId, evenementId), eq(eventMedia.kind, "affiche")))
          .returning({ storageKey: eventMedia.storageKey, thumbKey: eventMedia.thumbKey });
      }
      await tx.insert(eventMedia).values({
        id,
        eventId: evenementId,
        kind: d.type,
        storageKey: cle,
        thumbKey: cleVignette,
        width: image.largeur,
        height: image.hauteur,
        sizeBytes: image.grande.length,
        caption: d.legende,
        uploadedBy: acteur.id,
      });
    });
  } catch (e) {
    await Promise.all([stockage.supprimer(cle), stockage.supprimer(cleVignette)].map((p) => p.catch(() => undefined)));
    throw e;
  }
  await Promise.all(anciennes.flatMap((a) => [a.storageKey, a.thumbKey]).map((k) => stockage.supprimer(k).catch(() => undefined)));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.mediaDepose,
    typeRessource: "evenement",
    idRessource: evenementId,
    metadonnees: { media: id, type: d.type, remplace: anciennes.length > 0, accordPersonnes: d.type === "photo" ? true : undefined },
  });
  return { id };
}

export async function supprimerMedia(db: Db, stockage: Stockage, acteur: Acteur, mediaId: string) {
  const [m] = await db.select().from(eventMedia).where(eq(eventMedia.id, mediaId)).limit(1);
  if (!m) throw introuvable();
  await evenementGerable(db, acteur, m.eventId);
  await db.delete(eventMedia).where(eq(eventMedia.id, mediaId));
  await Promise.all([m.storageKey, m.thumbKey].map((k) => stockage.supprimer(k).catch(() => undefined)));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.mediaSupprime,
    typeRessource: "evenement",
    idRessource: m.eventId,
    metadonnees: { media: mediaId, type: m.kind },
  });
  return m.eventId;
}

/** Clés de stockage des médias d'un événement, pour nettoyer à sa suppression. */
export async function clesMediasEvenement(db: Db, evenementId: string) {
  const lignes = await db.select({ a: eventMedia.storageKey, b: eventMedia.thumbKey }).from(eventMedia).where(eq(eventMedia.eventId, evenementId));
  return lignes.flatMap((l) => [l.a, l.b]);
}

const colonnesMedia = {
  id: eventMedia.id,
  type: eventMedia.kind,
  largeur: eventMedia.width,
  hauteur: eventMedia.height,
  legende: eventMedia.caption,
};

/** Médias d'un événement pour l'espace de travail (portée vérifiée en SQL). */
export async function mediasEvenement(db: Db, acteur: Acteur, evenementId: string) {
  const [ev] = await db
    .select({ communityId: events.communityId, archivee: communities.archivedAt })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.id, evenementId), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!ev) throw introuvable();
  const liste = await db.select(colonnesMedia).from(eventMedia).where(eq(eventMedia.eventId, evenementId)).orderBy(asc(eventMedia.createdAt));
  return {
    affiche: liste.find((m) => m.type === "affiche") ?? null,
    photos: liste.filter((m) => m.type === "photo"),
    gerer: peutGererMediasEvenement(acteur, ev) && !ev.archivee,
  };
}

// Lecture d'un fichier image

const visiblePublic = and(isNotNull(events.publishedAt), ne(events.status, "brouillon"), isNull(communities.archivedAt));

/**
 * Renvoie l'image et indique si elle est publique. Sans session (acteur nul), seule une
 * image d'un événement publié est servie ; sinon la portée de l'événement s'applique.
 */
export async function lireMedia(db: Db, stockage: Stockage, acteur: Acteur | null, mediaId: string, vignette: boolean) {
  const [m] = await db
    .select({
      cle: eventMedia.storageKey,
      cleVignette: eventMedia.thumbKey,
      communityId: events.communityId,
      publique: sql<boolean>`coalesce(${visiblePublic}, false)`,
    })
    .from(eventMedia)
    .innerJoin(events, eq(events.id, eventMedia.eventId))
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(eq(eventMedia.id, mediaId))
    .limit(1);
  if (!m) throw introuvable();
  if (!m.publique) {
    if (!acteur) throw introuvable();
    const [autorise] = await db
      .select({ id: events.id })
      .from(eventMedia)
      .innerJoin(events, eq(events.id, eventMedia.eventId))
      .where(and(eq(eventMedia.id, mediaId), conditionPortee(acteur, events.communityId)))
      .limit(1);
    if (!autorise) throw introuvable();
  }
  return { octets: await stockage.lire(vignette ? m.cleVignette : m.cle), publique: Boolean(m.publique) };
}

// Lectures publiques

export async function mediasPublicsEvenement(db: Db, evenementId: string) {
  return db
    .select(colonnesMedia)
    .from(eventMedia)
    .innerJoin(events, eq(events.id, eventMedia.eventId))
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(eventMedia.eventId, evenementId), visiblePublic))
    .orderBy(asc(eventMedia.createdAt));
}

export type AlbumPublic = {
  evenementId: string;
  titre: string;
  debut: Date;
  communaute: string;
  photos: { id: string; largeur: number; hauteur: number; legende: string }[];
  total: number;
};

/** Albums photo des événements publiés, du plus récent au plus ancien. */
export async function albumsPublics(db: Db, options: { communauteSlug?: string; limite?: number; photosParAlbum?: number } = {}) {
  const limite = options.limite ?? 12;
  const parAlbum = options.photosParAlbum ?? 8;
  const conditions = [visiblePublic, sql`exists (select 1 from event_media m where m.event_id = ${events.id} and m.kind = 'photo')`];
  if (options.communauteSlug) conditions.push(and(eq(communities.slug, options.communauteSlug), isNotNull(communities.publishedAt))!);
  const albums = await db
    .select({
      evenementId: events.id,
      titre: events.title,
      debut: events.startsAt,
      communaute: communities.name,
      total: sql<number>`(select count(*)::int from event_media m where m.event_id = ${events.id} and m.kind = 'photo')`,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(...conditions))
    .orderBy(desc(events.startsAt))
    .limit(limite);
  const resultat: AlbumPublic[] = [];
  for (const a of albums) {
    const photos = await db
      .select({ id: eventMedia.id, largeur: eventMedia.width, hauteur: eventMedia.height, legende: eventMedia.caption })
      .from(eventMedia)
      .where(and(eq(eventMedia.eventId, a.evenementId), eq(eventMedia.kind, "photo")))
      .orderBy(asc(eventMedia.createdAt))
      .limit(parAlbum);
    resultat.push({ ...a, photos });
  }
  return resultat;
}
