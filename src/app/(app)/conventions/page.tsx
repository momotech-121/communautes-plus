import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { aujourdhuiLome, joursAvant, LIBELLES_STATUT_CONVENTION, STATUTS_AFFICHES, type StatutAffiche } from "@/lib/conventions";
import { compterParStatut, listerConventions, optionsFormulaire } from "@/server/conventions";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { ReglageSeuils } from "./seuils";
import { delaiLisible, PastilleStatut } from "./statut";

export const metadata: Metadata = { title: "Conventions" };

type Recherche = { q?: string; statut?: string; communaute?: string; archives?: string; page?: string };

const fmtDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" });
const jourDe = (d: string) => new Date(`${d}T00:00:00Z`);

function lien(p: Recherche, sur: Partial<Recherche>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, ...sur })) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `/conventions?${s}` : "/conventions";
}

/** Barre de la période couverte, avec la position du jour : on lit l'avancement d'un coup d'œil. */
function Periode({ debut, fin, aujourdhui, statut }: { debut: string; fin: string; aujourdhui: string; statut: StatutAffiche }) {
  const total = Math.max(1, joursAvant(fin, debut));
  const ecoule = Math.min(Math.max(joursAvant(aujourdhui, debut), 0), total);
  const couleur = statut === "expiree" ? "bg-rouge-fonce" : statut === "expire_bientot" ? "bg-ocre" : statut === "resiliee" ? "bg-gris" : "bg-bleu";
  return (
    <div className="mt-2 h-1 w-full bg-fond" aria-hidden>
      <div className={`h-full ${couleur}`} style={{ width: `${(ecoule / total) * 100}%` }} />
    </div>
  );
}

export default async function PageConventions({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const db = getDb();
  const statut = STATUTS_AFFICHES.includes(p.statut as StatutAffiche) ? (p.statut as StatutAffiche) : undefined;
  const archivees = p.archives === "1";
  const q = (p.q ?? "").slice(0, 100);

  // Un responsable reçoit une page introuvable, et la tentative est journalisée.
  const { r, compteurs, options } = await ouIntrouvable({ acteurId: acteur.id, ressource: "convention" }, async () => {
    const options = await optionsFormulaire(db, acteur);
    const communaute = options.communautes.some((c) => c.id === p.communaute) ? p.communaute : undefined;
    const [r, compteurs] = await Promise.all([
      listerConventions(db, acteur, { recherche: q, statut, communaute, archivees, page: Number(p.page) || 1 }),
      compterParStatut(db, acteur),
    ]);
    return { r, compteurs, options: { ...options, communaute } };
  });
  const parametres: Recherche = { q: q || undefined, statut, communaute: options.communaute, archives: archivees ? "1" : undefined };
  const filtre = Object.values(parametres).some(Boolean);
  const aujourdhui = aujourdhuiLome();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4 apparition">
        <div>
          <p className="surtitre flex items-center gap-2 text-vert">
            <span aria-hidden className="inline-block size-2 rounded-full bg-vert-vif" />
            Espace confidentiel
          </p>
          <h1 className="titre-affiche mt-2 text-5xl">Conventions</h1>
          <p className="mt-2 max-w-2xl text-gris">
            Réservé à l&apos;Institut. Les responsables de communauté n&apos;y ont pas accès ; chaque consultation et chaque téléchargement sont journalisés.
          </p>
        </div>
        <Link href="/conventions/nouvelle" className="btn btn-primaire">
          Nouvelle convention
        </Link>
      </header>

      <nav aria-label="Filtrer par statut" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 apparition [animation-delay:60ms]">
        {STATUTS_AFFICHES.map((s) => {
          const actif = statut === s;
          return (
            <Link
              key={s}
              href={lien({ ...parametres, page: undefined }, { statut: actif ? undefined : s })}
              aria-current={actif ? "true" : undefined}
              className={`carte flex flex-col gap-1 p-4 transition-colors ${actif ? "border-bleu bg-bleu text-white" : "hover:border-bleu"}`}
            >
              <span className={`chiffre text-3xl ${actif ? "" : s === "expiree" ? "text-rouge-fonce" : s === "expire_bientot" ? "text-ocre" : "text-bleu"}`}>{compteurs[s]}</span>
              <span className="text-sm font-semibold">{LIBELLES_STATUT_CONVENTION[s]}</span>
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <form role="search" action="/conventions" className="carte grid gap-4 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            {statut && <input type="hidden" name="statut" value={statut} />}
            <div>
              <label htmlFor="q" className="etiquette">
                Rechercher
              </label>
              <input id="q" name="q" defaultValue={q} placeholder="Référence, objet, communauté" className="champ" />
            </div>
            <div>
              <label htmlFor="communaute" className="etiquette">
                Communauté
              </label>
              <select id="communaute" name="communaute" defaultValue={options.communaute ?? ""} className="champ">
                <option value="">Toutes</option>
                {options.communautes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="archives" value="1" defaultChecked={archivees} className="size-4 accent-[var(--color-bleu)]" />
                Archives
              </label>
              <button type="submit" className="btn btn-secondaire">
                Filtrer
              </button>
              {filtre && (
                <Link href="/conventions" className="btn btn-discret">
                  Effacer
                </Link>
              )}
            </div>
          </form>

          <p className="text-sm text-gris" aria-live="polite">
            {r.total} convention{r.total > 1 ? "s" : ""}
            {archivees ? " archivée" + (r.total > 1 ? "s" : "") : ""}
            {statut ? ` « ${LIBELLES_STATUT_CONVENTION[statut].toLowerCase()} »` : ""}
          </p>

          {r.lignes.length === 0 ? (
            <div className="carte p-10 text-center">
              <p className="font-semibold">{filtre ? "Aucune convention ne correspond." : "Aucune convention enregistrée."}</p>
              {filtre && (
                <Link href="/conventions" className="lien mt-2 inline-block">
                  Effacer les filtres
                </Link>
              )}
            </div>
          ) : (
            <div className="carte overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-trait">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Référence</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Communauté</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Échéance</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Statut</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Suivi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-trait">
                  {r.lignes.map((c) => (
                    <tr key={c.id} className="hover:bg-fond">
                      <td className="px-4 py-3">
                        <Link href={`/conventions/${c.id}`} className="font-mono font-bold text-bleu hover:underline">
                          {c.reference}
                        </Link>
                        {!c.fichier && <span className="ml-2 text-xs text-ocre">sans fichier</span>}
                      </td>
                      <td className="px-4 py-3">{c.communaute}</td>
                      <td className="w-48 px-4 py-3">
                        <span className="font-semibold">{fmtDate.format(jourDe(c.expiresAt))}</span>
                        {c.status === "active" && <span className="block text-xs text-gris">{delaiLisible(c.expiresAt, aujourdhui)}</span>}
                        <Periode debut={c.startsAt} fin={c.expiresAt} aujourdhui={aujourdhui} statut={c.statut} />
                      </td>
                      <td className="px-4 py-3">
                        <PastilleStatut statut={c.statut} />
                      </td>
                      <td className="px-4 py-3 text-gris">{c.suivi ?? "Non attribué"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {r.pages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-center gap-3">
              {r.page > 1 && (
                <Link href={lien(parametres, { page: String(r.page - 1) })} className="btn btn-discret" rel="prev">
                  Précédente
                </Link>
              )}
              <span className="text-sm text-gris">
                Page {r.page} sur {r.pages}
              </span>
              {r.page < r.pages && (
                <Link href={lien(parametres, { page: String(r.page + 1) })} className="btn btn-discret" rel="next">
                  Suivante
                </Link>
              )}
            </nav>
          )}
        </div>

        <aside className="carte self-start p-6" aria-labelledby="titre-alertes">
          <h2 id="titre-alertes" className="surtitre text-gris">
            Alertes d&apos;échéance (jours)
          </h2>
          <div className="mt-4">
            <ReglageSeuils seuils={r.seuils} />
          </div>
        </aside>
      </div>
    </div>
  );
}
