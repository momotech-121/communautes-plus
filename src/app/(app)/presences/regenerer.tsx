"use client";

import { ActionConfirmee } from "@/components/action-confirmee";
import { actionRegenererCode } from "./actions";

export function RegenererCode() {
  return (
    <ActionConfirmee
      libelle="Régénérer le code"
      question="Les affiches déjà imprimées ne fonctionneront plus. Il faudra imprimer et afficher le nouveau code. Continuer ?"
      confirmer="Régénérer"
      variante="discret"
      action={actionRegenererCode}
    />
  );
}
