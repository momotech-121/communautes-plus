"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { schemaConnexion } from "@/lib/validation/comptes";
import type { EtatAction } from "@/server/action";
import { texte } from "@/server/action";
import { getAuth } from "@/server/auth";
import { connecter } from "@/server/connexion";
import { ipClient } from "@/server/session";

/** N'accepte qu'un chemin interne, pour ne jamais rediriger vers un autre site. */
function cheminSuite(v: string): string {
  return /^\/(?!\/)[\w\-/]*$/.test(v) && !v.startsWith("/connexion") ? v : "/tableau-de-bord";
}

export async function actionConnexion(_: EtatAction, fd: FormData): Promise<EtatAction> {
  const saisie = schemaConnexion.safeParse({ email: texte(fd, "email"), motDePasse: texte(fd, "motDePasse") });
  if (!saisie.success) {
    return { ok: false, message: "Saisir une adresse e-mail et un mot de passe valides." };
  }
  const resultat = await connecter(getDb(), getAuth(), {
    email: saisie.data.email,
    motDePasse: saisie.data.motDePasse,
    ip: await ipClient(),
    headers: await headers(),
  });
  if (!resultat.ok) {
    return resultat.motif === "limite"
      ? { ok: false, message: `Trop de tentatives. Réessayer dans ${resultat.reessayerDansMin} min.` }
      : { ok: false, message: "Adresse e-mail ou mot de passe incorrect." };
  }
  redirect(resultat.doitChangerMotDePasse ? "/mot-de-passe" : cheminSuite(texte(fd, "suite")));
}
