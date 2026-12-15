"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, type EtatAction } from "@/server/action";
import { positionnerCommunaute } from "@/server/communautes";
import { exigerActeurAction } from "@/server/session";

export async function actionPositionnerCommunaute(id: string, position: { latitude: number; longitude: number } | null): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, async () => {
    const cid = schemaUuid.parse(id);
    await positionnerCommunaute(getDb(), acteur, cid, position);
    revalidatePath(`/communautes/${cid}`);
    revalidatePath("/public/communautes");
    return {
      message: position ? "Position enregistrée." : "Communauté retirée de la carte.",
    };
  });
}
