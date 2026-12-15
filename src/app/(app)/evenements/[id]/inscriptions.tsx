"use client";

import { useActionState, useId, useState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte } from "@/components/formulaire";
import { actionReglerInscriptions, actionRetirerInscription } from "../../inscriptions-actions";

type Inscrit = { id: string; nom: string; email: string; jeune: boolean };
type Props = {
  evenementId: string;
  liste: Inscrit[];
  ouvertes: boolean;
  capacite: number | null;
  publie: boolean;
  gerer: boolean;
  ouvrable: boolean;
};

export function GestionInscriptions({ evenementId, liste, ouvertes, capacite, publie, gerer, ouvrable }: Props) {
  const [etat, action, enCours] = useActionState(actionReglerInscriptions.bind(null, evenementId), null);
  const [ouvrir, setOuvrir] = useState(ouvertes);
  const idCapacite = useId();
  const jeunes = liste.filter((i) => i.jeune).length;

  return (
    <section id="inscriptions" className="carte flex flex-col gap-4 p-6" aria-labelledby="titre-inscriptions">
      <h2 id="titre-inscriptions" className="surtitre text-gris">
        Inscriptions du public ({liste.length}
        {capacite ? ` / ${capacite}` : ""})
      </h2>
      <p className="text-sm text-gris">
        {ouvertes
          ? publie
            ? "Ouvertes : le formulaire est sur la page publique de l'événement jusqu'à son début."
            : "Ouvertes, mais l'événement n'est pas publié : personne ne peut encore s'inscrire."
          : "Fermées. Ouvrez-les pour qu'un visiteur puisse s'inscrire depuis l'espace public."}
      </p>

      {gerer && (
        <form action={action} className="flex flex-wrap items-end gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              name="ouvertes"
              value="oui"
              checked={ouvrir}
              disabled={!ouvrable && !ouvrir}
              onChange={(e) => setOuvrir(e.target.checked)}
              className="size-4 accent-[var(--color-bleu)]"
            />
            Inscriptions ouvertes
          </label>
          <div>
            <label htmlFor={idCapacite} className="etiquette">
              Places <span className="aide">Vide : sans limite.</span>
            </label>
            <input id={idCapacite} name="capacite" type="number" min={1} max={5000} defaultValue={capacite ?? ""} className="champ w-28" />
          </div>
          <button type="submit" className="btn btn-secondaire" disabled={enCours} aria-busy={enCours}>
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </form>
      )}
      {etat && !etat.ok && <Alerte type="erreur">{etat.champs?.capacite ?? etat.message}</Alerte>}
      {etat?.ok && <Alerte type="succes">{etat.message}</Alerte>}

      {liste.length > 0 && (
        <>
          <p className="text-sm">
            {liste.length} inscrit(s), dont <span className="font-semibold">{jeunes} de moins de 25 ans</span>.
          </p>
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-bleu">Voir la liste</summary>
            <ul className="mt-3 max-h-80 divide-y divide-trait overflow-y-auto">
              {liste.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block">{i.nom}</span>
                    <span className="block truncate text-xs text-gris">
                      {i.email} · {i.jeune ? "moins de 25 ans" : "25 ans ou plus"}
                    </span>
                  </span>
                  {gerer && (
                    <ActionConfirmee
                      libelle="Retirer"
                      question={`Retirer l'inscription de « ${i.nom} » ?`}
                      confirmer="Retirer"
                      variante="discret"
                      action={() => actionRetirerInscription(i.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </details>
          {gerer && (
            <a href={`/api/evenements/${evenementId}/inscriptions`} className="btn btn-secondaire self-start" download>
              Exporter la liste (CSV)
            </a>
          )}
        </>
      )}
    </section>
  );
}
