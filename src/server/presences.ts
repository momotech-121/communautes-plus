import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { communities, eventCheckins, events, settings } from "@/db/schema";
import type { Db } from "@/db/types";
import { conditionPortee, estAdmin, exiger, introuvable, peutModifierEvenement, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { normaliserNom, schemaPresence } from "@/lib/validation/presences";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { consommerTentative, type RegleLimitation } from "./limitation";

// Présences par QR code. Un seul code, affiché à l'Institut, mène à /presence?code=… :
// le jeton secret de l'adresse prouve que la personne a vu l'affiche (une adresse devinée
// ne suffit pas). Il ne change pas tant que l'Institut ne le régénère pas.
// Seuls les événements du jour sont proposés : ni passés, ni à venir.

const CLE_JETON = "presence.jeton";

// Plusieurs participants partagent souvent le même Wi-Fi, donc la même adresse IP :
// la limite est large, elle ne vise que les envois automatisés.
export const REGLE_PRESENCE_IP: RegleLimitation = { max: 120, fenetreMs: 10 * 60 * 1000 };

async function lireJeton(db: Db): Promise<string | null> {
  const [s] = await db.select({ v: settings.value }).from(settings).where(eq(settings.key, CLE_JETON)).limit(1);
  const v = s?.v as { jeton?: unknown } | undefined;
  return typeof v?.jeton === "string" ? v.jeton : null;
}

const nouveauJeton = () => randomBytes(18).toString("base64url");

/** Jeton du QR code, créé au premier affichage de l'affiche. Réservé à l'Institut. */
export async function jetonPresence(db: Db, acteur: Acteur) {
  exiger(estAdmin(acteur));
  const existant = await lireJeton(db);
  if (existant) return existant;
  const jeton = nouveauJeton();
  await db.insert(settings).values({ key: CLE_JETON, value: { jeton }, updatedBy: acteur.id }).onConflictDoNothing();
  return (await lireJeton(db))!;
}

/** Invalide toutes les affiches déjà imprimées, par exemple si une photo du code circule. */
export async function regenererJetonPresence(db: Db, acteur: Acteur) {
  exiger(estAdmin(acteur));
  const jeton = nouveauJeton();
  await db
    .insert(settings)
    .values({ key: CLE_JETON, value: { jeton }, updatedBy: acteur.id })
    .onConflictDoUpdate({ target: settings.key, set: { value: { jeton }, updatedBy: acteur.id, updatedAt: new Date() } });
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.presenceCodeRegenere, typeRessource: "reglage" });
  return jeton;
}

export async function jetonValide(db: Db, fourni: string | null | undefined) {
  const attendu = await lireJeton(db);
  if (!attendu || !fourni) return false;
  const a = Buffer.from(attendu);
  const b = Buffer.from(fourni);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Début du jour à Lomé (UTC toute l'année, sans heure d'été). */
function debutDuJour(maintenant: Date) {
  return new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()));
}

/** Événements ouverts aux présences aujourd'hui : en cours de journée, d'une communauté active. */
export async function evenementsDuJour(db: Db, maintenant = new Date()) {
  const debut = debutDuJour(maintenant);
  const fin = new Date(debut.getTime() + 24 * 60 * 60 * 1000);
  return db
    .select({
      id: events.id,
      titre: events.title,
      lieu: events.location,
      debut: events.startsAt,
      fin: events.endsAt,
      communaute: communities.name,
    })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(
      and(
        inArray(events.status, ["planifie", "realise"]),
        isNull(communities.archivedAt),
        // L'événement touche la journée : commencé avant ce soir, pas terminé avant ce matin.
        sql`${events.startsAt} < ${fin.toISOString()}`,
        sql`${events.endsAt} >= ${debut.toISOString()}`,
      ),
    )
    .orderBy(asc(events.startsAt), asc(events.title));
}

export type ResultatPresence = { statut: "enregistree" | "deja_enregistree"; evenement: string } | { statut: "limite" };

export async function enregistrerPresence(
  db: Db,
  jeton: string | null | undefined,
  entree: unknown,
  ip: string,
  maintenant = new Date(),
): Promise<ResultatPresence> {
  if (!(await jetonValide(db, jeton))) {
    throw new ErreurMetier("Ce lien de présence n'est plus valable. Scannez le QR code affiché à l'Institut.");
  }
  const d = schemaPresence.parse(entree);

  // Empreinte de l'adresse, pas l'adresse : le compteur ne garde aucune IP en clair.
  const empreinteIp = createHash("sha256").update(`presence:${ip}`).digest("hex").slice(0, 32);
  const limite = await consommerTentative(db, `presence:ip:${empreinteIp}`, REGLE_PRESENCE_IP, maintenant.getTime());
  if (!limite.autorise) return { statut: "limite" };

  const ouvert = (await evenementsDuJour(db, maintenant)).find((e) => e.id === d.evenementId);
  if (!ouvert) {
    throw new ErreurMetier("Cet événement n'est pas ouvert aux présences aujourd'hui.", { evenementId: "Événement non disponible aujourd'hui." });
  }

  const [ajout] = await db
    .insert(eventCheckins)
    .values({ eventId: d.evenementId, fullName: d.nom.replace(/\s+/g, " "), nameKey: normaliserNom(d.nom), isYouth: d.tranche === "jeune" })
    .onConflictDoNothing()
    .returning({ id: eventCheckins.id });
  return { statut: ajout ? "enregistree" : "deja_enregistree", evenement: ouvert.titre };
}

async function evenementAutorise(db: Db, acteur: Acteur, evenementId: string) {
  const [ev] = await db
    .select({ id: events.id, communityId: events.communityId, validatedAt: events.validatedAt, status: events.status, archivee: communities.archivedAt })
    .from(events)
    .innerJoin(communities, eq(communities.id, events.communityId))
    .where(and(eq(events.id, evenementId), conditionPortee(acteur, events.communityId)))
    .limit(1);
  if (!ev) throw introuvable();
  return ev;
}

/** Liste nominative : responsable de la communauté et Institut seulement (portée vérifiée en SQL). */
export async function listerPresences(db: Db, acteur: Acteur, evenementId: string) {
  const ev = await evenementAutorise(db, acteur, evenementId);
  const liste = await db
    .select({ id: eventCheckins.id, nom: eventCheckins.fullName, jeune: eventCheckins.isYouth, date: eventCheckins.createdAt })
    .from(eventCheckins)
    .where(eq(eventCheckins.eventId, evenementId))
    .orderBy(asc(eventCheckins.createdAt));
  const modifiable = peutModifierEvenement(acteur, ev) && !ev.archivee;
  return {
    liste,
    total: liste.length,
    jeunes: liste.filter((p) => p.jeune).length,
    droits: { retirer: modifiable, reporter: modifiable && ev.status !== "annule" && ev.status !== "brouillon" && liste.length > 0 },
  };
}

/** Retire une présence saisie par erreur ou abusive. */
export async function retirerPresence(db: Db, acteur: Acteur, presenceId: string) {
  const [p] = await db.select({ eventId: eventCheckins.eventId }).from(eventCheckins).where(eq(eventCheckins.id, presenceId)).limit(1);
  if (!p) throw introuvable();
  const ev = await evenementAutorise(db, acteur, p.eventId);
  exiger(peutModifierEvenement(acteur, ev) && !ev.archivee);
  await db.delete(eventCheckins).where(eq(eventCheckins.id, presenceId));
  // Le nom n'est pas journalisé : la trace dit seulement qu'une présence a été retirée.
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.presenceRetiree, typeRessource: "evenement", idRessource: p.eventId });
  return p.eventId;
}

/** Recopie les décomptes du QR code dans le bilan (participants et jeunes). */
export async function reporterPresencesDansBilan(db: Db, acteur: Acteur, evenementId: string) {
  const { droits, total, jeunes } = await listerPresences(db, acteur, evenementId);
  exiger(droits.reporter);
  await db.update(events).set({ attendanceCount: total, youthCount: jeunes }).where(eq(events.id, evenementId));
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.evenementModifie,
    typeRessource: "evenement",
    idRessource: evenementId,
    metadonnees: { origine: "presences_qr", participants: total, jeunes },
  });
  return { total, jeunes };
}
