"use client";

import Link from "next/link";
import { useState, type ButtonHTMLAttributes } from "react";
import { CarteEvenement, type EvenementPublic } from "./elements";

const JOUR = 24 * 60 * 60 * 1000;
const SEMAINE = 7 * JOUR;
const NB_JOURS = 14;
const SEMAINES_MAX = 52;
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtJourMois = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const cleJour = (d: Date) => d.toISOString().slice(0, 10);
const dateDe = (cle: string) => new Date(`${cle}T00:00:00Z`);

function Fleche({ sens, ...props }: { sens: "avant" | "apres" } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-encre ring-1 ring-trait transition hover:ring-bleu disabled:bg-transparent disabled:opacity-30 disabled:hover:ring-trait"
      {...props}
    >
      <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={sens === "avant" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"} />
      </svg>
    </button>
  );
}

/**
 * Frise de deux semaines, qui avance ou recule d'une semaine avec les flèches. Chaque jour
 * se choisit et filtre les cartes en dessous ; un point par rendez-vous signale les jours
 * occupés. Si les deux semaines affichées sont vides, un bouton mène au prochain rendez-vous.
 *
 * `tous` : les rendez-vous à venir chargés, y compris celui mis en avant en haut de la page.
 * `liste` : ce que montre « Tout voir ». `complet` : faux s'il en existe d'autres, plus
 * lointains, que la page n'a pas chargés (ils restent dans l'agenda complet).
 */
export function FriseJours({ tous, liste, aujourdhui, complet }: { tous: EvenementPublic[]; liste: EvenementPublic[]; aujourdhui: string; complet: boolean }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const [decalage, setDecalage] = useState(0);
  const origine = dateDe(aujourdhui).getTime();

  const parJour = new Map<string, number>();
  for (const e of tous) parJour.set(cleJour(e.debut), (parJour.get(cleJour(e.debut)) ?? 0) + 1);
  const semaineDe = (cle: string) => Math.max(0, Math.floor((dateDe(cle).getTime() - origine) / SEMAINE));
  const dernier = tous.length > 0 ? cleJour(tous[tous.length - 1]!.debut) : aujourdhui;
  // On peut avancer jusqu'à faire apparaître le dernier rendez-vous chargé.
  const decalageMax = Math.min(SEMAINES_MAX, Math.max(0, semaineDe(dernier) - 1));

  const debut = origine + decalage * SEMAINE;
  const jours = Array.from({ length: NB_JOURS }, (_, i) => new Date(debut + i * JOUR));
  const cles = new Set(jours.map(cleJour));
  const fenetreVide = !jours.some((j) => parJour.has(cleJour(j)));
  const prochainApres = tous.find((e) => cleJour(e.debut) > cleJour(jours[NB_JOURS - 1]!));

  const visibles = choisi ? tous.filter((e) => cleJour(e.debut) === choisi) : liste.slice(0, 6);
  const suivant = choisi ? tous.find((e) => cleJour(e.debut) > choisi) : undefined;

  const deplacer = (n: number) => {
    setDecalage((d) => Math.min(decalageMax, Math.max(0, d + n)));
    setChoisi(null);
  };
  const allerA = (cle: string) => {
    setDecalage(Math.min(decalageMax, semaineDe(cle)));
    setChoisi(cle);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Période affichée et flèches au-dessus de la frise : les jours gardent toute la largeur. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm font-semibold text-encre">
          Du {fmtJourMois.format(jours[0]!)} au {fmtJourMois.format(jours[NB_JOURS - 1]!)}
          {fenetreVide && prochainApres && (
            <>
              {" · "}
              <button type="button" className="lien" onClick={() => allerA(cleJour(prochainApres.debut))}>
                prochain rendez-vous le {fmtJourMois.format(prochainApres.debut)} →
              </button>
            </>
          )}
        </p>
        <div className="flex gap-2">
          <Fleche sens="avant" aria-label="Reculer d'une semaine" disabled={decalage === 0} onClick={() => deplacer(-1)} />
          <Fleche sens="apres" aria-label="Avancer d'une semaine" disabled={decalage >= decalageMax} onClick={() => deplacer(1)} />
        </div>
      </div>

      <div role="group" aria-label="Filtrer par jour" className="-mx-5 overflow-x-auto px-5 pb-2 [scrollbar-width:thin]">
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
            // Le mois s'écrit sous le premier jour affiché et sous chaque 1er du mois.
            const mois = i === 0 || j.getUTCDate() === 1;
            return (
              <li key={cle}>
                <button
                  type="button"
                  onClick={() => setChoisi(actif ? null : cle)}
                  aria-pressed={actif}
                  aria-label={`${fmtJourLong.format(j)} : ${n === 0 ? "aucun rendez-vous" : `${n} rendez-vous`}`}
                  className={`relative flex w-14 flex-col items-center rounded-xl py-2 leading-none transition hover:-translate-y-0.5 ${
                    actif
                      ? "bg-terre text-white shadow-md"
                      : n > 0
                        ? "bg-white text-encre ring-1 ring-trait hover:ring-terre"
                        : "text-gris hover:bg-white hover:ring-1 hover:ring-trait"
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase">{cle === aujourdhui ? "auj." : fmtJourCourt.format(j).replace(".", "")}</span>
                  <span className="chiffre mt-1 text-xl">{j.getUTCDate()}</span>
                  <span aria-hidden className={`mt-1 h-3 text-[10px] font-semibold uppercase ${mois ? "" : "invisible"}`}>
                    {fmtMois.format(j).replace(".", "")}
                  </span>
                  <span aria-hidden className="mt-1 flex h-1.5 gap-0.5">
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
        {choisi
          ? `${fmtJourLong.format(dateDe(choisi))} : ${visibles.length === 0 ? "aucun rendez-vous" : `${visibles.length} rendez-vous`}`
          : liste.length > 6
            ? `Les 6 prochains rendez-vous sur ${liste.length}`
            : null}
      </p>

      {visibles.length === 0 ? (
        choisi ? (
          <p className="text-gris">
            Rien de prévu ce jour-là.{" "}
            {suivant ? (
              <>
                Prochain rendez-vous :{" "}
                <button
                  type="button"
                  className="lien"
                  onClick={() => {
                    const c = cleJour(suivant.debut);
                    // Jour déjà affiché : on le choisit ; sinon la frise avance jusqu'à lui.
                    if (cles.has(c)) setChoisi(c);
                    else allerA(c);
                  }}
                >
                  {suivant.titre}, {fmtJourLong.format(dateDe(cleJour(suivant.debut)))}
                </button>
                .
              </>
            ) : complet ? (
              "Aucun autre rendez-vous annoncé ensuite pour l'instant."
            ) : (
              <Link href="/public/agenda" className="lien">
                Voir la suite dans l&apos;agenda complet.
              </Link>
            )}
          </p>
        ) : (
          <p className="text-gris">Pas d&apos;autre rendez-vous annoncé après celui-ci pour l&apos;instant.</p>
        )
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
