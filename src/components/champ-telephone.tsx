"use client";

import { useId } from "react";
import { INDICATIF_AUTRE, INDICATIFS } from "@/lib/validation/presences";

/** Téléphone : indicatif du pays (Togo par défaut) et numéro national, normalisé côté serveur. */
export function ChampTelephone({ indicatif, telephone, erreur, aide }: { indicatif?: string; telephone?: string; erreur?: string; aide?: string }) {
  const id = useId();
  const idAide = `${id}-aide`;
  const idErreur = `${id}-erreur`;
  const decrit = [aide ? idAide : null, erreur ? idErreur : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="etiquette">
        Téléphone
        {aide && (
          <span id={idAide} className="aide">
            {aide}
          </span>
        )}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select name="indicatif" aria-label="Indicatif du pays" defaultValue={indicatif ?? "+228"} className="champ sm:w-48 sm:shrink-0">
          {INDICATIFS.map((i) => (
            <option key={i.code} value={i.code}>
              {i.code} {i.pays}
            </option>
          ))}
          <option value={INDICATIF_AUTRE}>Autre pays</option>
        </select>
        <input
          id={id}
          name="telephone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          maxLength={30}
          placeholder="90 12 34 56"
          defaultValue={telephone}
          className="champ min-w-0 sm:flex-1"
          aria-invalid={erreur ? true : undefined}
          aria-describedby={decrit}
        />
      </div>
      {erreur && (
        <p id={idErreur} className="erreur-champ">
          {erreur}
        </p>
      )}
    </div>
  );
}
