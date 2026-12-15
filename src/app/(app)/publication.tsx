"use client";

import { ActionConfirmee } from "@/components/action-confirmee";
import { actionPublierCommunaute, actionPublierEvenement } from "./publication-actions";

type Props = { id: string; publie: boolean; type: "communaute" | "evenement" };

const TEXTES = {
  communaute: {
    publier: "Publier la fiche ? La présentation, les domaines et le lieu deviendront visibles de tous. Les contacts, l'effectif et les conventions restent privés.",
    retirer: "Retirer la fiche de l'espace public ?",
  },
  evenement: {
    publier: "Publier l'événement dans l'agenda public ? Le titre, la description, la date et le lieu deviendront visibles de tous. Les chiffres, le compte rendu et les présences restent privés.",
    retirer: "Retirer l'événement de l'agenda public ?",
  },
};

/** Bascule de publication dans l'espace public, contrôlée côté serveur. */
export function BasculePublication({ id, publie, type }: Props) {
  const action = type === "communaute" ? actionPublierCommunaute : actionPublierEvenement;
  return (
    <ActionConfirmee
      libelle={publie ? "Retirer du public" : "Publier"}
      question={publie ? TEXTES[type].retirer : TEXTES[type].publier}
      confirmer={publie ? "Retirer" : "Publier"}
      variante={publie ? "discret" : "secondaire"}
      action={() => action(id, !publie)}
    />
  );
}
