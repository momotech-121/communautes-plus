import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { listerCommunautesAttribuables } from "@/server/utilisateurs";
import { FormulaireNouvelUtilisateur } from "./formulaire";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function PageNouvelUtilisateur() {
  const acteur = await exigerActeurPage();
  const communautes = await ouIntrouvable({ acteurId: acteur.id, ressource: "utilisateur" }, () =>
    listerCommunautesAttribuables(getDb(), acteur),
  );
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <header className="apparition">
        <Link href="/utilisateurs" className="lien text-sm">
          Utilisateurs
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Créer un compte</h1>
        <p className="mt-2 text-gris">
          Un mot de passe temporaire est généré. La personne le remplace à sa première connexion.
        </p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireNouvelUtilisateur communautes={communautes} />
      </div>
    </div>
  );
}
