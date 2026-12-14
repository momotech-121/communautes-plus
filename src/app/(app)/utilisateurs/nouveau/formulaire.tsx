"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alerte, BoutonEnvoi, Champ } from "@/components/formulaire";
import { actionCreerUtilisateur } from "../actions";
import { MotDePasseTemporaire } from "../mot-de-passe-temporaire";

type Communaute = { id: string; nom: string };

export function FormulaireNouvelUtilisateur({ communautes }: { communautes: Communaute[] }) {
  const [cle, setCle] = useState(0);
  return <Formulaire key={cle} communautes={communautes} recommencer={() => setCle((c) => c + 1)} />;
}

function Formulaire({ communautes, recommencer }: { communautes: Communaute[]; recommencer: () => void }) {
  const [etat, action] = useActionState(actionCreerUtilisateur, null);
  const [role, setRole] = useState<"responsable" | "admin">("responsable");
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};

  if (etat?.ok && etat.donnees) {
    return (
      <div className="flex flex-col gap-6">
        <Alerte type="succes">Compte créé.</Alerte>
        <MotDePasseTemporaire email={etat.donnees.email} motDePasse={etat.donnees.motDePasseTemporaire} />
        <div className="flex flex-wrap gap-3">
          <Link href={`/utilisateurs/${etat.donnees.id}`} className="btn btn-primaire">
            Voir la fiche
          </Link>
          <button type="button" onClick={recommencer} className="btn btn-secondaire">
            Créer un autre compte
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      <Champ etiquette="Nom complet" name="nom" required autoComplete="off" erreur={erreurs.nom} />
      <Champ
        etiquette="Adresse e-mail professionnelle"
        name="email"
        type="email"
        required
        autoComplete="off"
        erreur={erreurs.email}
      />

      <fieldset>
        <legend className="etiquette">Rôle</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["responsable", "Responsable de communauté", "Voit et gère uniquement les communautés attribuées."],
              ["admin", "Administrateur", "Accès complet, conventions et journal d'audit compris."],
            ] as const
          ).map(([valeur, titre, detail]) => (
            <label
              key={valeur}
              className={`flex cursor-pointer gap-3 border-2 p-4 transition-colors ${
                role === valeur ? "border-bleu bg-bleu-voile" : "border-trait bg-papier hover:border-bleu/50"
              }`}
            >
              <input
                type="radio"
                name="role"
                value={valeur}
                checked={role === valeur}
                onChange={() => setRole(valeur)}
                className="mt-1 accent-[var(--color-bleu)]"
              />
              <span>
                <span className="block font-semibold">{titre}</span>
                <span className="block text-sm text-gris">{detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {role === "responsable" && (
        <fieldset className="apparition">
          <legend className="etiquette">Communautés attribuées</legend>
          <p className="aide -mt-1 mb-3">Facultatif : l&apos;attribution peut aussi se faire plus tard depuis la fiche.</p>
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
      )}

      <div className="flex flex-wrap gap-3 border-t border-trait pt-6">
        <BoutonEnvoi enCours="Création…">Créer le compte</BoutonEnvoi>
        <Link href="/utilisateurs" className="btn btn-discret">
          Annuler
        </Link>
      </div>
    </form>
  );
}
