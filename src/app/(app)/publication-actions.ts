"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, type EtatAction } from "@/server/action";
import { publierCommunaute, publierEvenement } from "@/server/publication";
import { exigerActeurAction } from "@/server/session";

const rafraichirPublic = () => revalidatePath("/public", "layout");

export async function actionPublierCommunaute(id: string, publier: boolean): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, async () => {
    const cid = schemaUuid.parse(id);
    await publierCommunaute(getDb(), acteur, cid, publier === true);
    revalidatePath(`/communautes/${cid}`);
    rafraichirPublic();
    return { message: publier ? "Fiche publiée." : "Fiche retirée de l'espace public." };
  });
}

export async function actionPublierEvenement(id: string, publier: boolean): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, async () => {
    const eid = schemaUuid.parse(id);
    await publierEvenement(getDb(), acteur, eid, publier === true);
    revalidatePath(`/evenements/${eid}`);
    rafraichirPublic();
    return { message: publier ? "Événement publié dans l'agenda." : "Événement retiré de l'agenda public." };
  });
}
