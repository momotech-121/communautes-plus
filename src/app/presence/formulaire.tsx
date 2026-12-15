"use client";

import { useActionState, useId, useState } from "react";
import { Alerte, BoutonEnvoi, Champ } from "@/components/formulaire";
import { INDICATIF_AUTRE, INDICATIFS } from "@/lib/validation/presences";
import type { EtatAction } from "@/server/action";

type Evenement = { id: string; titre: string; communaute: string; horaire: string; lieu: string | null };
type Action = (precedent: EtatAction<string>, fd: FormData) => Promise<EtatAction<string>>;

export function FormulairePresence({ evenements, action }: { evenements: Evenement[]; action: Action }) {
  // React vide le formulaire après l'envoi : la saisie est gardée pour corriger une erreur.
  const [saisie, setSaisie] = useState<Record<string, string>>({});
  const [cle, setCle] = useState(0);
  const [etat, envoyer] = useActionState<EtatAction<string>, FormData>(async (precedent, fd) => {
    setSaisie(Object.fromEntries([...fd.entries()].filter((e): e is [string, string] => typeof e[1] === "string")));
    return action(precedent, fd);
  }, null);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  const idConsentement = useId();
  const idTelephone = useId();
  const seul = evenements.length === 1 ? evenements[0]!.id : undefined;

  if (etat?.ok && cle === 0) {
    return (
      <div className="flex flex-col gap-5">
        <Alerte type="succes">{etat.message}</Alerte>
        {etat.donnees && <p className="text-lg font-semibold">{etat.donnees}</p>}
        <button
          type="button"
          className="btn btn-secondaire self-start"
          onClick={() => {
            setSaisie({ evenementId: saisie.evenementId ?? "" });
            setCle(1);
          }}
        >
          Déclarer une autre personne
        </button>
      </div>
    );
  }

  return (
    <form
      key={cle}
      action={(fd) => {
        setCle(0);
        envoyer(fd);
      }}
      className="flex flex-col gap-6"
      noValidate
    >
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}

      <fieldset>
        <legend className="etiquette">Événement auquel vous assistez</legend>
        <div className="mt-2 flex flex-col gap-2">
          {evenements.map((e) => (
            <label key={e.id} className="flex cursor-pointer items-start gap-3 border border-trait p-4 has-checked:border-bleu has-checked:bg-bleu-voile">
              <input
                type="radio"
                name="evenementId"
                value={e.id}
                defaultChecked={(saisie.evenementId ?? seul) === e.id}
                required
                className="mt-1 size-4 shrink-0 accent-[var(--color-bleu)]"
              />
              <span>
                <span className="block font-semibold">{e.titre}</span>
                <span className="block text-sm text-gris">
                  {e.communaute} · {e.horaire}
                  {e.lieu ? ` · ${e.lieu}` : ""}
                </span>
              </span>
            </label>
          ))}
        </div>
        {erreurs.evenementId && <p className="erreur-champ">{erreurs.evenementId}</p>}
      </fieldset>

      <Champ etiquette="Nom complet" name="nom" required autoComplete="name" maxLength={120} defaultValue={saisie.nom} erreur={erreurs.nom} />

      <fieldset>
        <legend className="etiquette">Tranche d&apos;âge</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { v: "jeune", l: "Moins de 25 ans" },
            { v: "adulte", l: "25 ans ou plus" },
          ].map((o) => (
            <label key={o.v} className="flex cursor-pointer items-center gap-3 border border-trait p-4 has-checked:border-bleu has-checked:bg-bleu-voile">
              <input
                type="radio"
                name="tranche"
                value={o.v}
                defaultChecked={saisie.tranche === o.v}
                required
                className="size-4 shrink-0 accent-[var(--color-bleu)]"
              />
              <span className="font-semibold">{o.l}</span>
            </label>
          ))}
        </div>
        {erreurs.tranche && <p className="erreur-champ">{erreurs.tranche}</p>}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="etiquette">
          Vos coordonnées
          <span className="aide">Facultatives : pour être prévenu·e des prochains événements de la communauté.</span>
        </legend>
        <Champ
          etiquette="Adresse e-mail"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={254}
          defaultValue={saisie.email}
          erreur={erreurs.email}
        />
        <div>
          <label htmlFor={idTelephone} className="etiquette">
            Téléphone
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              name="indicatif"
              aria-label="Indicatif du pays"
              defaultValue={saisie.indicatif ?? "+228"}
              className="champ sm:w-48 sm:shrink-0"
            >
              {INDICATIFS.map((i) => (
                <option key={i.code} value={i.code}>
                  {i.code} {i.pays}
                </option>
              ))}
              <option value={INDICATIF_AUTRE}>Autre pays</option>
            </select>
            <input
              id={idTelephone}
              name="telephone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={30}
              placeholder="90 12 34 56"
              defaultValue={saisie.telephone}
              className="champ min-w-0 sm:flex-1"
              aria-invalid={erreurs.telephone ? true : undefined}
              aria-describedby={erreurs.telephone ? `${idTelephone}-erreur` : undefined}
            />
          </div>
          {erreurs.telephone && (
            <p id={`${idTelephone}-erreur`} className="erreur-champ">
              {erreurs.telephone}
            </p>
          )}
        </div>
      </fieldset>

      {/* Piège à robots : masqué aux personnes et aux lecteurs d'écran. */}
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
            J&apos;accepte que mon nom et ma tranche d&apos;âge servent au bilan de cet événement, et que mes coordonnées, si je
            les donne, servent à me prévenir des prochains événements. Ces informations ne sont visibles que de la communauté
            organisatrice et de l&apos;Institut français du Togo, ne sont jamais publiées, et les coordonnées sont effacées un an
            après l&apos;événement.
          </span>
        </label>
        {erreurs.consentement && <p className="erreur-champ">{erreurs.consentement}</p>}
      </div>

      <BoutonEnvoi enCours="Enregistrement…">Je suis présent·e</BoutonEnvoi>
    </form>
  );
}
