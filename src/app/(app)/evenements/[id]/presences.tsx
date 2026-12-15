"use client";

import { ActionConfirmee } from "@/components/action-confirmee";
import { actionReporterPresences, actionRetirerPresence } from "../../presences/actions";

export function RetirerPresence({ id, nom }: { id: string; nom: string }) {
  return (
    <ActionConfirmee
      libelle="Retirer"
      question={`Retirer la présence de « ${nom} » ?`}
      confirmer="Retirer"
      variante="discret"
      action={() => actionRetirerPresence(id)}
    />
  );
}

export function ReporterPresences({ id, total, jeunes }: { id: string; total: number; jeunes: number }) {
  return (
    <ActionConfirmee
      libelle="Reporter dans le bilan"
      question={`Remplacer les chiffres du bilan par ${total} participant(s), dont ${jeunes} jeune(s) ?`}
      confirmer="Reporter"
      variante="secondaire"
      action={() => actionReporterPresences(id)}
    />
  );
}
