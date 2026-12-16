import { and, eq, isNotNull } from "drizzle-orm";
import sharp from "sharp";
import { communities } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, exiger, introuvable, peutPublierCommunaute, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { traiterLogo } from "./images";
import type { Stockage } from "./stockage/types";

// Logo d'une communauté. Écriture : l'Institut ou un responsable de la communauté,
// tant qu'elle n'est pas archivée. Lecture : publique si la fiche est publiée,
// sinon réservée à la portée de la personne, comme le reste de la fiche.
// L'image reçue n'est jamais servie telle quelle : elle est toujours réencodée en WebP.

async function dimensionsDe(octets: Uint8Array) {
  const m = await sharp(Buffer.from(octets)).metadata();
  return { largeur: m.width ?? null, hauteur: m.height ?? null };
}

/** Colonnes à sélectionner pour afficher un logo (voir urlLogo). */
export const colonnesLogo = {
  logoMaj: communities.logoUpdatedAt,
  logoLargeur: communities.logoLargeur,
  logoHauteur: communities.logoHauteur,
};

async function communauteGerable(db: Db, acteur: Acteur, communauteId: string) {
  const [c] = await db
    .select({ id: communities.id, archivee: communities.archivedAt, cle: communities.logoKey })
    .from(communities)
    .where(and(eq(communities.id, communauteId), conditionPortee(acteur, communities.id)))
    .limit(1);
  if (!c) throw introuvable();
  exiger(peutPublierCommunaute(acteur, c.id) && !c.archivee);
  return c;
}

export async function deposerLogo(db: Db, stockage: Stockage, acteur: Acteur, communauteId: string, octets: Uint8Array) {
  const c = await communauteGerable(db, acteur, communauteId);
  if (octets.length === 0) throw new ErreurMetier("Choisissez une image.");
  if (octets.length > TAILLE_MAX_FICHIER) throw new ErreurMetier("Image trop lourde : 4 Mo au maximum.");
  const logo = await traiterLogo(octets);
  const { largeur, hauteur } = await dimensionsDe(logo);
  // Nouvelle clé à chaque dépôt : l'ancien fichier n'est supprimé qu'une fois le nouveau enregistré.
  const cle = `communautes/${communauteId}/${crypto.randomUUID()}`;
  await stockage.deposer(cle, logo, "image/webp");
  try {
    await db
      .update(communities)
      .set({ logoKey: cle, logoUpdatedAt: new Date(), logoLargeur: largeur, logoHauteur: hauteur })
      .where(eq(communities.id, communauteId));
  } catch (e) {
    await stockage.supprimer(cle).catch(() => undefined);
    throw e;
  }
  if (c.cle) await stockage.supprimer(c.cle).catch(() => undefined);
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.communauteLogoModifie,
    typeRessource: "communaute",
    idRessource: communauteId,
    metadonnees: { remplace: Boolean(c.cle) },
  });
}

export async function retirerLogo(db: Db, stockage: Stockage, acteur: Acteur, communauteId: string) {
  const c = await communauteGerable(db, acteur, communauteId);
  if (!c.cle) return;
  await db
    .update(communities)
    .set({ logoKey: null, logoUpdatedAt: null, logoLargeur: null, logoHauteur: null })
    .where(eq(communities.id, communauteId));
  await stockage.supprimer(c.cle).catch(() => undefined);
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.communauteLogoRetire, typeRessource: "communaute", idRessource: communauteId });
}

/**
 * Repasse les logos enregistrés dans le traitement actuel (marges vides rognées, proportions
 * gardées). Sert une fois pour les logos de l'ancien format, carrés et rembourrés ; un logo
 * déjà au bon format garde ses dimensions et n'est pas réécrit, si bien qu'on peut relancer
 * l'opération sans risque. Un logo illisible est laissé tel quel.
 */
export async function recadrerLogos(db: Db, stockage: Stockage) {
  const lignes = await db
    .select({ id: communities.id, cle: communities.logoKey, largeur: communities.logoLargeur, hauteur: communities.logoHauteur })
    .from(communities)
    .where(isNotNull(communities.logoKey));
  let recadres = 0;
  let echecs = 0;
  for (const { id, cle, largeur, hauteur } of lignes) {
    try {
      const avant = await stockage.lire(cle!);
      const apres = await traiterLogo(avant);
      const [da, dp] = await Promise.all([dimensionsDe(avant), dimensionsDe(apres)]);
      if (da.largeur === dp.largeur && da.hauteur === dp.hauteur) {
        // Déjà au bon format : on complète seulement les dimensions si elles manquent.
        if (largeur !== da.largeur || hauteur !== da.hauteur) {
          await db.update(communities).set({ logoLargeur: da.largeur, logoHauteur: da.hauteur }).where(eq(communities.id, id));
        }
        continue;
      }
      const nouvelle = `communautes/${id}/${crypto.randomUUID()}`;
      await stockage.deposer(nouvelle, apres, "image/webp");
      await db
        .update(communities)
        .set({ logoKey: nouvelle, logoUpdatedAt: new Date(), logoLargeur: dp.largeur, logoHauteur: dp.hauteur })
        .where(eq(communities.id, id));
      await stockage.supprimer(cle!).catch(() => undefined);
      await journaliser(db, {
        acteurId: null,
        action: ACTIONS_AUDIT.communauteLogoModifie,
        typeRessource: "communaute",
        idRessource: id,
        metadonnees: { recadrage: true },
      });
      recadres++;
    } catch {
      echecs++;
    }
  }
  return { total: lignes.length, recadres, echecs };
}

/**
 * Octets du logo, désigné par l'identifiant de la communauté (espace de travail) ou par
 * son adresse publique (portail, qui ne divulgue pas les identifiants internes).
 * « publique » indique si la réponse peut être mise en cache.
 */
export async function lireLogo(db: Db, stockage: Stockage, acteur: Acteur | null, idOuSlug: { id: string } | { slug: string }) {
  const [c] = await db
    .select({ id: communities.id, cle: communities.logoKey, publiee: communities.publishedAt, archivee: communities.archivedAt })
    .from(communities)
    .where(and("id" in idOuSlug ? eq(communities.id, idOuSlug.id) : eq(communities.slug, idOuSlug.slug), isNotNull(communities.logoKey)))
    .limit(1);
  if (!c?.cle) throw introuvable();
  const communauteId = c.id;
  const publique = Boolean(c.publiee) && !c.archivee;
  if (!publique) {
    if (!acteur) throw introuvable();
    const [autorise] = await db
      .select({ id: communities.id })
      .from(communities)
      .where(and(eq(communities.id, communauteId), conditionPortee(acteur, communities.id)))
      .limit(1);
    if (!autorise) throw introuvable();
  }
  return { octets: await stockage.lire(c.cle), publique };
}