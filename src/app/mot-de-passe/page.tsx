import type { Metadata } from "next";
import Link from "next/link";
import { Marque } from "@/components/marque";
import { exigerActeurPage } from "@/server/session";
import { actionDeconnexion } from "../actions-session";
import { FormulaireMotDePasse } from "./formulaire";

export const metadata: Metadata = { title: "Mot de passe" };

export default async function PageMotDePasse() {
  const acteur = await exigerActeurPage({ motDePasseTemporaireAccepte: true });
  const obligatoire = acteur.doitChangerMotDePasse;
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bandeau-tricolore" />
      <header className="flex items-center justify-between border-b border-trait bg-papier px-6 py-4">
        <Marque />
        <form action={actionDeconnexion}>
          <button type="submit" className="btn btn-discret">
            Se déconnecter
          </button>
        </form>
      </header>
      <main id="contenu" className="mx-auto w-full max-w-xl flex-1 px-6 py-12 apparition">
        <p className="surtitre text-rouge">{obligatoire ? "Première connexion" : "Mon compte"}</p>
        <h1 className="titre-affiche mt-2 text-5xl">Mot de passe</h1>
        <p className="mt-3 text-gris">
          {obligatoire
            ? `Bonjour ${acteur.nom}. Votre compte utilise un mot de passe temporaire : choisissez le vôtre pour continuer.`
            : "Les autres sessions ouvertes avec ce compte seront fermées."}
        </p>
        <div className="carte mt-8 p-6 sm:p-8">
          <FormulaireMotDePasse />
        </div>
        {!obligatoire && (
          <Link href="/tableau-de-bord" className="lien mt-6 inline-block">
            Retour au tableau de bord
          </Link>
        )}
      </main>
    </div>
  );
}
