"use client";

import { useId, useMemo, useState } from "react";
import { actionRetirerInscription } from "@/app/(app)/inscriptions-actions";
import { actionRetirerPresence } from "@/app/(app)/presences/actions";
import { ActionConfirmee } from "@/components/action-confirmee";
import { formaterTelephone } from "@/lib/validation/presences";

export type Personne = { id: string; nom: string; jeune: boolean; date: Date; email: string | null; telephone: string | null };

const PAR_PAGE = 10;
// Lomé vit à UTC+0 : les heures sont affichées en UTC, comme sur le reste de la fiche.
const FORMATS = {
  heure: new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }),
  date: new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }),
};

const cle = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/**
 * Liste nominative d'un événement (présences ou inscriptions), dix personnes par page.
 * Au-delà d'une page, un champ filtre sur le nom, l'adresse e-mail ou le téléphone.
 * Le filtre et la pagination se font dans le navigateur, sur la liste déjà autorisée par le serveur.
 */
export function ListePersonnes({ personnes, horodatage, retrait }: { personnes: Personne[]; horodatage: keyof typeof FORMATS; retrait?: "presence" | "inscription" }) {
  const [recherche, setRecherche] = useState("");
  const [page, setPage] = useState(0);
  const idRecherche = useId();

  const filtrees = useMemo(() => {
    const q = cle(recherche.trim());
    if (!q) return personnes;
    const chiffres = q.replace(/\D/g, "");
    return personnes.filter(
      (p) => cle(p.nom).includes(q) || (p.email !== null && p.email.includes(q)) || (chiffres.length >= 3 && p.telephone !== null && p.telephone.includes(chiffres)),
    );
  }, [personnes, recherche]);

  const pages = Math.max(1, Math.ceil(filtrees.length / PAR_PAGE));
  const courante = Math.min(page, pages - 1);
  const visibles = filtrees.slice(courante * PAR_PAGE, (courante + 1) * PAR_PAGE);
  const fmt = FORMATS[horodatage];

  return (
    <div className="mt-3 flex flex-col gap-3">
      {personnes.length > PAR_PAGE && (
        <div>
          <label htmlFor={idRecherche} className="sr-only">
            Rechercher dans la liste
          </label>
          <input
            id={idRecherche}
            type="search"
            value={recherche}
            onChange={(e) => {
              setRecherche(e.target.value);
              setPage(0);
            }}
            placeholder="Rechercher un nom, une adresse, un numéro"
            className="champ"
          />
        </div>
      )}

      {visibles.length === 0 ? (
        <p className="text-sm text-gris">Aucune personne ne correspond à « {recherche.trim()} ».</p>
      ) : (
        <ul className="divide-y divide-trait">
          {visibles.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                {p.nom}
                <span className="ml-2 text-xs text-gris">
                  {p.jeune ? "moins de 25 ans" : "25 ans ou plus"} · {fmt.format(p.date)}
                </span>
                {(p.email || p.telephone) && (
                  <span className="block break-words text-xs">
                    {p.email && (
                      <a href={`mailto:${p.email}`} className="text-bleu underline underline-offset-2">
                        {p.email}
                      </a>
                    )}
                    {p.email && p.telephone && " · "}
                    {p.telephone && (
                      <a href={`tel:${p.telephone}`} className="text-bleu underline underline-offset-2">
                        {formaterTelephone(p.telephone)}
                      </a>
                    )}
                  </span>
                )}
              </span>
              {retrait && (
                <ActionConfirmee
                  libelle="Retirer"
                  question={`Retirer ${retrait === "presence" ? "la présence" : "l'inscription"} de « ${p.nom} » ?`}
                  confirmer="Retirer"
                  variante="discret"
                  action={() => (retrait === "presence" ? actionRetirerPresence(p.id) : actionRetirerInscription(p.id))}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {filtrees.length > PAR_PAGE && (
        <nav aria-label="Pages de la liste" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-gris" aria-live="polite">
            {courante * PAR_PAGE + 1} à {Math.min((courante + 1) * PAR_PAGE, filtrees.length)} sur {filtrees.length}
          </span>
          <span className="flex gap-2">
            <button type="button" className="btn btn-secondaire" onClick={() => setPage(courante - 1)} disabled={courante === 0}>
              Précédent
            </button>
            <button type="button" className="btn btn-secondaire" onClick={() => setPage(courante + 1)} disabled={courante >= pages - 1}>
              Suivant
            </button>
          </span>
        </nav>
      )}
    </div>
  );
}
