"use client";

import Link from "next/link";
import { Suspense, ViewTransition, type ReactNode } from "react";
import { BoutonRetour } from "@/components/bouton-retour";
import { Marque } from "@/components/marque";
import { LogoInstitut } from "@/components/institut";
import { PORTAIL_PUBLIC } from "@/lib/navigation";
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
      <aside className="sticky top-0 hidden h-screen flex-col bg-encre text-white lg:flex">
        <div className="px-6 py-6">
          <Link href="/tableau-de-bord">
            <Marque inverse institut={false} />
            <span className="sr-only">, tableau de bord</span>
          </Link>
          <div className="mt-5 flex items-center gap-3 border-t border-white/15 pt-4">
            <LogoInstitut ton="clair" className="h-10" />
            <span className="text-xs leading-snug text-white/70">
              Espace de suivi
              <br />
              des partenariats
            </span>
          </div>
        </div>
        <div className="mt-4 flex-1 overflow-y-auto">
          <NavigationRail entrees={sections} />
          <nav aria-label="Portail public" className="mt-6 border-t border-white/15 px-6 pt-5">
            <p className="text-[13px] font-bold text-white/60">Portail public</p>
            <ul className="mt-2 flex flex-col gap-0.5">
              {PORTAIL_PUBLIC.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white">
                    {p.libelle}
                    <span aria-hidden className="text-white/50">
                      ↗
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="border-t border-white/15 px-6 py-5">
          <button
            type="button"
            onClick={palette.ouvrir}
            className="flex w-full items-center justify-between rounded-lg border border-white/25 px-3 py-2 text-sm text-white/80 hover:bg-white/10"
          >
            <span>Aller à…</span>
            <kbd className="text-xs text-white/60">Ctrl K</kbd>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-trait bg-papier/90 px-4 py-3 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link href="/tableau-de-bord" className="shrink-0 lg:hidden">
              <Marque compacte />
              <span className="sr-only">COMMUNAUTÉS+, tableau de bord</span>
            </Link>
            <Suspense>
              <BoutonRetour />
            </Suspense>
            <p className="hidden text-sm text-gris xl:block">{ROLE[utilisateur.role]}</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/public"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-trait bg-papier px-3 text-sm font-semibold text-bleu hover:border-bleu"
          >
            <span aria-hidden>⌂</span>
            <span>
              Portail<span className="hidden sm:inline"> public</span>
            </span>
          </Link>
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
              <span className="hidden text-right text-sm sm:block">
                <span className="block font-semibold">{utilisateur.nom}</span>
                <span className="block text-xs text-gris lg:hidden">{ROLE[utilisateur.role]}</span>
              </span>
              <span className="grid size-10 place-items-center rounded-full bg-bleu text-sm font-bold text-white group-open:bg-bleu-fonce">
                {initiales(utilisateur.nom)}
              </span>
            </summary>
            <div className="apparition absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-trait bg-papier py-2 shadow-xl">
              <p className="px-4 pb-2 text-sm font-semibold sm:hidden">{utilisateur.nom}</p>
              <Link href="/mot-de-passe" className="block px-4 py-2 text-sm hover:bg-bleu-voile">
                Changer mon mot de passe
              </Link>
              <form action={deconnexion}>
                <button type="submit" className="block w-full px-4 py-2 text-left text-sm text-alerte hover:bg-alerte-voile">
                  Se déconnecter
                </button>
              </form>
            </div>
          </details>
          </div>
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
