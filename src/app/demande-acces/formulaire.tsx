"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Alerte, BoutonEnvoi, Champ } from "@/components/formulaire";
import { actionDemanderAcces } from "./actions";

export function FormulaireDemandeAcces() {
  // React vide le formulaire après chaque envoi : la saisie est gardée pour qu'une erreur
  // ne fasse pas tout retaper (les valeurs par défaut servent au rétablissement).
  const [saisie, setSaisie] = useState<Record<string, string>>({});
  const [etat, action] = useActionState(async (precedent: Parameters<typeof actionDemanderAcces>[0], fd: FormData) => {
    setSaisie(Object.fromEntries([...fd.entries()].filter((e): e is [string, string] => typeof e[1] === "string")));
    return actionDemanderAcces(precedent, fd);
  }, null);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  const idMessage = useId();
  const idConsentement = useId();

  if (etat?.ok) {
    return (
      <div className="flex flex-col gap-6">
        <Alerte type="succes">{etat.message}</Alerte>
        <p className="text-gris">
          Aucun compte n&apos;est créé tant que l&apos;Institut n&apos;a pas validé la demande. Inutile de la renvoyer.
        </p>
        <Link href="/connexion" className="btn btn-secondaire self-start">
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      <Champ etiquette="Nom complet" name="nom" required autoComplete="name" maxLength={120} defaultValue={saisie.nom} erreur={erreurs.nom} />
      <Champ
        etiquette="Adresse e-mail"
        aide="Celle qui servira d'identifiant."
        name="email"
        type="email"
        required
        autoComplete="email"
        maxLength={254}
        defaultValue={saisie.email}
        erreur={erreurs.email}
      />
      <Champ
        etiquette="Communauté représentée"
        name="communaute"
        required
        maxLength={120}
        placeholder="Par exemple : Club Python de Lomé"
        defaultValue={saisie.communaute}
        erreur={erreurs.communaute}
      />
      <Champ
        etiquette="Votre rôle dans la communauté"
        aide="Facultatif."
        name="role"
        maxLength={80}
        placeholder="Coordinatrice, fondateur, trésorier…"
        defaultValue={saisie.role}
        erreur={erreurs.role}
      />
      <div>
        <label htmlFor={idMessage} className="etiquette">
          Message pour l&apos;Institut
          <span className="aide">Facultatif. Activités, effectif, lien avec l&apos;Institut.</span>
        </label>
        <textarea
          id={idMessage}
          name="message"
          rows={4}
          maxLength={1000}
          defaultValue={saisie.message}
          className="champ"
          aria-invalid={erreurs.message ? true : undefined}
        />
        {erreurs.message && <p className="erreur-champ">{erreurs.message}</p>}
      </div>

      {/* Piège à robots : masqué aux personnes et aux lecteurs d'écran, jamais rempli par un humain. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web
          <input type="text" name="site_web" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <div>
        <label htmlFor={idConsentement} className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            id={idConsentement}
            type="checkbox"
            name="consentement"
            value="oui"
            defaultChecked={saisie.consentement === "oui"}
            required
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-bleu)]"
            aria-invalid={erreurs.consentement ? true : undefined}
          />
          <span>
            J&apos;accepte que l&apos;Institut français du Togo utilise ces informations pour examiner ma demande. Elles ne
            servent à rien d&apos;autre ; en cas de refus, le message est effacé.
          </span>
        </label>
        {erreurs.consentement && <p className="erreur-champ">{erreurs.consentement}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-trait pt-5">
        <BoutonEnvoi enCours="Envoi…">Envoyer la demande</BoutonEnvoi>
        <Link href="/connexion" className="lien text-sm">
          J&apos;ai déjà un compte
        </Link>
      </div>
    </form>
  );
}
