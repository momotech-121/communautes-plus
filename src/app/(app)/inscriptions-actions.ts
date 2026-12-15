"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { reglerInscriptions, retirerInscription } from "@/server/inscriptions";
import { exigerActeurAction } from "@/server/session";

export async function actionReglerInscriptions(evenementId: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: evenementId }, async () => {
    const eid = schemaUuid.parse(evenementId);
    const ouvertes = fd.get("ouvertes") === "oui";
    await reglerInscriptions(getDb(), acteur, eid, {
      ouvertes,
      capacite: texte(fd, "capacite").trim(),
    });
    revalidatePath(`/evenements/${eid}`);
    revalidatePath(`/public/evenements/${eid}`);
    return {
      message: ouvertes ? "Inscriptions ouvertes." : "Inscriptions fermées.",
    };
  });
}

export async function actionRetirerInscription(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "inscription", idRessource: id }, async () => {
    const eid = await retirerInscription(getDb(), acteur, schemaUuid.parse(id));
    revalidatePath(`/evenements/${eid}`);
  });
}
