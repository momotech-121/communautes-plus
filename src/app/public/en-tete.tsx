"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BoutonRetour } from "@/components/bouton-retour";
import { Marque } from "@/components/marque";

const LIENS = [
  { href: "/public", libelle: "Accueil", exact: true },
  { href: "/public/agenda", libelle: "Agenda" },
  { href: "/public/communautes", libelle: "Communautés" },
  { href: "/public/archives", libelle: "Archives" },
] as const;

// Une fiche d'événement relève de l'agenda, une fiche de communauté de l'annuaire.
function actif(chemin: string, href: string, exact = false) {
  if (exact) return chemin === href;
  if (href === "/public/agenda" && chemin.startsWith("/public/evenements")) return true;
  return chemin === href || chemin.startsWith(`${href}/`);
}

/** En-tête du portail public : fixé en haut, onglet courant marqué, menu repliable sur téléphone et tablette. */
export function EnTetePublic({ connecte }: { connecte: boolean }) {
  const chemin = usePathname();
  // Le menu retient la page où il a été ouvert : il se referme de lui-même quand on en change.
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  const ouvert = ouvertSur === chemin;
  const [defile, setDefile] = useState(false);

  useEffect(() => {
    const surDefilement = () => setDefile(window.scrollY > 8);
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => window.removeEventListener("scroll", surDefilement);
  }, []);

  const espace = (
    <Link href={connecte ? "/tableau-de-bord" : "/connexion"} className="btn btn-primaire min-h-10 whitespace-nowrap px-4">
      {connecte ? "Mon espace" : "Espace responsables"}
    </Link>
  );

  return (
    <header className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur transition-shadow ${defile ? "border-trait shadow-sm" : "border-transparent"}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link href="/public" aria-label="Accueil du portail public" className="shrink-0">
            <Marque />
          </Link>
          <Suspense>
            <BoutonRetour detail="jamais" />
          </Suspense>
        </div>

        <nav aria-label="Portail public" className="hidden shrink-0 items-center gap-1 lg:flex">
          {LIENS.map((l) => {
            const courant = actif(chemin, l.href, "exact" in l);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={courant ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors ${courant ? "bg-bleu-voile text-bleu" : "text-encre hover:bg-fond hover:text-bleu"}`}
              >
                {l.libelle}
              </Link>
            );
          })}
          <span className="ml-3">{espace}</span>
        </nav>

        <button
          type="button"
          className="grid size-11 place-items-center rounded-lg border border-trait text-encre lg:hidden"
          aria-expanded={ouvert}
          aria-controls="menu-public"
          aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setOuvertSur(ouvert ? null : chemin)}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {ouvert ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {ouvert && (
        <nav id="menu-public" aria-label="Portail public" className="apparition border-t border-trait bg-white px-5 pb-5 pt-2 lg:hidden">
          <ul className="flex flex-col">
            {LIENS.map((l) => {
              const courant = actif(chemin, l.href, "exact" in l);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={courant ? "page" : undefined}
                    className={`flex min-h-12 items-center rounded-lg px-3 text-base font-semibold ${courant ? "bg-bleu-voile text-bleu" : "text-encre"}`}
                  >
                    {l.libelle}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 [&>a]:w-full">{espace}</div>
        </nav>
      )}
    </header>
  );
}
