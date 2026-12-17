"use client";

import { useActionState, useId, useState } from "react";
import { ChampTelephone } from "@/components/champ-telephone";
import { Alerte, BoutonEnvoi, Champ } from "@/components/formulaire";
import type { EtatAction } from "@/server/action";

type Action = (precedent: EtatAction, fd: FormData) => Promise<EtatAction>;

export function FormulaireInscription({ action, restantes }: { action: Action; restantes: number | null }) {
  const [saisie, setSaisie] = useState<Record<string, string>>({});
  const [etat, envoyer] = useActionState<EtatAction, FormData>(async (p, fd) => {
    setSaisie(Object.fromEntries([...fd.entries()].filter((e): e is [string, string] => typeof e[1] === "string")));
    return action(p, fd);
  }, null);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  const idAccord = useId();

  if (etat?.ok) return <Alerte type="succes">{etat.message}</Alerte>;

  return (
    <form action={envoyer} className="flex flex-col gap-5" noValidate>
      {restantes !== null && (
        <p className="text-sm font-semibold text-terre">
          {restantes} place{restantes > 1 ? "s" : ""} restante
          {restantes > 1 ? "s" : ""}
        </p>
      )}
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}
      <Champ etiquette="Nom complet" name="nom" required autoComplete="name" maxLength={120} defaultValue={saisie.nom} erreur={erreurs.nom} />
      <Champ
        etiquette="Adresse e-mail"
        aide="Pour que l'organisateur vous prévienne d'un changement."
        name="email"
        type="email"
        required
        autoComplete="email"
        maxLength={254}
        defaultValue={saisie.email}
        erreur={erreurs.email}
      />
      <ChampTelephone aide="Facultatif : pour être joint·e rapidement." indicatif={saisie.indicatif} telephone={saisie.telephone} erreur={erreurs.telephone} />
      <fieldset>
        <legend className="etiquette">Tranche d&apos;âge</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {[
            { v: "jeune", l: "Moins de 25 ans" },
            { v: "adulte", l: "25 ans ou plus" },
          ].map((o) => (
            <label
              key={o.v}
              className="flex cursor-pointer items-center gap-3 border border-trait bg-white p-3 has-checked:border-bleu has-checked:bg-bleu-voile"
            >
              <input type="radio" name="tranche" value={o.v} defaultChecked={saisie.tranche === o.v} required className="size-4 accent-[var(--color-bleu)]" />
              <span className="text-sm font-semibold">{o.l}</span>
            </label>
          ))}
        </div>
        {erreurs.tranche && <p className="erreur-champ">{erreurs.tranche}</p>}
      </fieldset>

      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web
          <input type="text" name="site_web" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <div>
        <label htmlFor={idAccord} className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            id={idAccord}
            type="checkbox"
            name="consentement"
            value="oui"
            defaultChecked={saisie.consentement === "oui"}
            required
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-bleu)]"
          />
          <span>
            J&apos;accepte que ces informations servent à organiser l&apos;événement. Seuls la communauté organisatrice et l&apos;Institut français du Togo les
            voient ; elles sont effacées un an après l&apos;événement.
          </span>
        </label>
        {erreurs.consentement && <p className="erreur-champ">{erreurs.consentement}</p>}
      </div>
      <BoutonEnvoi enCours="Inscription…">Je m&apos;inscris</BoutonEnvoi>
    </form>
  );
}
