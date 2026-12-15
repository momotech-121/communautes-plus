import { and, asc, count, desc, eq } from "drizzle-orm";
import { accessRequests, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { exiger, introuvable, peutTraiterDemandesAcces, type Acteur } from "@/lib/authz";
import type { StatutDemandeAcces } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaAcceptationDemande, schemaDemandeAcces } from "@/lib/validation/demandes";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { consommerTentative, type RegleLimitation } from "./limitation";
import { insererCompte, journaliserCreationCompte } from "./utilisateurs";

// Demandes d'accès. Le dépôt est public, donc traité comme une entrée hostile : bornes,
// limitation, et une réponse identique quoi qu'il arrive pour ne rien révéler des comptes
// existants. Le traitement est réservé à l'administrateur et passe par le même code que la
// création manuelle d'un compte.

export const REGLES_DEMANDE = {
  parIp: { max: 5, fenetreMs: 60 * 60 * 1000 },
  parEmail: { max: 3, fenetreMs: 24 * 60 * 60 * 1000 },
} as const satisfies Record<string, RegleLimitation>;

export type ResultatDepot = { statut: "recue" } | { statut: "limite"; reessayerDansMin: number };

export async function deposerDemande(db: Db, entree: unknown, ip: string, maintenant = Date.now()): Promise<ResultatDepot> {
  const d = schemaDemandeAcces.parse(entree);

  const [parIp, parEmail] = await Promise.all([
    consommerTentative(db, `demande:ip:${ip}`, REGLES_DEMANDE.parIp, maintenant),
    consommerTentative(db, `demande:email:${d.email}`, REGLES_DEMANDE.parEmail, maintenant),
  ]);
  if (!parIp.autorise || !parEmail.autorise) {
    await journaliser(db, {
      acteurId: null,
      action: ACTIONS_AUDIT.demandeAccesRecue,
      typeRessource: "demande_acces",
      resultat: "refuse",
      metadonnees: { motif: "trop_de_demandes" },
    });
    const attente = Math.max(parIp.reessayerDansMs, parEmail.reessayerDansMs);
    return { statut: "limite", reessayerDansMin: Math.max(1, Math.ceil(attente / 60000)) };
  }

  // Adresse déjà titulaire d'un compte : rien n'est créé, mais la réponse reste la même.
  const [compte] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).limit(1);
  if (compte) {
    await journaliser(db, {
      acteurId: null,
      action: ACTIONS_AUDIT.demandeAccesRecue,
      typeRessource: "demande_acces",
      resultat: "refuse",
      metadonnees: { motif: "compte_existant" },
    });
    return { statut: "recue" };
  }

  const [creee] = await db
    .insert(accessRequests)
    .values({ name: d.nom, email: d.email, communityName: d.communaute, roleInCommunity: d.role, message: d.message })
    .onConflictDoNothing()
    .returning({ id: accessRequests.id });

  await journaliser(db, {
    acteurId: null,
    action: ACTIONS_AUDIT.demandeAccesRecue,
    typeRessource: "demande_acces",
    idRessource: creee?.id ?? null,
    resultat: creee ? "succes" : "refuse",
    metadonnees: creee ? {} : { motif: "deja_en_attente" },
  });
  return { statut: "recue" };
}

export type FiltreDemandes = StatutDemandeAcces | "toutes";

export async function listerDemandes(db: Db, acteur: Acteur, filtre: FiltreDemandes = "en_attente") {
  exiger(peutTraiterDemandesAcces(acteur));
  return db
    .select({
      id: accessRequests.id,
      nom: accessRequests.name,
      email: accessRequests.email,
      communaute: accessRequests.communityName,
      role: accessRequests.roleInCommunity,
      message: accessRequests.message,
      statut: accessRequests.status,
      creeeLe: accessRequests.createdAt,
      traiteeLe: accessRequests.decidedAt,
      traiteePar: users.name,
      utilisateurId: accessRequests.userId,
    })
    .from(accessRequests)
    .leftJoin(users, eq(users.id, accessRequests.decidedBy))
    .where(filtre === "toutes" ? undefined : eq(accessRequests.status, filtre))
    .orderBy(filtre === "en_attente" ? asc(accessRequests.createdAt) : desc(accessRequests.createdAt))
    .limit(200);
}

export async function compterDemandesEnAttente(db: Db, acteur: Acteur) {
  if (!peutTraiterDemandesAcces(acteur)) return 0;
  const [{ n }] = (await db.select({ n: count() }).from(accessRequests).where(eq(accessRequests.status, "en_attente"))) as [
    { n: number },
  ];
  return n;
}

export async function accepterDemande(db: Db, acteur: Acteur, id: string, entree: unknown) {
  exiger(peutTraiterDemandesAcces(acteur));
  const choix = schemaAcceptationDemande.parse(entree);

  const resultat = await db.transaction(async (txBrut) => {
    const tx = txBrut as unknown as Db;
    // Le passage « en attente » → « acceptée » sert de verrou : deux administrateurs qui
    // acceptent en même temps ne créent jamais deux comptes.
    const [demande] = await tx
      .update(accessRequests)
      .set({ status: "acceptee", decidedAt: new Date(), decidedBy: acteur.id })
      .where(and(eq(accessRequests.id, id), eq(accessRequests.status, "en_attente")))
      .returning({ email: accessRequests.email });
    if (!demande) throw await demandeIndisponible(tx, id);

    const compte = { nom: choix.nom, email: demande.email, role: "responsable" as const, communauteIds: choix.communauteIds };
    const cree = await insererCompte(tx, compte);
    await tx.update(accessRequests).set({ userId: cree.id }).where(eq(accessRequests.id, id));
    return { ...cree, compte };
  });

  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.demandeAccesAcceptee,
    typeRessource: "demande_acces",
    idRessource: id,
    metadonnees: { utilisateurId: resultat.id, communautes: new Set(choix.communauteIds).size },
  });
  await journaliserCreationCompte(db, acteur.id, resultat.id, resultat.compte, "demande_acces");
  return { id: resultat.id, email: resultat.compte.email, motDePasseTemporaire: resultat.motDePasseTemporaire };
}

export async function refuserDemande(db: Db, acteur: Acteur, id: string) {
  exiger(peutTraiterDemandesAcces(acteur));
  // Le message libre n'a plus d'utilité une fois la demande refusée : il est effacé.
  // Nom, adresse et communauté restent, pour qu'un refus puisse être justifié plus tard.
  const [maj] = await db
    .update(accessRequests)
    .set({ status: "refusee", decidedAt: new Date(), decidedBy: acteur.id, message: null, roleInCommunity: null })
    .where(and(eq(accessRequests.id, id), eq(accessRequests.status, "en_attente")))
    .returning({ id: accessRequests.id });
  if (!maj) throw await demandeIndisponible(db, id);
  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.demandeAccesRefusee,
    typeRessource: "demande_acces",
    idRessource: id,
  });
}

async function demandeIndisponible(db: Db, id: string) {
  const [existe] = await db.select({ statut: accessRequests.status }).from(accessRequests).where(eq(accessRequests.id, id)).limit(1);
  return existe ? new ErreurMetier("Cette demande a déjà été traitée.") : introuvable();
}
