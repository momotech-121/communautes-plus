"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Alerte, Champ } from "@/components/formulaire";
import type { EtatAction } from "@/server/action";

export type ValeursConvention = {
  communityId: string;
  reference: string;
  purpose: string;
  signedAt: string;
  startsAt: string;
  expiresAt: string;
  status: "en_preparation" | "active";
  internalNotes: string;
  followUpUserId: string;
};

type Props = {
  action: (etat: EtatAction, fd: FormData) => Promise<EtatAction>;
  valeurs: ValeursConvention;
  /** Présentes seulement à la création : ni la communauté ni le statut ne s'éditent ici ensuite. */
  communautes?: { id: string; nom: string }[];
  suivis: { id: string; nom: string }[];
  libelleEnvoi: string;
  annulerVers: string;
};

// Ajoute des années à une date AAAA-MM-JJ et recule d'un jour (convention de 1 an : 01/02 → 31/01).
function echeance(debut: string, annees: number) {
  const d = new Date(`${debut}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCFullYear(d.getUTCFullYear() + annees);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function FormulaireConvention({ action, valeurs, communautes, suivis, libelleEnvoi, annulerVers }: Props) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  const [statut, setStatut] = useState(valeurs.status);
  const [debut, setDebut] = useState(valeurs.startsAt);
  const [fin, setFin] = useState(valeurs.expiresAt);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};

  function soumettre(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => envoyer(fd));
  }

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-8" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="surtitre mb-4 text-gris">Identification</legend>
        <Champ
          etiquette="Référence"
          aide="Lettres, chiffres et tirets, par exemple CONV-2027-004."
          name="reference"
          required
          defaultValue={valeurs.reference}
          className="font-mono"
          autoCapitalize="characters"
          erreur={erreurs.reference}
        />
        {communautes ? (
          <div>
            <label htmlFor="communityId" className="etiquette">
              Communauté partenaire
            </label>
            <select id="communityId" name="communityId" required defaultValue={valeurs.communityId} className="champ" aria-invalid={erreurs.communityId ? true : undefined}>
              <option value="" disabled>
                Choisir…
              </option>
              {communautes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            {erreurs.communityId && <p className="erreur-champ">{erreurs.communityId}</p>}
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <label htmlFor="purpose" className="etiquette">
            Objet
          </label>
          <textarea id="purpose" name="purpose" rows={3} maxLength={1000} defaultValue={valeurs.purpose} className="champ min-h-20 py-3" aria-invalid={erreurs.purpose ? true : undefined} />
          {erreurs.purpose && <p className="erreur-champ">{erreurs.purpose}</p>}
        </div>
      </fieldset>

      {communautes && (
        <fieldset>
          <legend className="etiquette">Statut initial</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["en_preparation", "active"] as const).map((s) => (
              <label
                key={s}
                className={`cursor-pointer border px-3 py-2.5 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6] ${
                  statut === s ? "border-bleu bg-bleu text-white" : "border-trait bg-papier hover:border-bleu"
                }`}
              >
                <input type="radio" name="status" value={s} checked={statut === s} onChange={() => setStatut(s)} className="sr-only" />
                {s === "active" ? "Signée, active" : "En préparation"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="surtitre mb-4 text-gris">Dates</legend>
        <Champ
          etiquette="Signature"
          aide={statut === "active" ? "Obligatoire pour une convention active." : "Facultative tant qu'elle est en préparation."}
          name="signedAt"
          type="date"
          defaultValue={valeurs.signedAt}
          erreur={erreurs.signedAt}
        />
        <Champ etiquette="Début" name="startsAt" type="date" required value={debut} onChange={(e) => setDebut(e.target.value)} erreur={erreurs.startsAt} />
        <div>
          <Champ etiquette="Expiration" name="expiresAt" type="date" required min={debut || undefined} value={fin} onChange={(e) => setFin(e.target.value)} erreur={erreurs.expiresAt} />
          {debut && (
            <p className="mt-2 flex gap-3 text-sm">
              {[1, 2, 3].map((a) => (
                <button key={a} type="button" className="lien" onClick={() => setFin(echeance(debut, a))}>
                  {a} an{a > 1 ? "s" : ""}
                </button>
              ))}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="surtitre mb-4 text-gris">Suivi interne</legend>
        <div>
          <label htmlFor="followUpUserId" className="etiquette">
            Responsable du suivi à l&apos;Institut
          </label>
          <select id="followUpUserId" name="followUpUserId" defaultValue={valeurs.followUpUserId} className="champ" aria-invalid={erreurs.followUpUserId ? true : undefined}>
            <option value="">Non attribué</option>
            {suivis.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom}
              </option>
            ))}
          </select>
          {erreurs.followUpUserId && <p className="erreur-champ">{erreurs.followUpUserId}</p>}
        </div>
        <div>
          <label htmlFor="internalNotes" className="etiquette">
            Notes internes
            <span className="aide">Visibles de l&apos;Institut seulement, jamais copiées dans le journal ni envoyées à l&apos;IA.</span>
          </label>
          <textarea id="internalNotes" name="internalNotes" rows={5} maxLength={5000} defaultValue={valeurs.internalNotes} className="champ min-h-28 py-3" />
          {erreurs.internalNotes && <p className="erreur-champ">{erreurs.internalNotes}</p>}
        </div>
      </fieldset>

      <div className="sticky bottom-16 z-10 -mx-6 flex flex-wrap gap-3 border-t border-trait bg-papier/95 px-6 py-4 backdrop-blur sm:-mx-8 sm:px-8 lg:bottom-0">
        <button type="submit" disabled={enCours} aria-busy={enCours} className="btn btn-primaire">
          {enCours && <span aria-hidden className="size-3 animate-spin border-2 border-current border-t-transparent" />}
          {enCours ? "Enregistrement…" : libelleEnvoi}
        </button>
        <Link href={annulerVers} className="btn btn-discret">
          Annuler
        </Link>
      </div>
    </form>
  );
}
