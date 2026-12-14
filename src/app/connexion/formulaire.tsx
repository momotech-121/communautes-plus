"use client";

import { useActionState, useRef } from "react";
import { Alerte, BoutonEnvoi, Champ, ChampMotDePasse } from "@/components/formulaire";
import { actionConnexion } from "./actions";

type CompteDemo = { email: string; libelle: string };

export function FormulaireConnexion({ suite, comptesDemo }: { suite: string; comptesDemo: CompteDemo[] }) {
  const [etat, action] = useActionState(actionConnexion, null);
  const champEmail = useRef<HTMLInputElement>(null);

  function remplir(email: string) {
    if (!champEmail.current) return;
    champEmail.current.value = email;
    const mdp = champEmail.current.form?.elements.namedItem("motDePasse");
    if (mdp instanceof HTMLInputElement) mdp.focus();
  }

  return (
    <div className="flex flex-col gap-8">
      <form action={action} className="flex flex-col gap-5" noValidate>
        {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
        <input type="hidden" name="suite" value={suite} />
        <Champ
          ref={champEmail}
          etiquette="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
        />
        <ChampMotDePasse etiquette="Mot de passe" name="motDePasse" autoComplete="current-password" required />
        <BoutonEnvoi enCours="Connexion…" className="mt-2 w-full sm:w-auto sm:self-start">
          Se connecter
        </BoutonEnvoi>
      </form>

      {comptesDemo.length > 0 && (
        <section aria-labelledby="titre-demo" className="border-t border-trait pt-6">
          <h2 id="titre-demo" className="surtitre text-gris">
            Comptes de démonstration
          </h2>
          <p className="mt-1 text-sm text-gris">
            Données fictives. Le mot de passe figure dans le README du dépôt.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {comptesDemo.map((c) => (
              <li key={c.email}>
                <button type="button" onClick={() => remplir(c.email)} className="btn btn-secondaire min-h-9 px-3 text-sm">
                  {c.libelle}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
