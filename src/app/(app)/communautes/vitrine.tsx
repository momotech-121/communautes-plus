"use client";

import { useActionState } from "react";
import { Alerte, BoutonEnvoi } from "@/components/formulaire";
import { actionVitrine } from "./actions";

/** Panneau de l'administrateur, affiché seulement quand la base contient la démonstration. */
export function RemiseEnVitrine() {
  const [etat, action] = useActionState(actionVitrine, null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-dashed border-trait bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-2xl">
        <p className="font-bold">Données de démonstration</p>
        <p className="text-sm text-gris">
          Publie les communautés et événements fictifs « Démo », les place sur la carte et complète l&apos;agenda public des six prochaines
          semaines. Les communautés réelles ne sont pas touchées, et rien n&apos;est créé deux fois.
        </p>
        {etat && (
          <div className="mt-3">
            <Alerte type={etat.ok ? "succes" : "erreur"}>{etat.message}</Alerte>
          </div>
        )}
      </div>
      <BoutonEnvoi variante="secondaire" enCours="Mise à jour…">
        Remplir la vitrine
      </BoutonEnvoi>
    </form>
  );
}
