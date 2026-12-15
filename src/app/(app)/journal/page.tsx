import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import {
  categorieAction,
  CATEGORIES_AUDIT,
  libelleAction,
  LIBELLES_RESSOURCE,
  LIBELLES_RESULTAT,
  lienRessource,
  resumeMetadonnees,
} from "@/lib/audit-libelles";
import { RESULTATS_AUDIT } from "@/lib/constantes";
import { acteursDuJournal, lireJournal, syntheseJournal } from "@/server/journal";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { lireFiltres, versUrl, type ParametresJournal } from "./filtres";

export const metadata: Metadata = { title: "Journal d'audit" };

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Africa/Lome" });
const fmt = new Intl.NumberFormat("fr-FR");

const PASTILLE_RESULTAT = { succes: "bg-vert-voile text-vert", refuse: "bg-rouge-fonce text-white", erreur: "bg-ocre-voile text-ocre" } as const;
const REPERE_CATEGORIE: Record<string, string> = {
  securite: "bg-rouge-fonce",
  comptes: "bg-encre",
  communautes: "bg-bleu",
  evenements: "bg-vert",
  conventions: "bg-ocre",
  reglages: "bg-gris",
};

export default async function PageJournal({ searchParams }: { searchParams: Promise<ParametresJournal> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const { filtres, propres } = lireFiltres(p);
  const db = getDb();
  const { r, synthese, acteurs } = await ouIntrouvable({ acteurId: acteur.id, ressource: "journal" }, async () => {
    const [r, synthese, acteurs] = await Promise.all([lireJournal(db, acteur, filtres), syntheseJournal(db, acteur), acteursDuJournal(db, acteur)]);
    return { r, synthese, acteurs };
  });
  const filtre = Object.values(propres).some(Boolean);

  // Regroupement par jour, à l'heure de Lomé.
  const jours = new Map<string, typeof r.lignes>();
  for (const l of r.lignes) {
    const cle = fmtJour.format(l.date);
    jours.set(cle, [...(jours.get(cle) ?? []), l]);
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4 apparition">
        <div>
          <p className="surtitre text-vert">Traçabilité</p>
          <h1 className="titre-affiche mt-2 text-5xl">Journal d&apos;audit</h1>
          <p className="mt-2 max-w-2xl text-gris">
            Toutes les actions sensibles, en ajout seul : personne, pas même l&apos;application, ne peut modifier ou effacer une ligne. Les mots de passe, jetons, notes internes et contenus de convention n&apos;y figurent jamais.
          </p>
        </div>
        <a href={versUrl("/api/journal/export", propres)} className="btn btn-secondaire" download>
          Exporter en CSV{filtre ? " (filtré)" : ""}
        </a>
      </header>

      <section aria-label="Sept derniers jours" className="grid grid-cols-2 gap-3 lg:grid-cols-4 apparition [animation-delay:60ms]">
        {[
          [synthese.semaine.total, "Actions", "sur 7 jours", versUrl("/journal", { du: synthese.depuis })],
          [synthese.semaine.refus, "Refus", "accès et connexions", versUrl("/journal", { resultat: "refuse" })],
          [synthese.semaine.connexions, "Connexions", "réussies", versUrl("/journal", { categorie: "securite", resultat: "succes" })],
          [synthese.semaine.conventions, "Conventions", "consultées ou téléchargées", versUrl("/journal", { categorie: "conventions" })],
        ].map(([v, l, d, href]) => (
          <Link key={String(l)} href={String(href)} className="carte p-5 transition-colors hover:border-bleu">
            <p className="surtitre text-gris">{l}</p>
            <p className={`chiffre mt-3 text-4xl ${l === "Refus" && Number(v) > 0 ? "text-rouge-fonce" : "text-bleu"}`}>{fmt.format(Number(v))}</p>
            <p className="mt-1 text-sm text-gris">{d}</p>
          </Link>
        ))}
      </section>

      {synthese.signaux.length > 0 && (
        <section className="rounded-2xl border-l-4 border-rouge-fonce bg-rouge-voile p-5" aria-labelledby="titre-signaux">
          <h2 id="titre-signaux" className="font-bold">
            À surveiller : refus répétés sur 24 heures
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {synthese.signaux.map((s) => (
              <li key={s.acteurId ?? "anonyme"} className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <span className="font-semibold">{s.nom ?? "Tentatives sans compte identifié"}</span>
                  {s.role && <span className="text-gris"> ({s.role === "admin" ? "administration" : "responsable"})</span>} : {s.refus} refus
                </span>
                <span className="flex gap-4 text-sm">
                  <Link className="lien" href={versUrl("/journal", { acteur: s.acteurId ?? "anonyme", resultat: "refuse" })}>
                    Voir les refus
                  </Link>
                  {s.acteurId && (
                    <Link className="lien" href={`/utilisateurs/${s.acteurId}`}>
                      Ouvrir le compte
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form role="search" action="/journal" className="carte grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        {propres.ressource && <input type="hidden" name="ressource" value={propres.ressource} />}
        {propres.id && <input type="hidden" name="id" value={propres.id} />}
        <div>
          <label htmlFor="categorie" className="etiquette">
            Famille
          </label>
          <select id="categorie" name="categorie" defaultValue={propres.categorie ?? ""} className="champ">
            <option value="">Toutes</option>
            {Object.entries(CATEGORIES_AUDIT).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="resultat" className="etiquette">
            Résultat
          </label>
          <select id="resultat" name="resultat" defaultValue={propres.resultat ?? ""} className="champ">
            <option value="">Tous</option>
            {RESULTATS_AUDIT.map((x) => (
              <option key={x} value={x}>
                {LIBELLES_RESULTAT[x]}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="acteur" className="etiquette">
            Acteur
          </label>
          <select id="acteur" name="acteur" defaultValue={propres.acteur ?? ""} className="champ">
            <option value="">Tout le monde</option>
            <option value="anonyme">Sans compte identifié</option>
            {acteurs.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nom} ({a.role === "admin" ? "administration" : "responsable"})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="du" className="etiquette">
            Du
          </label>
          <input id="du" name="du" type="date" defaultValue={propres.du} className="champ" />
        </div>
        <div>
          <label htmlFor="au" className="etiquette">
            Au
          </label>
          <input id="au" name="au" type="date" defaultValue={propres.au} className="champ" />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:justify-end">
          <button type="submit" className="btn btn-secondaire">
            Filtrer
          </button>
          {filtre && (
            <Link href="/journal" className="btn btn-discret">
              Effacer
            </Link>
          )}
        </div>
      </form>

      {propres.id && (
        <p className="text-sm">
          Historique d&apos;une seule ressource ({LIBELLES_RESSOURCE[propres.ressource ?? ""] ?? "ressource"}).{" "}
          <Link className="lien" href={versUrl("/journal", { ...propres, id: undefined, ressource: undefined })}>
            Retirer ce filtre
          </Link>
        </p>
      )}

      <section aria-labelledby="titre-lignes">
        <h2 id="titre-lignes" className="sr-only">
          Entrées du journal
        </h2>
        <p className="mb-3 text-sm text-gris" aria-live="polite">
          {fmt.format(r.total)} entrée{r.total > 1 ? "s" : ""}
          {filtre ? " correspondant aux filtres" : ""}
        </p>

        {r.lignes.length === 0 ? (
          <div className="carte p-10 text-center font-semibold">Aucune entrée.</div>
        ) : (
          <div className="flex flex-col gap-8">
            {[...jours].map(([jour, liste]) => (
              <section key={jour} aria-label={jour}>
                <h3 className="surtitre sticky top-0 z-[1] border-b border-trait bg-fond/95 py-2 backdrop-blur first-letter:uppercase">{jour}</h3>
                <ol className="divide-y divide-trait">
                  {liste.map((l) => {
                    const cat = categorieAction(l.action);
                    const lien = lienRessource(l.typeRessource, l.idRessource);
                    const details = resumeMetadonnees(l.metadonnees);
                    return (
                      <li key={l.id} className={`grid grid-cols-[4.5rem_1fr] gap-3 py-3 sm:grid-cols-[5rem_1fr_auto] ${l.resultat === "refuse" ? "bg-rouge-voile/40" : ""}`}>
                        <time dateTime={l.date.toISOString()} className="flex items-start gap-2 pt-0.5 font-mono text-xs text-gris">
                          <span aria-hidden className={`mt-1 size-2 shrink-0 ${REPERE_CATEGORIE[cat ?? ""] ?? "bg-gris"}`} />
                          {fmtHeure.format(l.date)}
                        </time>
                        <div className="min-w-0">
                          <p>
                            <span className="font-semibold">{libelleAction(l.action)}</span>
                            <span className="text-gris"> par </span>
                            {l.acteurId ? (
                              <Link href={versUrl("/journal", { acteur: l.acteurId })} className="hover:text-bleu hover:underline" title="Toutes les actions de cette personne">
                                {l.acteur ?? "compte supprimé"}
                              </Link>
                            ) : (
                              <span className="italic text-gris">compte non identifié</span>
                            )}
                          </p>
                          <p className="mt-0.5 text-sm text-gris">
                            {LIBELLES_RESSOURCE[l.typeRessource] ?? l.typeRessource}
                            {lien && (
                              <>
                                {" · "}
                                <Link href={lien} className="lien">
                                  ouvrir
                                </Link>
                              </>
                            )}
                            {l.idRessource && (
                              <>
                                {" · "}
                                <Link href={versUrl("/journal", { ressource: l.typeRessource, id: l.idRessource })} className="lien">
                                  son historique
                                </Link>
                              </>
                            )}
                          </p>
                          {details && <p className="mt-1 break-words font-mono text-xs text-gris">{details}</p>}
                        </div>
                        <span className="col-start-2 sm:col-start-auto">
                          <span className={`pastille ${PASTILLE_RESULTAT[l.resultat]}`}>{LIBELLES_RESULTAT[l.resultat]}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        )}

        {r.pages > 1 && (
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3">
            {r.page > 1 && (
              <Link href={versUrl("/journal", { ...propres, page: String(r.page - 1) })} className="btn btn-discret" rel="prev">
                Plus récentes
              </Link>
            )}
            <span className="text-sm text-gris">
              Page {r.page} sur {r.pages}
            </span>
            {r.page < r.pages && (
              <Link href={versUrl("/journal", { ...propres, page: String(r.page + 1) })} className="btn btn-discret" rel="next">
                Plus anciennes
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
