"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Monogramme } from "@/components/monogramme";
import type { LogoAffiche } from "@/lib/logos";

type Communaute = { slug: string; nom: string; description: string | null; domaines: string[]; lieu: string | null; active: boolean; logo: LogoAffiche | null };

const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Annuaire filtrable sur place. La liste entière est déjà publique et courte (quelques dizaines
 * de fiches) : filtrer dans le navigateur évite un aller-retour au serveur à chaque frappe.
 */
export function Annuaire({ communautes }: { communautes: Communaute[] }) {
  const [recherche, setRecherche] = useState("");
  const [domaine, setDomaine] = useState<string | null>(null);
  const q = normaliser(useDeferredValue(recherche).trim());

  const domaines = useMemo(() => {
    const n = new Map<string, number>();
    for (const c of communautes) for (const d of c.domaines) n.set(d, (n.get(d) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
  }, [communautes]);

  const visibles = communautes.filter(
    (c) =>
      (!domaine || c.domaines.includes(domaine)) &&
      (!q || normaliser(`${c.nom} ${c.description ?? ""} ${c.lieu ?? ""} ${c.domaines.join(" ")}`).includes(q)),
  );

  const puce = (actif: boolean) =>
    `rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${actif ? "bg-bleu text-white" : "bg-white text-encre ring-1 ring-trait hover:ring-bleu"}`;

  return (
    <section aria-labelledby="titre-liste" className="flex flex-col gap-5">
      <h2 id="titre-liste" className="sr-only">
        Liste des communautés
      </h2>
      <div className="flex flex-col gap-4 rounded-2xl border border-trait bg-white p-4">
        <div>
          <label htmlFor="annuaire-q" className="etiquette text-sm">
            Rechercher une communauté
          </label>
          <input
            id="annuaire-q"
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, quartier, thème…"
            className="champ"
            maxLength={80}
          />
        </div>
        {domaines.length > 1 && (
          <div role="group" aria-label="Filtrer par domaine" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={domaine === null} className={puce(domaine === null)} onClick={() => setDomaine(null)}>
              Tous
            </button>
            {domaines.map(([d, n]) => (
              <button key={d} type="button" aria-pressed={domaine === d} className={puce(domaine === d)} onClick={() => setDomaine(domaine === d ? null : d)}>
                {d} <span className="opacity-70">{n}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <p aria-live="polite" className="text-sm text-gris">
        {visibles.length} communauté{visibles.length > 1 ? "s" : ""}
        {q || domaine ? " correspondante" + (visibles.length > 1 ? "s" : "") : ""}
      </p>

      {visibles.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <p className="font-bold">Aucune communauté ne correspond.</p>
          <button
            type="button"
            className="mt-2 font-semibold text-bleu hover:underline"
            onClick={() => {
              setRecherche("");
              setDomaine(null);
            }}
          >
            Afficher toutes les communautés
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((c) => (
            <li key={c.slug} className="apparition">
              <Link
                href={`/public/communautes/${c.slug}`}
                className="carte group flex h-full flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-bleu hover:shadow-lg"
              >
                <span className="flex items-center gap-3">
                  <Monogramme nom={c.nom} domaine={c.domaines[0]} logo={c.logo} />
                  <span className="min-w-0">
                    <span className="block font-bold leading-tight [overflow-wrap:anywhere] group-hover:text-bleu">{c.nom}</span>
                    {c.lieu && <span className="block truncate text-sm text-gris">{c.lieu}</span>}
                  </span>
                </span>
                {c.description && <span className="line-clamp-3 text-sm text-gris">{c.description}</span>}
                <span className="mt-auto flex flex-wrap gap-1.5">
                  {c.domaines.map((d) => (
                    <span key={d} className="pastille bg-bleu-voile text-bleu">
                      {d}
                    </span>
                  ))}
                  {!c.active && <span className="pastille bg-fond text-gris">En pause</span>}
                </span>
                <span className="text-sm font-bold text-bleu">
                  Voir la fiche <span aria-hidden>→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
