"use server";

import { getDb } from "@/db";
import type { BrouillonRapport, ResumeCompteRendu } from "@/lib/ia";
import { getEnv } from "@/lib/env";
import { lireFiltresRapport } from "@/lib/rapports";
import { schemaUuid } from "@/lib/validation/comptes";
import { executer, texte, type EtatAction } from "@/server/action";
import { listerCommunautesCourtes } from "@/server/communautes";
import { genererBrouillon, genererResume } from "@/server/ia";
import { fournisseurDepuisEnv } from "@/server/ia/fournisseur";
import { exigerActeurAction } from "@/server/session";

// Les actions ne reçoivent que des identifiants et des filtres : jamais de texte à
// envoyer. Le serveur relit lui-même les données, dans la portée de la personne.

export type ResultatResume = { resume: ResumeCompteRendu; masques: number; tronque: boolean; modele: string };
export type ResultatBrouillon = { brouillon: BrouillonRapport; aVerifier: string[]; modele: string };

// L'état précédent passé par useActionState n'est pas utile ici : seul l'identifiant compte.
export async function actionResumerCompteRendu(evenementId: string): Promise<EtatAction<ResultatResume>> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "evenement", idRessource: evenementId }, async () => {
    const id = schemaUuid.parse(evenementId);
    const donnees = await genererResume(getDb(), acteur, fournisseurDepuisEnv(getEnv()), id);
    return { donnees };
  });
}

export async function actionBrouillonRapport(_: EtatAction<ResultatBrouillon>, fd: FormData): Promise<EtatAction<ResultatBrouillon>> {
  const acteur = await exigerActeurAction();
  return executer({ acteurId: acteur.id, ressource: "rapport" }, async () => {
    const db = getDb();
    const parametres = Object.fromEntries(["periode", "du", "au", "communaute", "domaine", "type", "attente"].map((c) => [c, texte(fd, c) || undefined]));
    const f = lireFiltresRapport(parametres, new Date(), await listerCommunautesCourtes(db, acteur));
    const donnees = await genererBrouillon(db, acteur, fournisseurDepuisEnv(getEnv()), f);
    return { donnees };
  });
}
