"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { deposerMedia, supprimerMedia } from "@/server/medias";
import { exigerActeurAction } from "@/server/session";
import { getStockage } from "@/server/stockage";

function rafraichir(evenementId: string) {
  revalidatePath(`/evenements/${evenementId}`);
  revalidatePath("/public", "layout");
}

export async function actionDeposerMedia(evenementId: string, fd: FormData): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: evenementId }, async () => {
    const eid = schemaUuid.parse(evenementId);
    const fichier = fd.get("fichier");
    if (!(fichier instanceof File)) throw new ErreurMetier("Aucune image reçue.");
    await deposerMedia(getDb(), getStockage(), acteur, eid, {
      octets: new Uint8Array(await fichier.arrayBuffer()),
      type: texte(fd, "type"),
      legende: texte(fd, "legende"),
      consentement: fd.get("consentement") === "oui",
    });
    rafraichir(eid);
  });
}

export async function actionSupprimerMedia(mediaId: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "media", idRessource: mediaId }, async () => {
    const eid = await supprimerMedia(getDb(), getStockage(), acteur, schemaUuid.parse(mediaId));
    rafraichir(eid);
  });
}
