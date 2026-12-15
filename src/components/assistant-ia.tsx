"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { ResultatBrouillon, ResultatResume } from "@/app/actions-ia";
import { texteBrouillon, texteResume } from "@/lib/ia";
import type { EtatAction } from "@/server/action";
import { Alerte, BoutonEnvoi } from "./formulaire";

// Panneau commun aux deux fonctions IA. Sans configuration, il le dit et ne propose
// aucun bouton de génération ; dans tous les cas, il montre ce qui serait transmis.

type Etat = { configuree: boolean; modele: string; apercu: string };

function Cadre({ titre, etat, consigne, children }: { titre: string; etat: Etat; consigne: ReactNode; children: ReactNode }) {
  return (
    <section className="carte relative overflow-hidden border-t-4 border-t-bleu p-6" aria-label={titre}>
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden className="grid size-8 place-items-center bg-bleu text-xs font-black text-white">
          IA
        </span>
        <h2 className="text-lg font-bold">{titre}</h2>
        {etat.configuree ? (
          <span className="pastille bg-bleu-voile text-bleu">Proposition à relire</span>
        ) : (
          <span className="pastille bg-rouge-voile text-rouge-fonce">IA non configurée</span>
        )}
      </div>
      <p className="mt-2 max-w-prose text-sm text-gris">{consigne}</p>

      {!etat.configuree && (
        <div className="rounded-xl mt-4 border-l-4 border-rouge-fonce bg-rouge-voile px-4 py-3 text-sm text-rouge-fonce">
          <p className="font-bold">La fonction IA n&apos;est pas configurée sur ce serveur.</p>
          <p className="mt-1">
            Aucune génération n&apos;est possible et aucun texte n&apos;est simulé. Pour l&apos;activer, renseigner{" "}
            <code className="font-mono">AI_PROVIDER=gemini</code> et <code className="font-mono">GEMINI_API_KEY</code> dans les variables
            d&apos;environnement du serveur, puis redémarrer l&apos;application.
          </p>
        </div>
      )}

      {children}

      <details className="group mt-5 border-t border-trait pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-bleu hover:underline">
          {etat.configuree ? `Voir exactement ce qui est envoyé à ${etat.modele}` : "Voir les données qui seraient envoyées"}
        </summary>
        <p className="mt-2 text-xs text-gris">
          Rien d&apos;autre ne quitte le serveur : ni convention, ni nom de compte, ni adresse, ni numéro. Ni ces données ni le texte produit ne sont
          conservés par l&apos;application.
        </p>
        <pre tabIndex={0} aria-label="Données transmises" className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words bg-fond p-3 font-mono text-xs leading-relaxed">{etat.apercu}</pre>
      </details>
    </section>
  );
}

function Copier({ texte }: { texte: string }) {
  const [copie, setCopie] = useState<"non" | "oui" | "echec">("non");
  return (
    <button
      type="button"
      className="btn btn-secondaire"
      onClick={() =>
        navigator.clipboard.writeText(texte).then(
          () => setCopie("oui"),
          () => setCopie("echec"),
        )
      }
    >
      {copie === "oui" ? "Texte copié" : copie === "echec" ? "Copie impossible" : "Copier le texte"}
    </button>
  );
}

function Avertissement({ modele }: { modele: string }) {
  return (
    <Alerte type="info">
      Texte proposé par {modele}. Il peut contenir des erreurs : relisez-le et vérifiez chaque chiffre avant de le reprendre. Il n&apos;est pas enregistré.
    </Alerte>
  );
}

function Liste({ titre, items }: { titre: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="surtitre text-gris">{titre}</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

export function AssistantResume({
  action,
  masques,
  tronque,
  ...etat
}: Etat & { action: (e: EtatAction<ResultatResume>) => Promise<EtatAction<ResultatResume>>; masques: number; tronque: boolean }) {
  const [res, envoyer] = useActionState(action, null);
  const r = res?.ok ? res.donnees : undefined;
  return (
    <Cadre
      titre="Résumé du compte rendu"
      etat={etat}
      consigne={
        <>
          Propose un résumé structuré du compte rendu : objectifs, activités réalisées, résultats et points à suivre. Seul le texte du compte rendu
          est transmis{masques > 0 ? `, après masquage de ${masques} coordonnée(s)` : ""}
          {tronque ? ", limité à ses 12 000 premiers caractères" : ""}. Les noms de personnes ne peuvent pas être repérés automatiquement : évitez
          d&apos;en écrire dans les comptes rendus.
        </>
      }
    >
      {etat.configuree && (
        <form action={envoyer} className="mt-4">
          <BoutonEnvoi enCours="Génération en cours…">{r ? "Proposer un autre résumé" : "Résumer le compte rendu"}</BoutonEnvoi>
        </form>
      )}
      {res && !res.ok && (
        <div className="mt-4">
          <Alerte type="erreur">{res.message}</Alerte>
        </div>
      )}
      {r && (
        <div className="apparition mt-5 flex flex-col gap-4">
          <Avertissement modele={r.modele} />
          <div className="flex flex-col gap-4 border-l-4 border-bleu-voile pl-4">
            <div>
              <h3 className="surtitre text-gris">Résumé</h3>
              <p className="mt-2 leading-relaxed">{r.resume.resume}</p>
            </div>
            <Liste titre="Objectifs" items={r.resume.objectifs} />
            <Liste titre="Activités réalisées" items={r.resume.activites} />
            <Liste titre="Résultats" items={r.resume.resultats} />
            <Liste titre="Points à suivre" items={r.resume.pointsASuivre} />
          </div>
          <div>
            <Copier texte={texteResume(r.resume)} />
          </div>
        </div>
      )}
    </Cadre>
  );
}

export function AssistantBrouillon({
  action,
  parametres,
  vide,
  ...etat
}: Etat & {
  action: (e: EtatAction<ResultatBrouillon>, fd: FormData) => Promise<EtatAction<ResultatBrouillon>>;
  parametres: Record<string, string>;
  vide: boolean;
}) {
  const [res, envoyer] = useActionState(action, null);
  const r = res?.ok ? res.donnees : undefined;
  return (
    <Cadre
      titre="Brouillon de rapport assisté"
      etat={etat}
      consigne="Rédige un projet de rapport à partir des indicateurs agrégés de l'aperçu, avec les mêmes filtres et dans la limite de vos droits. Aucune liste d'événements, aucun nom de compte ni aucune convention n'est transmis."
    >
      {etat.configuree &&
        (vide ? (
          <p className="mt-4 text-sm text-gris">Aucun événement compté avec ces filtres : il n&apos;y a pas de matière pour un brouillon.</p>
        ) : (
          <form action={envoyer} className="mt-4">
            {Object.entries(parametres).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <BoutonEnvoi enCours="Rédaction en cours…">{r ? "Proposer une autre version" : "Rédiger un brouillon"}</BoutonEnvoi>
          </form>
        ))}
      {res && !res.ok && (
        <div className="mt-4">
          <Alerte type="erreur">{res.message}</Alerte>
        </div>
      )}
      {r && (
        <div className="apparition mt-5 flex flex-col gap-4">
          <Avertissement modele={r.modele} />
          {r.aVerifier.length > 0 && (
            <div role="status" className="rounded-xl border-l-4 border-rouge-fonce bg-rouge-voile px-4 py-3 text-sm text-rouge-fonce">
              <p className="font-bold">Chiffres absents des données transmises, à vérifier : {r.aVerifier.join(", ")}.</p>
              <p className="mt-1">Il peut s&apos;agir d&apos;un calcul du modèle ou d&apos;une erreur. Comparez-les à l&apos;aperçu avant de les garder.</p>
            </div>
          )}
          <article className="border border-trait bg-papier p-6 font-serif">
            <h3 className="text-center text-xl font-bold">{r.brouillon.titre}</h3>
            {r.brouillon.sections.map((s, i) => (
              <section key={i} className="mt-5">
                <h4 className="font-bold">
                  {i + 1}. {s.titre}
                </h4>
                {s.paragraphes.map((p, j) => (
                  <p key={j} className="mt-2 text-justify leading-relaxed">
                    {p}
                  </p>
                ))}
              </section>
            ))}
            {r.brouillon.limites.length > 0 && (
              <section className="mt-5">
                <h4 className="font-bold">Limites</h4>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {r.brouillon.limites.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </section>
            )}
          </article>
          <div>
            <Copier texte={texteBrouillon(r.brouillon)} />
          </div>
        </div>
      )}
    </Cadre>
  );
}
