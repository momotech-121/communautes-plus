"use client";

import { useActionState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte, BoutonEnvoi } from "@/components/formulaire";
import {
  actionAjouterResponsable,
  actionArchiverCommunaute,
  actionRestaurerCommunaute,
  actionRetirerResponsable,
} from "../actions";

export function ControleArchivage({ id, nom, archivee }: { id: string; nom: string; archivee: boolean }) {
  return archivee ? (
    <ActionConfirmee libelle="Restaurer la communauté" variante="primaire" action={() => actionRestaurerCommunaute(id)} />
  ) : (
    <ActionConfirmee
      libelle="Archiver"
      question={`Archiver « ${nom} » ? Elle disparaît du répertoire et ses responsables perdent l'accès. L'historique est conservé et la communauté peut être restaurée.`}
      confirmer="Archiver"
      variante="danger"
      action={() => actionArchiverCommunaute(id)}
    />
  );
}

export function AjoutResponsable({ communauteId, candidats }: { communauteId: string; candidats: { id: string; nom: string; email: string }[] }) {
  const [etat, action] = useActionState(actionAjouterResponsable.bind(null, communauteId), null);
  if (candidats.length === 0) {
    return <p className="text-sm text-gris">Aucun autre compte responsable actif à attribuer. Créez-en un depuis « Utilisateurs ».</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="userId" className="etiquette">
            Attribuer un responsable
          </label>
          <select id="userId" name="userId" required defaultValue="" className="champ">
            <option value="" disabled>
              Choisir un compte…
            </option>
            {candidats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom} ({c.email})
              </option>
            ))}
          </select>
        </div>
        <BoutonEnvoi variante="secondaire" enCours="Attribution…">
          Attribuer
        </BoutonEnvoi>
      </div>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      {etat?.ok && <Alerte type="succes">{etat.message}</Alerte>}
    </form>
  );
}

export function RetraitResponsable({ communauteId, userId, nom }: { communauteId: string; userId: string; nom: string }) {
  return (
    <ActionConfirmee
      libelle="Retirer"
      question={`Retirer ${nom} ? Cette personne ne verra plus la communauté.`}
      confirmer="Retirer"
      variante="discret"
      action={() => actionRetirerResponsable(communauteId, userId)}
    />
  );
}
