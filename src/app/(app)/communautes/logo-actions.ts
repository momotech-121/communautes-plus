"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, type EtatAction } from "@/server/action";
import { deposerLogo, retirerLogo } from "@/server/logos";
import { exigerActeurAction } from "@/server/session";
import { getStockage } from "@/server/stockage";

// Le logo apparaît partout où la communauté est nommée : on rafraîchit les deux espaces.
function rafraichir() {
  revalidatePath("/", "layout");
}

export async function actionDeposerLogo(communauteId: string, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId }, async () => {
    const id = schemaUuid.parse(communauteId);
    const fichier = fd.get("fichier");
    if (!(fichier instanceof File)) throw new ErreurMetier("Aucune image reçue.");
    await deposerLogo(getDb(), getStockage(), acteur, id, new Uint8Array(await fichier.arrayBuffer()));
    rafraichir();
    return { message: "Logo enregistré." };
  });
}

export async function actionRetirerLogo(communauteId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "communaute", idRessource: communauteId }, async () => {
    await retirerLogo(getDb(), getStockage(), acteur, schemaUuid.parse(communauteId));
    rafraichir();
    return { message: "Logo retiré : les initiales le remplacent." };
  });
}
