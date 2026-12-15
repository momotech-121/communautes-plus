"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { LIBELLES_TYPE_EVENEMENT, TYPES_EVENEMENT } from "@/lib/constantes";

type Props = {
  quand: "a_venir" | "passes";
  valeurs: { type?: string; communaute?: string; q?: string };
  communautes: { slug: string; nom: string }[];
  total: number;
};

/**
 * Filtres de l'agenda. La liste se met à jour pendant la saisie (le serveur refait la requête),
 * et le formulaire reste un simple GET : sans JavaScript, le bouton « Rechercher » fait le même travail.
 */
export function FiltresAgenda({ quand, valeurs, communautes, total }: Props) {
  const router = useRouter();
  const chemin = usePathname();
  const formulaire = useRef<HTMLFormElement>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [enCours, demarrer] = useTransition();
  const actifs = Boolean(valeurs.type || valeurs.communaute || valeurs.q);

  function appliquer() {
    if (!formulaire.current) return;
    const donnees = new FormData(formulaire.current);
    const p = new URLSearchParams();
    if (quand === "passes") p.set("quand", "passes");
    for (const cle of ["q", "type", "communaute"]) {
      const v = String(donnees.get(cle) ?? "").trim();
      if (v) p.set(cle, v);
    }
    const qs = p.toString();
    demarrer(() => router.replace(qs ? `${chemin}?${qs}` : chemin, { scroll: false }));
  }

  function differer() {
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = setTimeout(appliquer, 300);
  }

  return (
    <form
      ref={formulaire}
      action={chemin}
      method="get"
      role="search"
      aria-label="Filtrer l'agenda"
      onSubmit={(ev) => {
        ev.preventDefault();
        appliquer();
      }}
      className="grid gap-3 rounded-2xl border border-trait bg-white p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
    >
      {quand === "passes" && <input type="hidden" name="quand" value="passes" />}
      <div>
        <label htmlFor="agenda-q" className="etiquette text-sm">
          Rechercher
        </label>
        <input id="agenda-q" name="q" type="search" defaultValue={valeurs.q ?? ""} maxLength={80} placeholder="Next.js, cybersécurité, Agoè…" className="champ" onChange={differer} />
      </div>
      <div>
        <label htmlFor="agenda-type" className="etiquette text-sm">
          Type
        </label>
        <select id="agenda-type" name="type" defaultValue={valeurs.type ?? ""} className="champ" onChange={appliquer}>
          <option value="">Tous</option>
          {TYPES_EVENEMENT.map((t) => (
            <option key={t} value={t}>
              {LIBELLES_TYPE_EVENEMENT[t]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="agenda-communaute" className="etiquette text-sm">
          Communauté
        </label>
        <select id="agenda-communaute" name="communaute" defaultValue={valeurs.communaute ?? ""} className="champ" onChange={appliquer}>
          <option value="">Toutes</option>
          {communautes.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nom}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-primaire">
        Rechercher
      </button>
      <p aria-live="polite" className="flex flex-wrap items-center gap-3 text-sm text-gris sm:col-span-4">
        <span className={enCours ? "opacity-60" : ""}>
          {enCours ? "Mise à jour…" : `${total} événement${total > 1 ? "s" : ""}${actifs ? " correspondant aux filtres" : ""}`}
        </span>
        {actifs && (
          <button
            type="button"
            className="font-semibold text-bleu hover:underline"
            onClick={() => {
              const f = formulaire.current;
              if (!f) return;
              for (const cle of ["q", "type", "communaute"]) {
                const champ = f.elements.namedItem(cle);
                if (champ instanceof HTMLInputElement || champ instanceof HTMLSelectElement) champ.value = "";
              }
              appliquer();
            }}
          >
            Effacer les filtres
          </button>
        )}
      </p>
    </form>
  );
}
