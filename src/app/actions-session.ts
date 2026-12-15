"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { faiblesseMotDePasse, schemaNouveauMotDePasse } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { ACTIONS_AUDIT, journaliser } from "@/server/audit";
import { getAuth } from "@/server/auth";
import { changerMotDePasse } from "@/server/connexion";
import { acteurCourant, exigerActeurAction } from "@/server/session";
import { ErreurMetier } from "@/lib/erreurs-metier";

export async function actionDeconnexion() {
  const acteur = await acteurCourant();
  await getAuth().api.signOut({ headers: await headers() }).catch(() => undefined);
  if (acteur) {
    await journaliser(getDb(), { acteurId: acteur.id, action: ACTIONS_AUDIT.deconnexion, typeRessource: "session" });
  }
  redirect("/connexion");
}

export async function actionChangerMotDePasse(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const acteur = await acteurCourant();
  if (!acteur) redirect("/connexion");
  const etat = await executer({ acteurId: acteur.id, ressource: "utilisateur", idRessource: acteur.id }, async () => {
    await exigerActeurAction({ motDePasseTemporaireAccepte: true });
    const donnees = schemaNouveauMotDePasse.parse({
      actuel: texte(fd, "actuel"),
      nouveau: texte(fd, "nouveau"),
      confirmation: texte(fd, "confirmation"),
    });
    const lieAEmail = faiblesseMotDePasse(donnees.nouveau, acteur.email);
    if (lieAEmail) throw new ErreurMetier(lieAEmail, { nouveau: lieAEmail });
    const r = await changerMotDePasse(getDb(), getAuth(), {
      userId: acteur.id,
      actuel: donnees.actuel,
      nouveau: donnees.nouveau,
      headers: await headers(),
    });
    if (!r.ok && r.motif === "limite") throw new ErreurMetier(`Trop de tentatives. Réessayer dans ${r.reessayerDansMin} min.`);
    if (!r.ok) throw new ErreurMetier("Le mot de passe actuel est incorrect.", { actuel: "Mot de passe incorrect." });
  });
  if (etat?.ok) redirect("/tableau-de-bord?mdp=ok");
  return etat;
}
