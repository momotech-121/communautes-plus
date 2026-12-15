import type { Metadata } from "next";
import Link from "next/link";
import { LogoInstitut } from "@/components/institut";
import { EnTetePublic } from "./en-tete";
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
      <EnTetePublic connecte={connecte} />
      <main id="contenu" className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
        {children}
      </main>
      <footer className="mt-10 bg-encre text-[#c9d3e8]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <p className="text-lg font-bold text-white">Communautés+</p>
              <span aria-hidden className="h-8 w-px bg-white/25" />
              <LogoInstitut ton="clair" className="h-9" />
            </div>
            <p className="max-w-sm leading-relaxed">
              Le réseau des communautés tech de Lomé accompagnées par l&apos;Institut français du Togo. Ne figurent ici que les
              informations que les communautés ont choisi de publier.
            </p>
          </div>
          <nav aria-label="Plan du portail" className="flex flex-col gap-2">
            <p className="font-bold text-white">Explorer</p>
            <Link href="/public" className="hover:text-white hover:underline">
              Accueil
            </Link>
            <Link href="/public/agenda" className="hover:text-white hover:underline">
              Agenda
            </Link>
            <Link href="/public/communautes" className="hover:text-white hover:underline">
              Communautés et carte
            </Link>
            <Link href="/public/archives" className="hover:text-white hover:underline">
              Archives photos
            </Link>
          </nav>
          <div className="flex flex-col gap-2">
            <p className="font-bold text-white">Participer</p>
            <Link href="/demande-acces" className="hover:text-white hover:underline">
              Inscrire ma communauté
            </Link>
            <a href="/public/agenda.ics" className="hover:text-white hover:underline">
              S&apos;abonner à l&apos;agenda
            </a>
            <Link href={connecte ? "/tableau-de-bord" : "/connexion"} className="hover:text-white hover:underline">
              {connecte ? "Mon espace de travail" : "Espace responsables"}
            </Link>
          </div>
        </div>
        <p className="mx-auto max-w-6xl border-t border-white/10 px-5 py-4 text-xs text-white/60">
          Prototype réalisé pour le hackathon de l&apos;Institut français du Togo. Les communautés et événements marqués « Démo » sont fictifs. Logo et
          photos : Institut français du Togo.
        </p>
      </footer>
    </div>
  );
}
