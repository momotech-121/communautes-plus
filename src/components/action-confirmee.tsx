"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { EtatAction } from "@/server/action";
import { Alerte } from "./formulaire";

type Props<T> = {
  libelle: string;
  /** Texte de la question de confirmation. Sans texte, l'action part directement. */
  question?: string;
  confirmer?: string;
  variante?: "primaire" | "secondaire" | "danger" | "discret";
  action: () => Promise<EtatAction<T>>;
  apresSucces?: (donnees: T | undefined) => ReactNode;
};

/** Bouton d'action sensible en deux temps : on clique, on confirme, le serveur tranche. */
export function ActionConfirmee<T>({ libelle, question, confirmer = "Confirmer", variante = "secondaire", action, apresSucces }: Props<T>) {
  const [demande, setDemande] = useState(false);
  const [etat, setEtat] = useState<EtatAction<T>>(null);
  const [enCours, demarrer] = useTransition();

  const lancer = () =>
    demarrer(async () => {
      const r = await action();
      setEtat(r);
      setDemande(false);
    });

  return (
    <div className="flex flex-col gap-3">
      {!demande ? (
        <button
          type="button"
          className={`btn btn-${variante} self-start`}
          disabled={enCours}
          onClick={() => (question ? setDemande(true) : lancer())}
        >
          {enCours ? "Traitement…" : libelle}
        </button>
      ) : (
        <div className="rounded-xl apparition flex flex-col gap-3 border-l-4 border-ocre bg-ocre-voile p-4" role="group" aria-label="Confirmation">
          <p className="text-sm font-medium">{question}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`btn btn-${variante === "danger" ? "danger" : "primaire"} min-h-10`} disabled={enCours} onClick={lancer} autoFocus>
              {enCours ? "Traitement…" : confirmer}
            </button>
            <button type="button" className="btn btn-discret min-h-10" disabled={enCours} onClick={() => setDemande(false)}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      {etat?.ok && (apresSucces ? apresSucces(etat.donnees) : etat.message && <Alerte type="succes">{etat.message}</Alerte>)}
    </div>
  );
}
