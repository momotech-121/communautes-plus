"use client";

import { useActionState, useState } from "react";
import { Alerte, BoutonEnvoi, ChampMotDePasse } from "@/components/formulaire";
import { actionChangerMotDePasse } from "../actions-session";

const REGLES = [
  { test: (v: string) => v.length >= 12, libelle: "12 caractères au moins" },
  { test: (v: string) => /[a-zA-Z]/.test(v), libelle: "une lettre" },
  { test: (v: string) => /[0-9]/.test(v), libelle: "un chiffre" },
];

export function FormulaireMotDePasse() {
  const [etat, action] = useActionState(actionChangerMotDePasse, null);
  const [nouveau, setNouveau] = useState("");
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      <ChampMotDePasse etiquette="Mot de passe actuel" name="actuel" autoComplete="current-password" required erreur={erreurs.actuel} />
      <div>
        <ChampMotDePasse
          etiquette="Nouveau mot de passe"
          name="nouveau"
          autoComplete="new-password"
          required
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          erreur={erreurs.nouveau}
        />
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Règles du mot de passe">
          {REGLES.map((r) => {
            const ok = r.test(nouveau);
            return (
              <li key={r.libelle} className={ok ? "text-vert" : "text-gris"}>
                <span aria-hidden>{ok ? "✓ " : "○ "}</span>
                {r.libelle}
                <span className="sr-only">{ok ? " : respecté" : " : manquant"}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <ChampMotDePasse
        etiquette="Confirmer le nouveau mot de passe"
        name="confirmation"
        autoComplete="new-password"
        required
        erreur={erreurs.confirmation}
      />
      <BoutonEnvoi enCours="Enregistrement…" className="mt-2 sm:self-start">
        Enregistrer le mot de passe
      </BoutonEnvoi>
    </form>
  );
}
