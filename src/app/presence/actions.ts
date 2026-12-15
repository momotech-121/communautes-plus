"use server";

import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { executer, texte, type EtatAction } from "@/server/action";
import { enregistrerPresence } from "@/server/presences";
import { ipClient } from "@/server/session";

export async function actionDeclarerPresence(code: string, _: EtatAction<string>, fd: FormData): Promise<EtatAction<string>> {
  // Champ invisible pour un humain : un robot qui le remplit n'enregistre rien.
  if (texte(fd, "site_web") !== "") return { ok: true, message: "Présence enregistrée." };

  return executer({ acteurId: null, ressource: "presence" }, async () => {
    const r = await enregistrerPresence(
      getDb(),
      code,
      {
        evenementId: texte(fd, "evenementId"),
        nom: texte(fd, "nom"),
        tranche: texte(fd, "tranche"),
        email: texte(fd, "email"),
        indicatif: texte(fd, "indicatif") || "+228",
        telephone: texte(fd, "telephone"),
        consentement: fd.get("consentement") === "oui",
      },
      await ipClient(),
    );
    if (r.statut === "limite") throw new ErreurMetier("Trop d'envois depuis ce réseau. Réessayer dans quelques minutes.");
    return {
      message: r.statut === "enregistree" ? "Présence enregistrée, merci et bon événement !" : "Votre présence était déjà enregistrée.",
      donnees: r.evenement,
    };
  });
}
