import type { Metadata } from "next";
import Link from "next/link";
import { actionBrouillonRapport } from "@/app/actions-ia";
import { AssistantBrouillon } from "@/components/assistant-ia";
import { BarresClassees } from "@/components/graphiques/barres-classees";
import { Colonnes } from "@/components/graphiques/colonnes";
import { getDb } from "@/db";
import { peutUtiliserIa } from "@/lib/authz";
import { DOMAINES, LIBELLES_TYPE_EVENEMENT, TYPES_EVENEMENT } from "@/lib/constantes";
import { getEnv } from "@/lib/env";
import { aiConfiguree } from "@/lib/env-schema";
import { PRESETS_PERIODE } from "@/lib/periode";
import { FORMATS_EXPORT, lireFiltresRapport, parametresRapport, type FormatExport, type ParametresRapport } from "@/lib/rapports";
import { listerCommunautesCourtes } from "@/server/communautes";
import { construireDonneesBrouillon } from "@/server/ia";
import { chargerRapport, libelleGeneration, libelleTranche } from "@/server/rapports";
import { evolution } from "@/server/statistiques";
import { exigerActeurPage } from "@/server/session";

export const metadata: Metadata = { title: "Rapports" };

const fmt = new Intl.NumberFormat("fr-FR");
const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lome" });
const APERCU_EVENEMENTS = 25;

const DESCRIPTION_FORMAT: Record<FormatExport, string> = {
  pdf: "Document à imprimer ou à transmettre, sections numérotées et méthodologie",
  excel: "Sept feuilles mises en forme : synthèse, évolution, répartitions, liste filtrable",
};

export default async function PageRapports({ searchParams }: { searchParams: Promise<ParametresRapport> }) {
  const acteur = await exigerActeurPage();
  const db = getDb();
  const maintenant = new Date();
  const communautes = await listerCommunautesCourtes(db, acteur);
  const f = lireFiltresRapport(await searchParams, maintenant, communautes);
  const r = await chargerRapport(db, acteur, f, maintenant);

  const parametres = parametresRapport(f);
  const env = getEnv();
  // Aperçu des données IA, construit par le même code que l'envoi réel.
  const donneesIa = peutUtiliserIa(acteur) ? construireDonneesBrouillon(r) : null;
  const lienPeriode = (preset: string) => {
    const u = new URLSearchParams(parametres);
    u.set("periode", preset);
    u.delete("du");
    u.delete("au");
    return `/rapports?${u.toString()}`;
  };
  const lienExport = (format: FormatExport) => {
    const u = new URLSearchParams(parametres);
    u.set("format", format);
    return `/api/rapports/export?${u.toString()}`;
  };
  const libelleSerie = (debut: string) => {
    const long = libelleTranche(debut, r.granularite);
    const d = new Date(`${debut}T00:00:00Z`);
    const court =
      r.granularite === "mois"
        ? new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(d).replace(".", "")
        : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(d);
    return { court, long };
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="apparition">
        <p className="surtitre text-vert">Rapports</p>
        <h1 className="titre-affiche mt-2 text-5xl sm:text-6xl">Rapport d&apos;activité</h1>
        <p className="mt-2 max-w-2xl text-gris">
          Choisissez la période et les filtres, relisez l&apos;aperçu, puis exportez. Les fichiers reprennent exactement les chiffres affichés, dans la limite de vos droits.
        </p>
      </header>

      <form action="/rapports" className="carte flex flex-col gap-4 p-4 apparition [animation-delay:40ms]" aria-label="Filtres du rapport">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Période">
          {(Object.keys(PRESETS_PERIODE) as (keyof typeof PRESETS_PERIODE)[])
            .filter((k) => k !== "perso")
            .map((k) => (
              <Link
                key={k}
                href={lienPeriode(k)}
                aria-current={f.periode.preset === k ? "true" : undefined}
                className={`px-3 py-2 text-sm font-semibold transition-colors ${f.periode.preset === k ? "bg-bleu text-white" : "text-bleu hover:bg-bleu-voile"}`}
              >
                {PRESETS_PERIODE[k]}
              </Link>
            ))}
        </div>
        <input type="hidden" name="periode" value="perso" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="du" className="etiquette">
              Du
            </label>
            <input id="du" name="du" type="date" defaultValue={f.periode.duSaisi} required className="champ" />
          </div>
          <div>
            <label htmlFor="au" className="etiquette">
              Au
            </label>
            <input id="au" name="au" type="date" defaultValue={f.periode.auSaisi} required className="champ" />
          </div>
          <div>
            <label htmlFor="domaine" className="etiquette">
              Domaine
            </label>
            <select id="domaine" name="domaine" defaultValue={f.domaine ?? ""} className="champ">
              <option value="">Tous</option>
              {DOMAINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="type" className="etiquette">
              Type d&apos;événement
            </label>
            <select id="type" name="type" defaultValue={f.type ?? ""} className="champ">
              <option value="">Tous</option>
              {TYPES_EVENEMENT.map((t) => (
                <option key={t} value={t}>
                  {LIBELLES_TYPE_EVENEMENT[t]}
                </option>
              ))}
            </select>
          </div>
          {communautes.length > 1 && (
            <div className="sm:col-span-2">
              <label htmlFor="communaute" className="etiquette">
                Communauté
              </label>
              <select id="communaute" name="communaute" defaultValue={f.communaute ?? ""} className="champ">
                <option value="">Toutes celles de mon périmètre</option>
                {communautes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm sm:pt-6">
            <input type="checkbox" name="attente" value="1" defaultChecked={f.inclureAttente} className="size-4 accent-[var(--color-bleu)]" />
            Inclure les bilans en attente
          </label>
          <div className="flex items-end">
            <button type="submit" className="btn btn-secondaire w-full">
              Mettre à jour l&apos;aperçu
            </button>
          </div>
        </div>
      </form>

      <section aria-labelledby="titre-exports" className="apparition [animation-delay:80ms]">
        <h2 id="titre-exports" className="surtitre mb-3 text-gris">
          Exporter ce rapport
        </h2>
        <ul className="grid gap-3 xl:grid-cols-2">
          {(Object.keys(FORMATS_EXPORT) as FormatExport[]).map((format, i) => (
            <li key={format}>
              <a
                href={lienExport(format)}
                className={`group flex h-full items-center gap-4 border-2 p-4 transition-colors ${i === 0 ? "border-bleu bg-bleu text-white hover:bg-bleu-fonce" : "border-bleu bg-papier text-bleu hover:bg-bleu-voile"}`}
              >
                <span aria-hidden className={`grid size-11 shrink-0 place-items-center text-xs font-black ${i === 0 ? "bg-white text-bleu" : "bg-bleu text-white"}`}>
                  {FORMATS_EXPORT[format].extension.toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{FORMATS_EXPORT[format].libelle}</span>
                  <span className={`block text-sm ${i === 0 ? "text-white/80" : "text-gris"}`}>{DESCRIPTION_FORMAT[format]}</span>
                </span>
                <span aria-hidden className="ml-auto text-xl transition-transform group-hover:translate-y-0.5">
                  ↓
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-gris">Chaque export est inscrit au journal d&apos;audit avec son format et ses filtres.</p>
      </section>

      {/* Aperçu : même contenu que le PDF, dans le même ordre. */}
      <article aria-label="Aperçu du rapport" className="relative overflow-hidden border border-trait bg-papier shadow-[0_1px_0_#ddd,0_18px_40px_-24px_rgba(0,0,145,0.35)]">
        <div aria-hidden className="grid h-1.5 grid-cols-3">
          <span className="bg-bleu" />
          <span />
          <span className="bg-rouge" />
        </div>
        <div className="flex flex-col gap-10 p-6 sm:p-10">
          <header>
            <p className="surtitre text-bleu">COMMUNAUTÉS+ · Institut français du Togo</p>
            <h2 className="titre-affiche mt-4 text-3xl sm:text-4xl">{r.titre}</h2>
            <p className="mt-1 text-lg text-bleu">{r.perimetre}</p>
            <dl className="mt-6 grid gap-x-6 gap-y-2 bg-bleu-voile p-4 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="font-semibold text-bleu">Généré le</dt>
              <dd>{libelleGeneration(r)}</dd>
              {r.filtres.map((x) => (
                <div key={x.libelle} className="contents">
                  <dt className="font-semibold text-bleu">{x.libelle}</dt>
                  <dd>{x.valeur}</dd>
                </div>
              ))}
            </dl>
          </header>

          <section aria-label="Indicateurs" className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            {[
              { libelle: "Événements comptés", valeur: r.actuel.evenements, avant: r.precedent.evenements },
              { libelle: "Participations cumulées", valeur: r.actuel.participants, avant: r.precedent.participants },
              { libelle: "Jeunes bénéficiaires", valeur: r.actuel.jeunes, avant: r.precedent.jeunes },
              { libelle: "Communautés actives", valeur: r.communautes.actives, detail: `${fmt.format(r.actuel.communautesActives)} avec un événement compté` },
            ].map((k) => (
              <div key={k.libelle} className="rounded-xl border-l-4 border-bleu bg-fond p-4">
                <p className="surtitre text-gris">{k.libelle}</p>
                <p className="chiffre mt-2 text-4xl text-bleu">{fmt.format(k.valeur)}</p>
                <p className="mt-1 text-xs text-gris">
                  {"detail" in k ? k.detail : k.avant === 0 ? "Période précédente : aucune donnée" : `Période précédente : ${fmt.format(k.avant!)}`}
                </p>
              </div>
            ))}
          </section>

          {(r.actuel.enAttente > 0 && !f.inclureAttente) || r.actuel.sansJeunes > 0 ? (
            <div className="-mt-6 flex flex-col gap-1 text-sm">
              {r.actuel.enAttente > 0 && !f.inclureAttente && (
                <p className="text-ocre">
                  {fmt.format(r.actuel.enAttente)} bilan{r.actuel.enAttente > 1 ? "s" : ""} réalisé{r.actuel.enAttente > 1 ? "s" : ""} sur la période{" "}
                  {r.actuel.enAttente > 1 ? "attendent" : "attend"} la validation de l&apos;Institut et n&apos;{r.actuel.enAttente > 1 ? "entrent" : "entre"} pas dans ces chiffres.
                </p>
              )}
              {r.actuel.sansJeunes > 0 && (
                <p className="text-gris">
                  {fmt.format(r.actuel.sansJeunes)} événement(s) compté(s) sans effectif « jeunes » renseigné : ce total est un minimum.
                </p>
              )}
            </div>
          ) : null}

          <section
            aria-labelledby="titre-annuel"
            className="grid gap-8 xl:grid-cols-2"
          >
            <div>
              <h3 id="titre-annuel" className="font-bold">
                D&apos;une année sur l&apos;autre
              </h3>
              <p className="text-sm text-gris">
                Comparé à la même période un an plus tôt, du{" "}
                {fmtJour.format(r.comparaison.bornesAnPasse.du)} au{" "}
                {fmtJour.format(
                  new Date(
                    r.comparaison.bornesAnPasse.au.getTime() - 86_400_000,
                  ),
                )}
                .
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead>
                    <tr className="border-b border-trait text-gris">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Indicateur
                      </th>
                      <th
                        scope="col"
                        className="py-2 pr-3 text-right font-medium"
                      >
                        Période
                      </th>
                      <th
                        scope="col"
                        className="py-2 pr-3 text-right font-medium"
                      >
                        Un an avant
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Évolution
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        ["Événements", "evenements"],
                        ["Participations", "participants"],
                        ["Jeunes", "jeunes"],
                      ] as const
                    ).map(([libelle, cle]) => {
                      const apres = r.comparaison.actuel[cle];
                      const avant = r.comparaison.anPasse[cle];
                      const ev = evolution(avant, apres);
                      return (
                        <tr key={cle} className="border-b border-trait/60">
                          <th scope="row" className="py-2 pr-3 font-normal">
                            {libelle}
                          </th>
                          <td className="py-2 pr-3 text-right tabular-nums font-semibold">
                            {fmt.format(apres)}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {fmt.format(avant)}
                          </td>
                          <td
                            className={`py-2 text-right tabular-nums ${ev === null ? "text-gris" : ev >= 0 ? "text-vert" : "text-rouge-fonce"}`}
                          >
                            {ev === null
                              ? "sans référence"
                              : `${ev > 0 ? "+" : ""}${ev} %`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <Colonnes
              titre="Événements par année civile"
              sousTitre="Cinq dernières années, mêmes filtres et mêmes règles de comptage."
              points={r.comparaison.annees.map((a) => ({
                cle: String(a.annee),
                court: String(a.annee),
                long: `année ${a.annee}`,
                valeur: a.evenements,
              }))}
              unite={["événement", "événements"]}
            />
          </section>
          <div className="grid gap-8 xl:grid-cols-2">
            <Colonnes
              titre={`Événements par ${r.granularite}`}
              points={r.serie.map((s) => ({ cle: s.debut, ...libelleSerie(s.debut), valeur: s.evenements }))}
              unite={["événement", "événements"]}
            />
            <Colonnes
              titre={`Participations par ${r.granularite}`}
              points={r.serie.map((s) => ({ cle: s.debut, ...libelleSerie(s.debut), valeur: s.participants }))}
              unite={["participation", "participations"]}
            />
            <BarresClassees
              titre="Répartition par domaine"
              sousTitre="Un événement compte pour chacun des domaines de sa communauté."
              lignes={r.parDomaine.map((d) => ({ cle: d.domaine, libelle: d.domaine, valeur: d.evenements, detail: `${fmt.format(d.participants)} participations` }))}
            />
            <BarresClassees
              titre="Types d'événements"
              sousTitre="Nombre d'événements comptés par type."
              lignes={r.parType.map((t) => ({ cle: t.type, libelle: LIBELLES_TYPE_EVENEMENT[t.type], valeur: t.evenements, detail: `${fmt.format(t.participants)} participations` }))}
            />
          </div>

          <section aria-labelledby="titre-par-communaute">
            <h3 id="titre-par-communaute" className="font-bold">
              Par communauté
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-trait text-gris">
                    <th scope="col" className="py-2 font-semibold">Communauté</th>
                    <th scope="col" className="py-2 text-right font-semibold">Événements</th>
                    <th scope="col" className="py-2 text-right font-semibold">Participations</th>
                    <th scope="col" className="py-2 text-right font-semibold">Jeunes</th>
                  </tr>
                </thead>
                <tbody>
                  {r.parCommunaute.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 text-gris">
                        Aucun événement compté sur la période.
                      </td>
                    </tr>
                  ) : (
                    r.parCommunaute.map((c) => (
                      <tr key={c.id} className="border-b border-trait">
                        <td className="py-2">
                          <Link href={`/communautes/${c.id}`} className="lien">
                            {c.nom}
                          </Link>
                        </td>
                        <td className="py-2 text-right tabular-nums">{fmt.format(c.evenements)}</td>
                        <td className="py-2 text-right tabular-nums">{fmt.format(c.participants)}</td>
                        <td className="py-2 text-right tabular-nums">{fmt.format(c.jeunes)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="titre-liste">
            <h3 id="titre-liste" className="font-bold">
              Événements comptés
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-trait text-gris">
                    <th scope="col" className="py-2 font-semibold">Date</th>
                    <th scope="col" className="py-2 font-semibold">Événement</th>
                    <th scope="col" className="py-2 font-semibold">Communauté</th>
                    <th scope="col" className="py-2 text-right font-semibold">Particip.</th>
                    <th scope="col" className="py-2 text-right font-semibold">Jeunes</th>
                    <th scope="col" className="py-2 pl-3 font-semibold">Bilan</th>
                  </tr>
                </thead>
                <tbody>
                  {r.evenements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 text-gris">
                        Aucun événement compté sur la période.
                      </td>
                    </tr>
                  ) : (
                    r.evenements.slice(0, APERCU_EVENEMENTS).map((e) => (
                      <tr key={e.id} className="border-b border-trait">
                        <td className="whitespace-nowrap py-2">{fmtJour.format(e.debut)}</td>
                        <td className="py-2">
                          <Link href={`/evenements/${e.id}`} className="lien">
                            {e.titre}
                          </Link>
                          <span className="block text-xs text-gris">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
                        </td>
                        <td className="py-2">{e.communaute}</td>
                        <td className="py-2 text-right tabular-nums">{e.participants === null ? "" : fmt.format(e.participants)}</td>
                        <td className="py-2 text-right tabular-nums">{e.jeunes === null ? "n. r." : fmt.format(e.jeunes)}</td>
                        <td className="py-2 pl-3">{e.valideLe ? "Validé" : <span className="text-ocre">En attente</span>}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {r.evenements.length > APERCU_EVENEMENTS && (
              <p className="mt-2 text-sm text-gris">
                Aperçu limité aux {APERCU_EVENEMENTS} premiers. Les {fmt.format(r.evenements.length)} événements figurent dans le PDF et dans{" "}
                <a href={lienExport("excel")} className="lien">
                  le classeur Excel
                </a>
                .
              </p>
            )}
          </section>

          <section aria-labelledby="titre-definitions" className="border-t border-trait pt-6">
            <h3 id="titre-definitions" className="font-bold">
              Définitions et limites
            </h3>
            <dl className="mt-3 grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
              {r.definitions.map((d) => (
                <div key={d.terme}>
                  <dt className="font-semibold">{d.terme}</dt>
                  <dd className="text-gris">{d.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </article>

      {donneesIa && (
        <AssistantBrouillon
          action={actionBrouillonRapport}
          configuree={aiConfiguree(env)}
          modele={env.AI_MODEL}
          apercu={JSON.stringify(donneesIa.donnees, null, 2)}
          parametres={Object.fromEntries(parametres)}
          vide={donneesIa.vide}
        />
      )}
    </div>
  );
}
