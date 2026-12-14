"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import {
  creerEvenement,
  deposerPieceJointe,
  modifierEvenement,
  rouvrirEvenement,
  supprimerEvenement,
  supprimerPieceJointe,
  validerEvenement,
} from "@/server/evenements";
import { exigerActeurAction } from "@/server/session";
import { getStockage } from "@/server/stockage";

const CHAMPS_TEXTE = ["title", "type", "status", "startsAt", "endsAt", "description", "objectives", "outcomes", "reportText"] as const;
const CHAMPS_OPTIONNELS = ["location", "attendanceCount", "youthCount"] as const;

function lireFormulaire(fd: FormData) {
  const sortie: Record<string, unknown> = {};
  for (const c of CHAMPS_TEXTE) sortie[c] = texte(fd, c);
  for (const c of CHAMPS_OPTIONNELS) {
    const v = texte(fd, c).trim();
    sortie[c] = v === "" ? null : v;
  }
  if (fd.has("communityId")) sortie.communityId = texte(fd, "communityId");
  return sortie;
}

function rafraichir(evenementId?: string, communauteId?: string) {
  revalidatePath("/evenements");
  revalidatePath("/tableau-de-bord");
  if (evenementId) revalidatePath(`/evenements/${evenementId}`);
  if (communauteId) revalidatePath(`/communautes/${communauteId}`);
}

export async function actionCreerEvenement(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  let id = "";
  const entree = lireFormulaire(fd);
  const etat = await executer({ acteurId: acteur.id, ressource: "evenement" }, async () => {
    ({ id } = await creerEvenement(getDb(), acteur, entree));
    rafraichir(id, String(entree.communityId));
  });
  if (etat?.ok) redirect(`/evenements/${id}?ok=cree`);
  return etat;
}

export async function actionModifierEvenement(id: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  const etat = await executer({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, async () => {
    const eid = schemaUuid.parse(id);
    await modifierEvenement(getDb(), acteur, eid, lireFormulaire(fd));
    rafraichir(eid);
  });
  if (etat?.ok) redirect(`/evenements/${id}?ok=modifie`);
  return etat;
}

export async function actionValiderEvenement(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, async () => {
    const eid = schemaUuid.parse(id);
    await validerEvenement(getDb(), acteur, eid);
    rafraichir(eid);
    return { message: "Événement validé. Il compte désormais dans les bilans." };
  });
}

export async function actionRouvrirEvenement(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, async () => {
    const eid = schemaUuid.parse(id);
    await rouvrirEvenement(getDb(), acteur, eid);
    rafraichir(eid);
    return { message: "Validation retirée : le responsable peut de nouveau corriger." };
  });
}

export async function actionSupprimerEvenement(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  const etat = await executer({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, async () => {
    const eid = schemaUuid.parse(id);
    const { communauteId } = await supprimerEvenement(getDb(), getStockage(), acteur, eid);
    rafraichir(undefined, communauteId);
  });
  if (etat?.ok) redirect("/evenements?ok=supprime");
  return etat;
}

export async function actionDeposerPiece(evenementId: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: evenementId }, async () => {
    const eid = schemaUuid.parse(evenementId);
    const fichier = fd.get("fichier");
    if (!(fichier instanceof File) || fichier.size === 0) throw new ErreurMetier("Choisir un fichier.");
    const octets = new Uint8Array(await fichier.arrayBuffer());
    await deposerPieceJointe(getDb(), getStockage(), acteur, eid, { nom: fichier.name, octets });
    rafraichir(eid);
    return { message: "Pièce jointe ajoutée." };
  });
}

export async function actionSupprimerPiece(pieceId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement" }, async () => {
    const pid = schemaUuid.parse(pieceId);
    const { evenementId } = await supprimerPieceJointe(getDb(), getStockage(), acteur, pid);
    rafraichir(evenementId);
    return { message: "Pièce jointe supprimée." };
  });
}
