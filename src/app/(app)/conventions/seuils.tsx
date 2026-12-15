"use client";

import { useActionState, useState } from "react";
import { Alerte, BoutonEnvoi } from "@/components/formulaire";
import { actionSeuils } from "./actions";

/** Réglage des alertes d'expiration : de un à cinq seuils, en jours. */
export function ReglageSeuils({ seuils }: { seuils: number[] }) {
  const [etat, action] = useActionState(actionSeuils, null);
  const [liste, setListe] = useState(seuils.map(String));

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-gris">Une convention active entre en « expire bientôt » au premier seuil, puis change de niveau à chacun des suivants.</p>
      <div className="flex flex-wrap items-end gap-2">
        {liste.map((v, i) => (
          <div key={i} className="flex items-end">
            <label className="sr-only" htmlFor={`seuil-${i}`}>
              Seuil {i + 1} en jours
            </label>
            <input
              id={`seuil-${i}`}
              name="seuil"
              type="number"
              min={1}
              max={365}
              required
              inputMode="numeric"
              value={v}
              onChange={(e) => setListe((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
              className="champ w-20 text-center"
            />
            {liste.length > 1 && (
              <button
                type="button"
                onClick={() => setListe((l) => l.filter((_, j) => j !== i))}
                className="grid size-11 place-items-center text-gris hover:text-terre"
                aria-label={`Retirer le seuil ${v || i + 1}`}
              >
                ×
              </button>
            )}
          </div>
        ))}
        {liste.length < 5 && (
          <button type="button" onClick={() => setListe((l) => [...l, ""])} className="btn btn-discret">
            Ajouter
          </button>
        )}
      </div>
      <BoutonEnvoi variante="secondaire" enCours="Enregistrement…">
        Enregistrer les seuils
      </BoutonEnvoi>
      {etat && !etat.ok && <Alerte type="erreur">{etat.champs ? Object.values(etat.champs)[0] : etat.message}</Alerte>}
      {etat?.ok && <Alerte type="succes">{etat.message}</Alerte>}
    </form>
  );
}
