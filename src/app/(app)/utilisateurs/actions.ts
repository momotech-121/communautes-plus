"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { STATUTS_UTILISATEUR, type StatutUtilisateur } from "@/lib/constantes";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { exigerActeurAction } from "@/server/session";
import {
  attribuerResponsable,
  changerStatutUtilisateur,
  creerUtilisateur,
  reinitialiserMotDePasse,
  retirerResponsable,
} from "@/server/utilisateurs";

// Actions serveur fines : l'authentification ici, les règles d'accès dans src/server/utilisateurs.ts.

export type IdentifiantsTemporaires = { id: string; email: string; motDePasseTemporaire: string };

export async function actionCreerUtilisateur(_: EtatAction<IdentifiantsTemporaires>, fd: FormData): Promise<EtatAction<IdentifiantsTemporaires>> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "utilisateur" }, async () => {
    const entree = {
      nom: texte(fd, "nom"),
      email: texte(fd, "email"),
      role: texte(fd, "role"),
      communauteIds: fd.getAll("communauteIds").filter((v): v is string => typeof v === "string" && v !== ""),
    };
    const r = await creerUtilisateur(getDb(), acteur, entree);
    revalidatePath("/utilisateurs");
    return {
      message: "Compte créé.",
      donnees: { id: r.id, email: entree.email.trim().toLowerCase(), motDePasseTemporaire: r.motDePasseTemporaire },
    };
  });
}

export async function actionChangerStatut(id: string, statut: StatutUtilisateur): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "utilisateur", idRessource: id }, async () => {
    const uid = schemaUuid.parse(id);
    if (!STATUTS_UTILISATEUR.includes(statut)) throw new Error("Statut inconnu");
    await changerStatutUtilisateur(getDb(), acteur, uid, statut);
    revalidatePath("/utilisateurs");
    revalidatePath(`/utilisateurs/${uid}`);
    return { message: statut === "actif" ? "Compte réactivé." : "Compte désactivé, ses sessions sont fermées." };
  });
}

export async function actionReinitialiserMotDePasse(id: string): Promise<EtatAction<{ motDePasseTemporaire: string }>> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "utilisateur", idRessource: id }, async () => {
    const uid = schemaUuid.parse(id);
    const r = await reinitialiserMotDePasse(getDb(), acteur, uid);
    revalidatePath(`/utilisateurs/${uid}`);
    return { message: "Nouveau mot de passe temporaire généré.", donnees: r };
  });
}

export async function actionAttribuer(userId: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  const communauteId = texte(fd, "communauteId");
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId || null }, async () => {
    const uid = schemaUuid.parse(userId);
    const cid = schemaUuid.parse(communauteId);
    await attribuerResponsable(getDb(), acteur, uid, cid);
    revalidatePath(`/utilisateurs/${uid}`);
    revalidatePath("/utilisateurs");
    return { message: "Communauté attribuée." };
  });
}

export async function actionRetirer(userId: string, communauteId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId }, async () => {
    const uid = schemaUuid.parse(userId);
    const cid = schemaUuid.parse(communauteId);
    await retirerResponsable(getDb(), acteur, uid, cid);
    revalidatePath(`/utilisateurs/${uid}`);
    revalidatePath("/utilisateurs");
    return { message: "Rattachement retiré." };
  });
}
