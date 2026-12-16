"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { destinationRetour, enregistrerVisite, parentDe, type Destination } from "@/lib/retour";

const CLE = "cplus.historique";

function lirePile(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLE) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.startsWith("/")) : [];
  } catch {
    return [];
  }
}
const ecrirePile = (pile: string[]) => {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(pile));
  } catch {
    // Stockage indisponible (navigation privée stricte) : le bouton remonte alors d'un niveau.
  }
};

// Largeur d'écran à partir de laquelle la destination s'écrit à côté de « Retour » ;
// « jamais » quand la place manque (portail public) : elle reste dans l'infobulle et pour
// les lecteurs d'écran.
const DETAIL = { md: "md:inline", jamais: "" } as const;

/**
 * Bouton « Retour » commun aux deux espaces. Ramène à la page précédente du site,
 * ou à la page parente quand il n'y a pas d'historique. Absent sur les pages d'accueil
 * quand il n'y a nulle part où revenir.
 */

export function BoutonRetour({ className = "", detail = "md" }: { className?: string; detail?: keyof typeof DETAIL }) {
  const router = useRouter();
  const chemin = usePathname();
  const recherche = useSearchParams().toString();
  const url = recherche ? `${chemin}?${recherche}` : chemin;
  // Au premier rendu (serveur), seule la page parente est connue : l'historique est lu ensuite.
  const [destination, setDestination] = useState<Destination | null>(() => parentDe(chemin));

  useEffect(() => {
    const pile = enregistrerVisite(lirePile(), url);
    ecrirePile(pile);
    // L'historique ne se lit qu'au navigateur : la destination est calculée après le rendu serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDestination(destinationRetour(pile, url).destination);
  }, [url]);

  if (!destination) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const r = destinationRetour(lirePile(), url);
        if (!r.destination) return;
        ecrirePile(r.pile);
        router.push(r.destination.href);
      }}
      title={`Retour : ${destination.libelle}`}
      className={`inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-trait bg-papier px-2 text-sm font-semibold text-encre hover:border-bleu hover:text-bleu focus-visible:outline-2 focus-visible:outline-bleu sm:px-3 ${className}`}
    >
      <svg aria-hidden viewBox="0 0 20 20" className="size-5 sm:size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12.5 4.5 7 10l5.5 5.5" />
      </svg>
      {/* Sur téléphone, la flèche seule : le texte reste lu par les lecteurs d'écran. */}
      <span className="sr-only sm:not-sr-only">Retour</span>
      <span className="sr-only"> : {destination.libelle}</span>
      <span aria-hidden className={`hidden max-w-48 truncate font-normal text-gris ${DETAIL[detail]}`}>
        · {destination.libelle}
      </span>
    </button>
  );
}
