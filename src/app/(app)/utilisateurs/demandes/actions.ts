"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { accepterDemande, refuserDemande } from "@/server/demandes-acces";
import { exigerActeurAction } from "@/server/session";
import type { IdentifiantsTemporaires } from "../actions";

// Authentification ici, règles d'accès dans src/server/demandes-acces.ts.

function rafraichir() {
  revalidatePath("/utilisateurs/demandes");
  revalidatePath("/utilisateurs");
  revalidatePath("/tableau-de-bord");
}

export async function actionAccepterDemande(
  id: string,
  _: EtatAction<IdentifiantsTemporaires>,
  fd: FormData,
): Promise<EtatAction<IdentifiantsTemporaires>> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "demande_acces", idRessource: id }, async () => {
    const did = schemaUuid.parse(id);
    const r = await accepterDemande(getDb(), acteur, did, {
      nom: texte(fd, "nom"),
      communauteIds: fd.getAll("communauteIds").filter((v): v is string => typeof v === "string" && v !== ""),
    });
    // Pas de revalidation ici : elle rechargerait la file, d'où la demande acceptée sort, et le
    // mot de passe temporaire disparaîtrait avant d'avoir été noté. Les pages étant dynamiques,
    // la file et les compteurs sont à jour dès la navigation suivante.
    return { message: "Demande acceptée, compte créé.", donnees: r };
  });
}

export async function actionRefuserDemande(id: string): Promise<EtatAction> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "demande_acces", idRessource: id }, async () => {
    await refuserDemande(getDb(), acteur, schemaUuid.parse(id));
    rafraichir();
    return { message: "Demande refusée." };
  });
}
