import type { Metadata } from "next";
import Link from "next/link";
import { Marque } from "@/components/marque";
import { acteurCourant } from "@/server/session";

export const metadata: Metadata = {
  title: { template: "%s · Communautés+", default: "Communautés tech de Lomé" },
  description: "Agenda public et annuaire des communautés tech accompagnées par l'Institut français du Togo.",
};

// Espace public : aucune donnée privée n'y transite. Chaque page lit uniquement
// les fonctions de src/server/publication.ts, qui choisissent leurs colonnes une à une.
export default async function MiseEnPagePublique({ children }: { children: React.ReactNode }) {
  const connecte = Boolean(await acteurCourant());
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-trait bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link href="/public" aria-label="Accueil de l'espace public">
            <Marque />
          </Link>
          <nav aria-label="Espace public" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-medium">
            <Link href="/public/agenda" className="hover:text-bleu">
              Agenda
            </Link>
            <Link href="/public/communautes" className="hover:text-bleu">
              Communautés
            </Link>
            <Link href="/public/archives" className="hover:text-bleu">
              Archives
            </Link>
            <Link href={connecte ? "/tableau-de-bord" : "/connexion"} className="btn btn-primaire min-h-10 px-4">
              {connecte ? "Mon espace" : "Espace responsables"}
            </Link>
          </nav>
        </div>
      </header>
      <main id="contenu" className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
        {children}
      </main>
      <footer className="mt-10 bg-encre text-[#c9d3e8]">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-sm">
          <p>
            <span className="font-bold text-white">Communautés+</span> · Institut français du Togo, Lomé
          </p>
          <p>
            Ne figurent ici que les informations que les communautés ont choisi de publier.{" "}
            <Link href="/demande-acces" className="font-semibold text-white underline underline-offset-4 hover:text-[#c9d3e8]">
              Votre communauté veut rejoindre le réseau ?
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
