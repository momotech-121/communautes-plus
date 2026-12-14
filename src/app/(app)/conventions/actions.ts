"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import {
  archiverConvention,
  changerStatutConvention,
  creerConvention,
  deposerFichierConvention,
  modifierConvention,
  modifierSeuils,
} from "@/server/conventions";
import { exigerActeurAction } from "@/server/session";
import { getStockage } from "@/server/stockage";

function lireFormulaire(fd: FormData) {
  const optionnel = (c: string) => (texte(fd, c).trim() === "" ? null : texte(fd, c));
  const sortie: Record<string, unknown> = {
    reference: texte(fd, "reference"),
    purpose: texte(fd, "purpose"),
    signedAt: optionnel("signedAt"),
    startsAt: texte(fd, "startsAt"),
    expiresAt: texte(fd, "expiresAt"),
    internalNotes: texte(fd, "internalNotes"),
    followUpUserId: optionnel("followUpUserId"),
  };
  if (fd.has("communityId")) sortie.communityId = texte(fd, "communityId");
  if (fd.has("status")) sortie.status = texte(fd, "status");
  return sortie;
}

function rafraichir(id?: string) {
  revalidatePath("/conventions");
  revalidatePath("/tableau-de-bord");
  if (id) revalidatePath(`/conventions/${id}`);
}

export async function actionCreerConvention(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  let id = "";
  const etat = await executer({ acteurId: acteur.id, ressource: "convention" }, async () => {
    ({ id } = await creerConvention(getDb(), acteur, lireFormulaire(fd)));
    rafraichir();
  });
  if (etat?.ok) redirect(`/conventions/${id}?ok=creee`);
  return etat;
}

export async function actionModifierConvention(id: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  const etat = await executer({ acteurId: acteur.id, ressource: "convention", idRessource: id }, async () => {
    await modifierConvention(getDb(), acteur, schemaUuid.parse(id), lireFormulaire(fd));
    rafraichir(id);
  });
  if (etat?.ok) redirect(`/conventions/${id}?ok=modifiee`);
  return etat;
}

export async function actionStatutConvention(id: string, statut: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "convention", idRessource: id }, async () => {
    await changerStatutConvention(getDb(), acteur, schemaUuid.parse(id), statut);
    rafraichir(id);
    return { message: statut === "active" ? "Convention activée." : "Convention résiliée." };
  });
}

export async function actionArchiverConvention(id: string, archiver: boolean): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "convention", idRessource: id }, async () => {
    await archiverConvention(getDb(), acteur, schemaUuid.parse(id), archiver);
    rafraichir(id);
    return { message: archiver ? "Convention archivée." : "Convention restaurée." };
  });
}

export async function actionDeposerConvention(id: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "convention", idRessource: id }, async () => {
    const fichier = fd.get("fichier");
    if (!(fichier instanceof File) || fichier.size === 0) throw new ErreurMetier("Choisir un fichier.");
    await deposerFichierConvention(getDb(), getStockage(), acteur, schemaUuid.parse(id), {
      nom: fichier.name,
      octets: new Uint8Array(await fichier.arrayBuffer()),
    });
    rafraichir(id);
    return { message: "Fichier enregistré dans l'espace privé." };
  });
}

export async function actionSeuils(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "reglage" }, async () => {
    const valeurs = fd
      .getAll("seuil")
      .map((v) => (typeof v === "string" ? v.trim() : ""))
      .filter(Boolean);
    const seuils = await modifierSeuils(getDb(), acteur, valeurs);
    rafraichir();
    return { message: `Alertes à ${seuils.join(", ")} jours.` };
  });
}
