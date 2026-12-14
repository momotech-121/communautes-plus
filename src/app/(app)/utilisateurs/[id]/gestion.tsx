"use client";

import { useActionState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte, BoutonEnvoi } from "@/components/formulaire";
import type { StatutUtilisateur } from "@/lib/constantes";
import { actionAttribuer, actionChangerStatut, actionReinitialiserMotDePasse, actionRetirer } from "../actions";
import { MotDePasseTemporaire } from "../mot-de-passe-temporaire";

export function ControleStatut({ id, statut, nom }: { id: string; statut: StatutUtilisateur; nom: string }) {
  return statut === "actif" ? (
    <ActionConfirmee
      libelle="Désactiver le compte"
      question={`Désactiver le compte de ${nom} ? Ses sessions ouvertes seront fermées immédiatement.`}
      confirmer="Désactiver"
      variante="danger"
      action={() => actionChangerStatut(id, "desactive")}
    />
  ) : (
    <ActionConfirmee libelle="Réactiver le compte" variante="primaire" action={() => actionChangerStatut(id, "actif")} />
  );
}

export function ControleMotDePasse({ id, nom }: { id: string; nom: string }) {
  return (
    <ActionConfirmee
      libelle="Réinitialiser le mot de passe"
      question={`Générer un nouveau mot de passe temporaire pour ${nom} ? L'ancien ne fonctionnera plus.`}
      confirmer="Générer"
      action={() => actionReinitialiserMotDePasse(id)}
      apresSucces={(d) => d && <MotDePasseTemporaire motDePasse={d.motDePasseTemporaire} />}
    />
  );
}

export function FormulaireAttribution({ userId, disponibles }: { userId: string; disponibles: { id: string; nom: string }[] }) {
  const [etat, action] = useActionState(actionAttribuer.bind(null, userId), null);
  if (disponibles.length === 0) {
    return <p className="text-sm text-gris">Toutes les communautés actives sont déjà attribuées à cette personne.</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="communauteId" className="etiquette">
            Ajouter une communauté
          </label>
          <select id="communauteId" name="communauteId" required className="champ" defaultValue="">
            <option value="" disabled>
              Choisir…
            </option>
            {disponibles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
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

export function BoutonRetrait({ userId, communauteId, nom }: { userId: string; communauteId: string; nom: string }) {
  return (
    <ActionConfirmee
      libelle="Retirer"
      question={`Retirer l'accès à « ${nom} » ? La personne ne verra plus cette communauté.`}
      confirmer="Retirer"
      variante="discret"
      action={() => actionRetirer(userId, communauteId)}
    />
  );
}
