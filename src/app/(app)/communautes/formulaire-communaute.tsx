"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Alerte, Champ } from "@/components/formulaire";
import { DOMAINES } from "@/lib/constantes";
import { LIBELLES_RESEAU, RESEAUX, slugDepuisNom } from "@/lib/validation/communautes";
import type { EtatAction } from "@/server/action";

export type ValeursCommunaute = {
  name: string;
  slug: string;
  description: string;
  domains: string[];
  foundedOn: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  socialLinks: Record<string, string>;
  status: "active" | "inactive";
  estimatedMembers: string;
};

export const VALEURS_VIDES: ValeursCommunaute = {
  name: "",
  slug: "",
  description: "",
  domains: [],
  foundedOn: "",
  location: "",
  contactEmail: "",
  contactPhone: "",
  socialLinks: {},
  status: "active",
  estimatedMembers: "",
};

type Props = {
  action: (etat: EtatAction, fd: FormData) => Promise<EtatAction>;
  valeurs: ValeursCommunaute;
  /** Champs que ce rôle peut modifier : les autres ne sont pas affichés, donc pas envoyés. */
  champs: readonly string[];
  libelleEnvoi: string;
  annulerVers: string;
};

const MAX_DESCRIPTION = 2000;

export function FormulaireCommunaute({ action, valeurs, champs, libelleEnvoi, annulerVers }: Props) {
  // Envoi manuel plutôt que <form action> : React viderait le formulaire après chaque envoi,
  // et une erreur de validation ferait perdre la saisie.
  const [etat, envoyer, enCours] = useActionState(action, null);
  const [nom, setNom] = useState(valeurs.name);
  const [description, setDescription] = useState(valeurs.description);
  const [domaines, setDomaines] = useState<string[]>(valeurs.domains);
  const a = (c: string) => champs.includes(c);
  const erreurs = etat && !etat.ok ? (etat.champs ?? {}) : {};

  function soumettre(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => envoyer(fd));
  }

  const basculerDomaine = (d: string) =>
    setDomaines((liste) => (liste.includes(d) ? liste.filter((x) => x !== d) : [...liste, d]));

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-8" noValidate>
      {etat && !etat.ok && <Alerte type="erreur">{etat.message}</Alerte>}

      {(a("name") || a("slug")) && (
        <fieldset className="grid gap-5">
          <legend className="surtitre mb-4 text-gris">Identité</legend>
          {a("name") && (
            <Champ etiquette="Nom de la communauté" name="name" required value={nom} onChange={(e) => setNom(e.target.value)} erreur={erreurs.name} />
          )}
          {a("slug") && (
            <Champ
              etiquette="Identifiant public"
              aide={`Laisser vide pour « ${slugDepuisNom(nom) || "deduit-du-nom"} ». Servira aux pages publiques.`}
              name="slug"
              defaultValue={valeurs.slug}
              placeholder={slugDepuisNom(nom)}
              erreur={erreurs.slug}
            />
          )}
        </fieldset>
      )}

      {a("domains") && (
        <fieldset>
          <legend className="etiquette">Domaines (cinq au maximum)</legend>
          <input type="hidden" name="domains__present" value="1" />
          <div className="mt-2 flex flex-wrap gap-2">
            {DOMAINES.map((d) => {
              const choisi = domaines.includes(d);
              return (
                <label
                  key={d}
                  className={`cursor-pointer border px-3 py-1.5 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6] ${
                    choisi ? "border-bleu bg-bleu text-white" : "border-trait bg-papier hover:border-bleu"
                  }`}
                >
                  <input type="checkbox" name="domains" value={d} checked={choisi} onChange={() => basculerDomaine(d)} className="sr-only" />
                  {d}
                </label>
              );
            })}
          </div>
          {erreurs.domains && <p className="erreur-champ">{erreurs.domains}</p>}
        </fieldset>
      )}

      {a("description") && (
        <div>
          <label htmlFor="description" className="etiquette">
            Présentation
          </label>
          <textarea
            id="description"
            name="description"
            rows={5}
            maxLength={MAX_DESCRIPTION}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={erreurs.description ? true : undefined}
            className="champ min-h-32 py-3"
          />
          <p className="aide text-right">
            {description.length} / {MAX_DESCRIPTION}
          </p>
          {erreurs.description && <p className="erreur-champ">{erreurs.description}</p>}
        </div>
      )}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="surtitre mb-4 text-gris">Repères</legend>
        {a("location") && <Champ etiquette="Lieu" name="location" defaultValue={valeurs.location} placeholder="Lomé, quartier" erreur={erreurs.location} />}
        {a("foundedOn") && <Champ etiquette="Date de création" name="foundedOn" type="date" defaultValue={valeurs.foundedOn} erreur={erreurs.foundedOn} />}
        {a("estimatedMembers") && (
          <Champ
            etiquette="Effectif estimé"
            aide="Ordre de grandeur, sans liste nominative."
            name="estimatedMembers"
            type="number"
            min={0}
            inputMode="numeric"
            defaultValue={valeurs.estimatedMembers}
            erreur={erreurs.estimatedMembers}
          />
        )}
        {a("status") && (
          <div>
            <label htmlFor="status" className="etiquette">
              Statut
            </label>
            <select id="status" name="status" defaultValue={valeurs.status} className="champ">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        )}
      </fieldset>

      {(a("contactEmail") || a("contactPhone")) && (
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="surtitre mb-4 text-gris">Contacts professionnels</legend>
          {a("contactEmail") && (
            <Champ etiquette="E-mail" name="contactEmail" type="email" defaultValue={valeurs.contactEmail} erreur={erreurs.contactEmail} />
          )}
          {a("contactPhone") && (
            <Champ etiquette="Téléphone" name="contactPhone" type="tel" defaultValue={valeurs.contactPhone} placeholder="+228 …" erreur={erreurs.contactPhone} />
          )}
        </fieldset>
      )}

      {a("socialLinks") && (
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="surtitre mb-4 text-gris">Présence en ligne</legend>
          <input type="hidden" name="reseaux__present" value="1" />
          {RESEAUX.map((r) => (
            <Champ
              key={r}
              etiquette={LIBELLES_RESEAU[r]}
              name={`reseau_${r}`}
              type="url"
              placeholder="https://"
              defaultValue={valeurs.socialLinks[r] ?? ""}
            />
          ))}
          {erreurs.socialLinks && <p className="erreur-champ sm:col-span-2">Un des liens est invalide : seules les adresses https:// sont acceptées.</p>}
        </fieldset>
      )}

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
