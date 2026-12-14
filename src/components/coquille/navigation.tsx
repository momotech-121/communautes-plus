"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Entree = { href: string; libelle: string; court: string };

const estActive = (chemin: string, href: string) => chemin === href || chemin.startsWith(`${href}/`);

/** Rail vertical numéroté, sur grand écran. */
export function NavigationRail({ entrees }: { entrees: Entree[] }) {
  const chemin = usePathname();
  return (
    <nav aria-label="Navigation principale">
      <ol className="flex flex-col">
        {entrees.map((e, i) => {
          const actif = estActive(chemin, e.href);
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={actif ? "page" : undefined}
                className={`group flex items-baseline gap-4 border-l-4 px-6 py-3 transition-colors ${
                  actif ? "border-rouge bg-white/10 text-white" : "border-transparent text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="chiffre text-sm text-white/50 group-aria-[current=page]:text-rouge">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-semibold">{e.libelle}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Barre d'onglets fixée en bas, sur téléphone. */
export function NavigationMobile({ entrees, onRecherche }: { entrees: Entree[]; onRecherche?: () => void }) {
  const chemin = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-trait bg-papier/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="flex">
        {entrees.map((e) => {
          const actif = estActive(chemin, e.href);
          return (
            <li key={e.href} className="flex-1">
              <Link
                href={e.href}
                aria-current={actif ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center border-t-2 text-xs font-semibold ${
                  actif ? "border-rouge text-bleu" : "border-transparent text-gris"
                }`}
              >
                {e.court}
              </Link>
            </li>
          );
        })}
        {onRecherche && (
          <li className="flex-1">
            <button
              type="button"
              onClick={onRecherche}
              className="flex h-14 w-full flex-col items-center justify-center border-t-2 border-transparent text-xs font-semibold text-gris"
            >
              Aller à…
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
