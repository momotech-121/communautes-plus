"use client";

import { useState } from "react";
import { CarteEvenement, type EvenementPublic } from "./elements";

const JOUR = 24 * 60 * 60 * 1000;
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const cleJour = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Les deux semaines à venir sous forme de frise : chaque jour qui a un rendez-vous est
 * cliquable et filtre les cartes en dessous. « Tout voir » rend la liste complète.
 */
export function FriseJours({ evenements, aujourdhui }: { evenements: EvenementPublic[]; aujourdhui: string }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const debut = new Date(`${aujourdhui}T00:00:00Z`).getTime();
  const jours = Array.from({ length: 14 }, (_, i) => new Date(debut + i * JOUR));
  const parJour = new Map<string, number>();
  for (const e of evenements) parJour.set(cleJour(e.debut), (parJour.get(cleJour(e.debut)) ?? 0) + 1);
  const visibles = choisi ? evenements.filter((e) => cleJour(e.debut) === choisi) : evenements.slice(0, 6);
  const libelleChoisi = choisi ? fmtJourLong.format(new Date(`${choisi}T00:00:00Z`)) : null;

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Filtrer par jour, sur les deux prochaines semaines" className="-mx-5 overflow-x-auto px-5 pb-2 [scrollbar-width:thin]">
        <ol className="flex min-w-max gap-2">
          <li>
            <button
              type="button"
              onClick={() => setChoisi(null)}
              aria-pressed={choisi === null}
              className={`flex h-full flex-col items-center justify-center rounded-xl px-4 py-2 text-sm font-bold transition ${choisi === null ? "bg-bleu text-white shadow-md" : "bg-white text-encre ring-1 ring-trait hover:ring-bleu"}`}
            >
              Tout voir
            </button>
          </li>
          {jours.map((j, i) => {
            const cle = cleJour(j);
            const n = parJour.get(cle) ?? 0;
            const actif = choisi === cle;
            return (
              <li key={cle}>
                <button
                  type="button"
                  disabled={n === 0}
                  onClick={() => setChoisi(actif ? null : cle)}
                  aria-pressed={actif}
                  aria-label={`${fmtJourLong.format(j)} : ${n === 0 ? "aucun rendez-vous" : `${n} rendez-vous`}`}
                  className={`relative flex w-14 flex-col items-center rounded-xl py-2 leading-none transition ${
                    actif
                      ? "bg-terre text-white shadow-md"
                      : n > 0
                        ? "bg-white text-encre ring-1 ring-trait hover:-translate-y-0.5 hover:ring-terre"
                        : "text-gris/60"
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase">{i === 0 ? "auj." : fmtJourCourt.format(j).replace(".", "")}</span>
                  <span className="chiffre mt-1 text-xl">{j.getUTCDate()}</span>
                  <span aria-hidden className="mt-1.5 flex h-1.5 gap-0.5">
                    {Array.from({ length: Math.min(n, 3) }, (_, k) => (
                      <span key={k} className={`size-1.5 rounded-full ${actif ? "bg-white" : "bg-terre"}`} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <p aria-live="polite" className="text-sm text-gris first-letter:uppercase">
        {libelleChoisi
          ? `${libelleChoisi} : ${visibles.length} rendez-vous`
          : evenements.length > 6
            ? `Les 6 prochains rendez-vous sur ${evenements.length}`
            : null}
      </p>

      {visibles.length === 0 ? (
        <p className="text-gris">Aucun autre rendez-vous annoncé pour l&apos;instant.</p>
      ) : (
        <ul key={choisi ?? "tous"} className="apparition grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibles.map((e) => (
            <CarteEvenement key={e.id} e={e} />
          ))}
        </ul>
      )}
    </div>
  );
}
