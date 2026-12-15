"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { RESEAUX } from "@/lib/validation/communautes";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import {
  archiverCommunaute,
  creerCommunaute,
  modifierCommunaute,
  restaurerCommunaute,
} from "@/server/communautes";
import { exigerActeurAction } from "@/server/session";
import { attribuerResponsable, retirerResponsable } from "@/server/utilisateurs";
import { remettreEnVitrine } from "@/server/vitrine";

/**
 * Ne reprend que les champs réellement présents dans le formulaire : le formulaire d'un
 * responsable n'envoie pas le nom ni le statut, et le service refuse tout champ hors de ses droits.
 */
function lireFormulaire(fd: FormData): Record<string, unknown> {
  const sortie: Record<string, unknown> = {};
  const optionnel = (v: string) => (v.trim() === "" ? null : v);
  for (const cle of ["name", "slug", "description", "status"] as const) {
    if (fd.has(cle)) sortie[cle] = texte(fd, cle);
  }
  for (const cle of ["foundedOn", "location", "contactEmail", "contactPhone", "estimatedMembers"] as const) {
    if (fd.has(cle)) sortie[cle] = optionnel(texte(fd, cle));
  }
  if (fd.has("domains__present")) {
    sortie.domains = fd.getAll("domains").filter((v): v is string => typeof v === "string");
  }
  if (fd.has("reseaux__present")) {
    const liens: Record<string, string> = {};
    for (const r of RESEAUX) {
      const v = texte(fd, `reseau_${r}`).trim();
      if (v) liens[r] = v;
    }
    sortie.socialLinks = liens;
  }
  return sortie;
}

export async function actionCreerCommunaute(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  let id = "";
  const etat = await executer({ acteurId: acteur.id, ressource: "communaute" }, async () => {
    const entree = lireFormulaire(fd);
    ({ id } = await creerCommunaute(getDb(), acteur, entree));
    revalidatePath("/communautes");
  });
  if (etat?.ok) redirect(`/communautes/${id}?ok=creee`);
  return etat;
}

export async function actionModifierCommunaute(id: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  const etat = await executer({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, async () => {
    const cid = schemaUuid.parse(id);
    await modifierCommunaute(getDb(), acteur, cid, lireFormulaire(fd));
    revalidatePath("/communautes");
    revalidatePath(`/communautes/${cid}`);
  });
  if (etat?.ok) redirect(`/communautes/${id}?ok=modifiee`);
  return etat;
}

export async function actionArchiverCommunaute(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, async () => {
    const cid = schemaUuid.parse(id);
    await archiverCommunaute(getDb(), acteur, cid);
    revalidatePath("/communautes");
    revalidatePath(`/communautes/${cid}`);
    return { message: "Communauté archivée. Son historique est conservé." };
  });
}

export async function actionRestaurerCommunaute(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, async () => {
    const cid = schemaUuid.parse(id);
    await restaurerCommunaute(getDb(), acteur, cid);
    revalidatePath("/communautes");
    revalidatePath(`/communautes/${cid}`);
    return { message: "Communauté restaurée." };
  });
}

export async function actionAjouterResponsable(communauteId: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId }, async () => {
    const cid = schemaUuid.parse(communauteId);
    const uid = schemaUuid.parse(texte(fd, "userId"));
    await attribuerResponsable(getDb(), acteur, uid, cid);
    revalidatePath(`/communautes/${cid}`);
    revalidatePath("/communautes");
    revalidatePath(`/utilisateurs/${uid}`);
    return { message: "Responsable attribué. L'accès est immédiat." };
  });
}

export async function actionRetirerResponsable(communauteId: string, userId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId }, async () => {
    const cid = schemaUuid.parse(communauteId);
    const uid = schemaUuid.parse(userId);
    await retirerResponsable(getDb(), acteur, uid, cid);
    revalidatePath(`/communautes/${cid}`);
    revalidatePath("/communautes");
    revalidatePath(`/utilisateurs/${uid}`);
    return { message: "Responsable retiré." };
  });
}

/** Démonstration : publie les données « -demo » et complète l'agenda à venir (administrateur). */
export async function actionVitrine(): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "demonstration" }, async () => {
    const b = await remettreEnVitrine(getDb(), acteur);
    for (const chemin of ["/communautes", "/evenements", "/tableau-de-bord", "/public", "/public/agenda", "/public/communautes"]) revalidatePath(chemin);
    const total = b.communautesPubliees + b.communautesPlacees + b.evenementsPublies + b.evenementsCrees;
    return {
      message:
        total === 0
          ? "La vitrine était déjà à jour : rien à ajouter."
          : `Vitrine mise à jour : ${b.evenementsCrees} rendez-vous à venir créés, ${b.evenementsPublies} événements publiés, ${b.communautesPubliees} communautés publiées.`,
    };
  });
}