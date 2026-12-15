"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, type EtatAction } from "@/server/action";
import { regenererJetonPresence, reporterPresencesDansBilan, retirerPresence } from "@/server/presences";
import { exigerActeurAction } from "@/server/session";

export async function actionRegenererCode(): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "reglage" }, async () => {
    await regenererJetonPresence(getDb(), acteur);
    revalidatePath("/presences");
    return { message: "Nouveau code créé. Imprimez la nouvelle affiche." };
  });
}

export async function actionRetirerPresence(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "presence", idRessource: id }, async () => {
    const evenementId = await retirerPresence(getDb(), acteur, schemaUuid.parse(id));
    revalidatePath(`/evenements/${evenementId}`);
  });
}

export async function actionReporterPresences(evenementId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: evenementId }, async () => {
    const eid = schemaUuid.parse(evenementId);
    const { total, jeunes } = await reporterPresencesDansBilan(getDb(), acteur, eid);
    revalidatePath(`/evenements/${eid}`);
    revalidatePath("/tableau-de-bord");
    return { message: `Bilan mis à jour : ${total} participant(s), dont ${jeunes} jeune(s).` };
  });
}
