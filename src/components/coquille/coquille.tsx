"use client";

import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { Marque } from "@/components/marque";
import { NavigationMobile, NavigationRail } from "./navigation";
import { Palette, usePalette, type CommandePalette } from "./palette";

type Props = {
  sections: { href: string; libelle: string; court: string }[];
  commandes: CommandePalette[];
  utilisateur: { nom: string; role: "admin" | "responsable" };
  deconnexion: () => Promise<void>;
  children: ReactNode;
};

const ROLE = { admin: "Administration de l'Institut", responsable: "Responsable de communauté" } as const;

function initiales(nom: string) {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]!.toUpperCase())
    .join("");
}

export function Coquille({ sections, commandes, utilisateur, deconnexion, children }: Props) {
  const palette = usePalette();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      {/* Rail latéral, grand écran */}
      <aside className="sticky top-0 hidden h-screen flex-col bg-bleu text-white lg:flex">
        <div className="bandeau-tricolore" />
        <div className="px-6 py-6">
          <Link href="/tableau-de-bord">
            <Marque inverse />
            <span className="sr-only">, tableau de bord</span>
          </Link>
        </div>
        <div className="mt-4 flex-1">
          <NavigationRail entrees={sections} />
        </div>
        <div className="border-t border-white/15 px-6 py-5">
          <button
            type="button"
            onClick={palette.ouvrir}
            className="flex w-full items-center justify-between border border-white/25 px-3 py-2 text-sm text-white/80 hover:bg-white/10"
          >
            <span>Aller à…</span>
            <kbd className="text-xs text-white/60">Ctrl K</kbd>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="bandeau-tricolore lg:hidden" />
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-trait bg-papier/90 px-4 py-3 backdrop-blur sm:px-8">
          <Link href="/tableau-de-bord" className="lg:hidden">
            <Marque compacte />
            <span className="sr-only">COMMUNAUTÉS+, tableau de bord</span>
          </Link>
          <p className="hidden text-sm text-gris lg:block">{ROLE[utilisateur.role]}</p>
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="hidden text-right text-sm sm:block">
                <span className="block font-semibold">{utilisateur.nom}</span>
                <span className="block text-xs text-gris lg:hidden">{ROLE[utilisateur.role]}</span>
              </span>
              <span className="grid size-10 place-items-center bg-encre text-sm font-bold text-white group-open:bg-rouge">
                {initiales(utilisateur.nom)}
              </span>
            </summary>
            <div className="apparition absolute right-0 mt-2 w-64 border border-trait bg-papier py-2 shadow-xl">
              <p className="px-4 pb-2 text-sm font-semibold sm:hidden">{utilisateur.nom}</p>
              <Link href="/mot-de-passe" className="block px-4 py-2 text-sm hover:bg-bleu-voile">
                Changer mon mot de passe
              </Link>
              <form action={deconnexion}>
                <button type="submit" className="block w-full px-4 py-2 text-left text-sm text-rouge-fonce hover:bg-rouge-voile">
                  Se déconnecter
                </button>
              </form>
            </div>
          </details>
        </header>

        <main id="contenu" className="flex-1 px-4 pb-24 pt-6 sm:px-8 lg:pb-12 lg:pt-10">
          <ViewTransition name="contenu-page">
            <div className="mx-auto max-w-6xl">{children}</div>
          </ViewTransition>
        </main>
      </div>

      <NavigationMobile entrees={sections} onRecherche={palette.ouvrir} />
      <Palette commandes={commandes} ouverte={palette.ouverte} fermer={palette.fermer} />
    </div>
  );
}
