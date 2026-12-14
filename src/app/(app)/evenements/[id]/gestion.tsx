"use client";

import { useActionState, useRef, useState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte } from "@/components/formulaire";
import { tailleLisible, TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import {
  actionDeposerPiece,
  actionRouvrirEvenement,
  actionSupprimerEvenement,
  actionSupprimerPiece,
  actionValiderEvenement,
} from "../actions";

export function Valider({ id }: { id: string }) {
  return (
    <ActionConfirmee
      libelle="Valider le bilan"
      question="Valider ce bilan ? Il entrera dans les statistiques et le responsable ne pourra plus le modifier."
      confirmer="Valider"
      variante="primaire"
      action={() => actionValiderEvenement(id)}
    />
  );
}

export function Rouvrir({ id }: { id: string }) {
  return (
    <ActionConfirmee
      libelle="Rouvrir pour correction"
      question="Retirer la validation ? Le responsable pourra de nouveau corriger le bilan."
      confirmer="Rouvrir"
      variante="discret"
      action={() => actionRouvrirEvenement(id)}
    />
  );
}

export function SupprimerBrouillon({ id }: { id: string }) {
  return (
    <ActionConfirmee
      libelle="Supprimer le brouillon"
      question="Supprimer définitivement ce brouillon et ses pièces jointes ?"
      confirmer="Supprimer"
      variante="danger"
      action={() => actionSupprimerEvenement(id)}
    />
  );
}

export function SupprimerPiece({ id, nom }: { id: string; nom: string }) {
  return (
    <ActionConfirmee
      libelle="Retirer"
      question={`Supprimer « ${nom} » ?`}
      confirmer="Supprimer"
      variante="discret"
      action={() => actionSupprimerPiece(id)}
    />
  );
}

export function DepotPiece({ evenementId }: { evenementId: string }) {
  const [etat, action, enCours] = useActionState(actionDeposerPiece.bind(null, evenementId), null);
  const [nom, setNom] = useState<string | null>(null);
  const [tropLourd, setTropLourd] = useState(false);
  const champ = useRef<HTMLInputElement>(null);

  return (
    <form action={action} className="flex flex-col gap-3" onSubmit={() => setNom(null)}>
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed p-6 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6] ${
          nom ? "border-bleu bg-bleu-voile" : "border-trait hover:border-bleu"
        }`}
      >
        <input
          ref={champ}
          type="file"
          name="fichier"
          required
          accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setNom(f ? `${f.name} · ${tailleLisible(f.size)}` : null);
            setTropLourd(Boolean(f && f.size > TAILLE_MAX_FICHIER));
          }}
        />
        <span className="font-semibold text-bleu">{nom ?? "Choisir un fichier"}</span>
        <span className="text-xs text-gris">PDF, image, Word, Excel ou PowerPoint · 4 Mo au maximum</span>
      </label>
      {tropLourd && <Alerte type="erreur">Ce fichier dépasse 4 Mo.</Alerte>}
      {nom && !tropLourd && (
        <button type="submit" disabled={enCours} aria-busy={enCours} className="btn btn-secondaire self-start">
          {enCours ? "Envoi…" : "Ajouter la pièce jointe"}
        </button>
      )}
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      {etat?.ok && !nom && <Alerte type="succes">{etat.message}</Alerte>}
    </form>
  );
}
