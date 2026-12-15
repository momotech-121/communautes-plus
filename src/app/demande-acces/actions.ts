"use server";

import { getDb } from "@/db";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { executer, texte, type EtatAction } from "@/server/action";
import { deposerDemande } from "@/server/demandes-acces";
import { ipClient } from "@/server/session";

// Même message quoi qu'il arrive : compte existant, demande déjà en attente ou nouvelle
// demande. Le formulaire ne doit rien révéler de qui a déjà accès au portail.
const RECUE =
  "Demande transmise. L'Institut l'examinera ; si elle est acceptée, vos identifiants vous seront communiqués directement.";

export async function actionDemanderAcces(_: EtatAction, fd: FormData): Promise<EtatAction> {
  // Champ invisible pour un humain : un robot qui le remplit reçoit la même réponse, sans effet.
  if (texte(fd, "site_web") !== "") return { ok: true, message: RECUE };

  return executer({ acteurId: null, ressource: "demande_acces" }, async () => {
    const r = await deposerDemande(
      getDb(),
      {
        nom: texte(fd, "nom"),
        email: texte(fd, "email"),
        communaute: texte(fd, "communaute"),
        role: texte(fd, "role"),
        message: texte(fd, "message"),
        consentement: fd.get("consentement") === "oui",
      },
      await ipClient(),
    );
    if (r.statut === "limite") {
      throw new ErreurMetier(`Trop de demandes envoyées. Réessayer dans ${r.reessayerDansMin} min.`);
    }
    return { message: RECUE };
  });
}