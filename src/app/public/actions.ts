"use server";

import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { inscrire } from "@/server/inscriptions";
import { ipClient } from "@/server/session";

const RECUE = "Inscription enregistrée. L'organisateur pourra vous écrire en cas de changement. À bientôt !";

export async function actionInscrire(evenementId: string, _: EtatAction, fd: FormData): Promise<EtatAction> {
  // Champ invisible : un robot qui le remplit reçoit la même réponse, sans effet.
  if (texte(fd, "site_web") !== "") return { ok: true, message: RECUE };
  return executer({ acteurId: null, ressource: "inscription" }, async () => {
    const r = await inscrire(
      getDb(),
      schemaUuid.parse(evenementId),
      {
        nom: texte(fd, "nom"),
        email: texte(fd, "email"),
        indicatif: texte(fd, "indicatif") || "+228",
        telephone: texte(fd, "telephone"),
        tranche: texte(fd, "tranche"),
        consentement: fd.get("consentement") === "oui",
      },
      await ipClient(),
    );
    if (r.statut === "limite") throw new ErreurMetier("Trop d'inscriptions depuis ce réseau. Réessayer dans une heure.");
    return { message: RECUE };
  });
}
