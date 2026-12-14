"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Alerte, Champ } from "@/components/formulaire";
import { LIBELLES_STATUT_EVENEMENT, LIBELLES_TYPE_EVENEMENT, STATUTS_EVENEMENT, TYPES_EVENEMENT } from "@/lib/constantes";
import type { EtatAction } from "@/server/action";

export type ValeursEvenement = {
  communityId: string;
  title: string;
  type: string;
  status: string;
  location: string;
  startsAt: string;
  endsAt: string;
  description: string;
  objectives: string;
  outcomes: string;
  attendanceCount: string;
  youthCount: string;
  reportText: string;
};

type Props = {
  action: (etat: EtatAction, fd: FormData) => Promise<EtatAction>;
  valeurs: ValeursEvenement;
  /** Absent en modification : la communauté organisatrice ne change pas. */
  communautes?: { id: string; nom: string }[];
  libelleEnvoi: string;
  annulerVers: string;
  admin: boolean;
};

const AIDE_STATUT: Record<string, string> = {
  brouillon: "Visible de vous et de l'Institut, pas encore annoncé. Seul un brouillon peut être supprimé.",
  planifie: "Date arrêtée : l'événement apparaît dans l'agenda.",
  realise: "Il a eu lieu : renseignez le bilan.",
  annule: "Conservé dans l'historique, hors des statistiques.",
};

// Ajoute deux heures à une saisie « AAAA-MM-JJTHH:MM » (heure de Lomé, soit UTC).
function plusDeuxHeures(v: string) {
  const d = new Date(`${v}:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 2 * 3600_000).toISOString().slice(0, 16);
}

function ZoneTexte({ nom, etiquette, aide, valeur, lignes = 4, max, erreur }: { nom: string; etiquette: string; aide?: string; valeur: string; lignes?: number; max: number; erreur?: string }) {
  const [texte, setTexte] = useState(valeur);
  return (
    <div>
      <label htmlFor={nom} className="etiquette">
        {etiquette}
        {aide && <span className="aide">{aide}</span>}
      </label>
      <textarea
        id={nom}
        name={nom}
        rows={lignes}
        maxLength={max}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        aria-invalid={erreur ? true : undefined}
        className="champ min-h-24 py-3"
      />
      <p className="aide text-right">
        {texte.length} / {max}
      </p>
      {erreur && <p className="erreur-champ">{erreur}</p>}
    </div>
  );
}

export function FormulaireEvenement({ action, valeurs, communautes, libelleEnvoi, annulerVers, admin }: Props) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  const [statut, setStatut] = useState(valeurs.status);
  const [debut, setDebut] = useState(valeurs.startsAt);
  const [fin, setFin] = useState(valeurs.endsAt);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};
  const bilan = statut === "realise";

  function soumettre(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => envoyer(fd));
  }

  function changerDebut(v: string) {
    setDebut(v);
    // La fin suit le début tant qu'elle est vide ou devenue antérieure.
    if (v && (!fin || fin < v)) setFin(plusDeuxHeures(v));
  }

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-8" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}

      <fieldset className="grid gap-5">
        <legend className="surtitre mb-4 text-gris">L&apos;événement</legend>
        {communautes && (
          <div>
            <label htmlFor="communityId" className="etiquette">
              Communauté organisatrice
            </label>
            <select id="communityId" name="communityId" defaultValue={valeurs.communityId} required className="champ" aria-invalid={erreurs.communityId ? true : undefined}>
              {communautes.length > 1 && (
                <option value="" disabled>
                  Choisir…
                </option>
              )}
              {communautes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            {erreurs.communityId && <p className="erreur-champ">{erreurs.communityId}</p>}
          </div>
        )}
        <Champ etiquette="Titre" name="title" required defaultValue={valeurs.title} maxLength={160} erreur={erreurs.title} />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="type" className="etiquette">
              Type
            </label>
            <select id="type" name="type" defaultValue={valeurs.type} className="champ">
              {TYPES_EVENEMENT.map((t) => (
                <option key={t} value={t}>
                  {LIBELLES_TYPE_EVENEMENT[t]}
                </option>
              ))}
            </select>
          </div>
          <Champ etiquette="Lieu" name="location" defaultValue={valeurs.location} placeholder="Institut français, salle…" erreur={erreurs.location} />
        </div>
      </fieldset>

      <fieldset>
        <legend className="etiquette">Statut</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
          {STATUTS_EVENEMENT.map((s) => (
            <label
              key={s}
              className={`cursor-pointer border px-3 py-2.5 text-center text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6] ${
                statut === s ? "border-bleu bg-bleu text-white" : "border-trait bg-papier hover:border-bleu"
              }`}
            >
              <input type="radio" name="status" value={s} checked={statut === s} onChange={() => setStatut(s)} className="sr-only" />
              {LIBELLES_STATUT_EVENEMENT[s]}
            </label>
          ))}
        </div>
        <p className="aide mt-2" aria-live="polite">
          {AIDE_STATUT[statut]}
          {bilan && !admin && " L'Institut le validera ensuite ; après validation, seul l'Institut peut le rouvrir."}
        </p>
        {erreurs.status && <p className="erreur-champ">{erreurs.status}</p>}
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="surtitre mb-4 text-gris">Date et heure (Lomé)</legend>
        <Champ etiquette="Début" name="startsAt" type="datetime-local" required value={debut} onChange={(e) => changerDebut(e.target.value)} erreur={erreurs.startsAt} />
        <Champ etiquette="Fin" name="endsAt" type="datetime-local" required value={fin} min={debut || undefined} onChange={(e) => setFin(e.target.value)} erreur={erreurs.endsAt} />
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="surtitre mb-4 text-gris">Contenu</legend>
        <ZoneTexte nom="description" etiquette="Description" valeur={valeurs.description} max={4000} erreur={erreurs.description} />
        <ZoneTexte nom="objectives" etiquette="Objectifs" valeur={valeurs.objectives} lignes={3} max={4000} erreur={erreurs.objectives} />
      </fieldset>

      <fieldset className={`grid gap-5 border-l-4 pl-5 transition-colors ${bilan ? "border-rouge" : "border-trait"}`}>
        <legend className="surtitre mb-4 text-gris">Bilan {bilan ? "" : "(une fois l'événement réalisé)"}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ
            etiquette="Participants"
            aide="Nombre total, sans liste nominative."
            name="attendanceCount"
            type="number"
            min={0}
            inputMode="numeric"
            required={bilan}
            defaultValue={valeurs.attendanceCount}
            erreur={erreurs.attendanceCount}
          />
          <Champ
            etiquette="Dont jeunes bénéficiaires"
            aide="Si cette donnée est suivie."
            name="youthCount"
            type="number"
            min={0}
            inputMode="numeric"
            defaultValue={valeurs.youthCount}
            erreur={erreurs.youthCount}
          />
        </div>
        <ZoneTexte nom="outcomes" etiquette="Résultats" aide="Ce que l'événement a produit." valeur={valeurs.outcomes} lignes={3} max={4000} erreur={erreurs.outcomes} />
        <ZoneTexte
          nom="reportText"
          etiquette="Compte rendu"
          aide="Déroulé, intervenants, suites. Ne pas y mettre de données personnelles de participants."
          valeur={valeurs.reportText}
          lignes={8}
          max={20000}
          erreur={erreurs.reportText}
        />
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
