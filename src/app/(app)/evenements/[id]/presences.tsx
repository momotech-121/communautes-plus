"use client";

import { ActionConfirmee } from "@/components/action-confirmee";
import { actionReporterPresences } from "../../presences/actions";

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
