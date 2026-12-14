"use client";

import { useState } from "react";

type Mois = { mois: string; evenements: number; participations: number };

const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const fmtMoisLong = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtNombre = new Intl.NumberFormat("fr-FR");
const dateDe = (m: string) => new Date(`${m}-01T00:00:00Z`);

/**
 * Frise des douze derniers mois : la colonne mesure les participations,
 * les points comptent les événements réalisés. Survol ou clavier pour le détail.
 */
export function FriseActivite({ donnees }: { donnees: Mois[] }) {
  // On ouvre sur le dernier mois qui a de l'activité, plus parlant qu'un mois en cours encore vide.
  const [actif, setActif] = useState(() => {
    for (let i = donnees.length - 1; i >= 0; i--) if (donnees[i]!.evenements > 0) return i;
    return donnees.length - 1;
  });
  const maxPart = Math.max(1, ...donnees.map((d) => d.participations));
  const courant = donnees[actif];

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
        <span className="surtitre text-gris">Activité réalisée, douze derniers mois</span>
        {courant && (
          <span className="text-sm">
            <span className="font-semibold capitalize">{fmtMoisLong.format(dateDe(courant.mois))}</span>
            {" : "}
            {courant.evenements} événement{courant.evenements > 1 ? "s" : ""}, {fmtNombre.format(courant.participations)}{" "}
            participations
          </span>
        )}
      </figcaption>

      <div className="mt-6 grid h-48 grid-cols-12 items-end gap-1.5 sm:gap-3" role="group" aria-label="Frise mensuelle">
        {donnees.map((d, i) => {
          const hauteur = Math.max(2, Math.round((d.participations / maxPart) * 100));
          const estActif = i === actif;
          return (
            <button
              key={d.mois}
              type="button"
              onMouseEnter={() => setActif(i)}
              onFocus={() => setActif(i)}
              onClick={() => setActif(i)}
              aria-pressed={estActif}
              aria-label={`${fmtMoisLong.format(dateDe(d.mois))} : ${d.evenements} événements, ${d.participations} participations`}
              className="group relative flex h-full flex-col items-center justify-end"
            >
              <span className="mb-1 flex flex-col-reverse items-center gap-0.5" aria-hidden>
                {Array.from({ length: Math.min(d.evenements, 8) }, (_, k) => (
                  <span
                    key={k}
                    className={`size-1.5 rounded-full transition-colors ${estActif ? "bg-rouge" : "bg-encre/40"}`}
                  />
                ))}
              </span>
              <span
                aria-hidden
                className={`w-full origin-bottom transition-all duration-500 ease-[var(--ease-sortie)] ${
                  estActif ? "bg-bleu" : "bg-bleu/25 group-hover:bg-bleu/50"
                }`}
                style={{ height: `${hauteur}%`, transitionDelay: `${i * 25}ms` }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-12 gap-1.5 sm:gap-3" aria-hidden>
        {donnees.map((d, i) => (
          <span key={d.mois} className={`text-center text-[11px] ${i === actif ? "font-bold text-encre" : "text-gris"}`}>
            {fmtMois.format(dateDe(d.mois)).replace(".", "")}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs text-gris">
        Les participations additionnent les présences déclarées par événement : une même personne peut être comptée
        plusieurs fois.
      </p>
    </figure>
  );
}
