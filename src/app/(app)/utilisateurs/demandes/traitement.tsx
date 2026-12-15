"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte, BoutonEnvoi, Champ } from "@/components/formulaire";
import { MotDePasseTemporaire } from "../mot-de-passe-temporaire";
import { actionAccepterDemande, actionRefuserDemande } from "./actions";

type Communaute = { id: string; nom: string };

export function TraitementDemande({ id, nom, communautes }: { id: string; nom: string; communautes: Communaute[] }) {
  const [etat, action] = useActionState(actionAccepterDemande.bind(null, id), null);
  const [ouvert, setOuvert] = useState(false);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};

  // Après acceptation, le mot de passe temporaire s'affiche ici, une seule fois.
  if (etat?.ok && etat.donnees) {
    return (
      <div className="flex flex-col gap-4">
        <Alerte type="succes">{etat.message}</Alerte>
        <MotDePasseTemporaire email={etat.donnees.email} motDePasse={etat.donnees.motDePasseTemporaire} />
        <div className="flex flex-wrap gap-3">
          <Link href={`/utilisateurs/${etat.donnees.id}`} className="btn btn-secondaire">
            Voir la fiche du compte
          </Link>
          <Link href="/utilisateurs/demandes" className="btn btn-discret">
            Retour à la file
          </Link>
        </div>
      </div>
    );
  }

  if (!ouvert) {
    return (
      <div className="flex flex-wrap items-start gap-3">
        <button type="button" className="btn btn-primaire" onClick={() => setOuvert(true)}>
          Accepter…
        </button>
        <ActionConfirmee
          libelle="Refuser"
          question={`Refuser la demande de ${nom} ? Aucun compte ne sera créé et son message sera effacé.`}
          confirmer="Refuser la demande"
          variante="danger"
          action={() => actionRefuserDemande(id)}
        />
      </div>
    );
  }

  return (
    <form action={action} className="apparition flex flex-col gap-5 border-t border-trait pt-5" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      <Champ
        etiquette="Nom du compte"
        aide="Corrigez l'orthographe si besoin."
        name="nom"
        defaultValue={nom}
        required
        maxLength={120}
        erreur={erreurs.nom}
      />
      <fieldset>
        <legend className="etiquette">Communautés attribuées</legend>
        <p className="aide -mt-1 mb-3">
          Le compte ne verra que ces communautés. Si la sienne n&apos;existe pas encore, créez-la d&apos;abord, ou attribuez-la
          plus tard depuis la fiche du compte.
        </p>
        {communautes.length === 0 ? (
          <p className="text-sm text-gris">Aucune communauté active pour le moment.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {communautes.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-3 border border-trait bg-papier px-3 py-2 hover:border-bleu">
                <input type="checkbox" name="communauteIds" value={c.id} className="size-4 accent-[var(--color-bleu)]" />
                <span className="text-sm">{c.nom}</span>
              </label>
            ))}
          </div>
        )}
        {erreurs.communauteIds && <p className="erreur-champ">{erreurs.communauteIds}</p>}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <BoutonEnvoi enCours="Création…">Créer le compte responsable</BoutonEnvoi>
        <button type="button" className="btn btn-discret" onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}
