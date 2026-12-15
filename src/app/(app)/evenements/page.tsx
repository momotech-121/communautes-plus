import type { Metadata } from "next";
import Link from "next/link";
import { Alerte } from "@/components/formulaire";
import { teinteDomaine } from "@/components/monogramme";
import { getDb } from "@/db";
import { estAdmin } from "@/lib/authz";
import {
  LIBELLES_STATUT_EVENEMENT,
  LIBELLES_TYPE_EVENEMENT,
  STATUTS_EVENEMENT,
  TYPES_EVENEMENT,
  type StatutEvenement,
  type TypeEvenement,
} from "@/lib/constantes";
import { communautesPourEvenement, compterAValider, listerEvenements } from "@/server/evenements";
import { exigerActeurPage } from "@/server/session";
import { STYLE_STATUT } from "./statut";

export const metadata: Metadata = { title: "Événements" };

type Recherche = { q?: string; communaute?: string; type?: string; statut?: string; du?: string; au?: string; avalider?: string; page?: string; ok?: string };

const fmt = new Intl.NumberFormat("fr-FR");
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", timeZone: "UTC" });
const fmtJourSemaine = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

const dateValide = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? v : undefined);

function lien(p: Recherche, sur: Partial<Recherche>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, ok: undefined, ...sur })) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `/evenements?${s}` : "/evenements";
}

export default async function PageEvenements({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const db = getDb();
  const admin = estAdmin(acteur);
  const communautes = await communautesPourEvenement(db, acteur);

  const communaute = communautes.some((c) => c.id === p.communaute) || (admin && /^[0-9a-f-]{36}$/.test(p.communaute ?? "")) ? p.communaute : undefined;
  const type = TYPES_EVENEMENT.includes(p.type as TypeEvenement) ? (p.type as TypeEvenement) : undefined;
  const statut = STATUTS_EVENEMENT.includes(p.statut as StatutEvenement) ? (p.statut as StatutEvenement) : undefined;
  const du = dateValide(p.du);
  const au = dateValide(p.au);
  const aValider = admin && p.avalider === "1";
  const q = (p.q ?? "").slice(0, 100);

  const [r, enAttente] = await Promise.all([
    listerEvenements(db, acteur, {
      recherche: q,
      communaute,
      type,
      statut,
      du: du ? new Date(`${du}T00:00:00Z`) : undefined,
      // « au » inclus : on prend jusqu'au lendemain minuit.
      au: au ? new Date(Date.parse(`${au}T00:00:00Z`) + 86400000) : undefined,
      aValider,
      page: Number(p.page) || 1,
    }),
    compterAValider(db, acteur),
  ]);
  const parametres: Recherche = { q: q || undefined, communaute, type, statut, du, au, avalider: aValider ? "1" : undefined };
  const filtre = Object.values(parametres).some(Boolean);

  // Regroupement par mois pour la lecture en agenda.
  const mois = new Map<string, typeof r.lignes>();
  for (const e of r.lignes) {
    const cle = fmtMois.format(e.debut);
    mois.set(cle, [...(mois.get(cle) ?? []), e]);
  }

  return (
    <div className="flex flex-col gap-8">
      {p.ok === "supprime" && <Alerte type="succes">Brouillon supprimé.</Alerte>}
      <header className="flex flex-wrap items-end justify-between gap-4 apparition">
        <div>
          <p className="surtitre text-vert">Programmation</p>
          <h1 className="titre-affiche mt-2 text-5xl">Événements</h1>
          <p className="mt-2 text-gris">
            {admin ? "Tous les événements déclarés par les communautés." : "Les événements de vos communautés : déclarez, complétez le bilan, transmettez le compte rendu."}
          </p>
        </div>
        {communautes.length > 0 && (
          <Link href={`/evenements/nouveau${communaute ? `?communaute=${communaute}` : ""}`} className="btn btn-primaire">
            Déclarer un événement
          </Link>
        )}
      </header>

      {admin && enAttente > 0 && (
        <Link
          href={lien({}, { avalider: aValider ? undefined : "1" })}
          className={`flex items-center justify-between gap-4 rounded-xl border-l-4 border-terre p-4 transition-colors ${aValider ? "bg-terre text-white" : "bg-terre-voile hover:bg-terre hover:text-white"}`}
        >
          <span>
            <span className="chiffre text-3xl">{enAttente}</span>{" "}
            <span className="font-semibold">événement{enAttente > 1 ? "s" : ""} réalisé{enAttente > 1 ? "s" : ""} à valider</span>
          </span>
          <span className="text-sm font-semibold underline underline-offset-4">{aValider ? "Tout afficher" : "Voir la file"}</span>
        </Link>
      )}

      <form role="search" action="/evenements" className="carte grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="sm:col-span-2">
          <label htmlFor="q" className="etiquette">
            Rechercher
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Titre, lieu, description" className="champ" />
        </div>
        {communautes.length > 1 && (
          <div className="sm:col-span-2">
            <label htmlFor="communaute" className="etiquette">
              Communauté
            </label>
            <select id="communaute" name="communaute" defaultValue={communaute ?? ""} className="champ">
              <option value="">Toutes</option>
              {communautes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="type" className="etiquette">
            Type
          </label>
          <select id="type" name="type" defaultValue={type ?? ""} className="champ">
            <option value="">Tous</option>
            {TYPES_EVENEMENT.map((t) => (
              <option key={t} value={t}>
                {LIBELLES_TYPE_EVENEMENT[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="statut" className="etiquette">
            Statut
          </label>
          <select id="statut" name="statut" defaultValue={statut ?? ""} className="champ">
            <option value="">Tous</option>
            {STATUTS_EVENEMENT.map((s) => (
              <option key={s} value={s}>
                {LIBELLES_STATUT_EVENEMENT[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="du" className="etiquette">
            Du
          </label>
          <input id="du" name="du" type="date" defaultValue={du} className="champ" />
        </div>
        <div>
          <label htmlFor="au" className="etiquette">
            Au
          </label>
          <input id="au" name="au" type="date" defaultValue={au} className="champ" />
        </div>
        {aValider && <input type="hidden" name="avalider" value="1" />}
        <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4 lg:justify-end">
          <button type="submit" className="btn btn-secondaire">
            Filtrer
          </button>
          {filtre && (
            <Link href="/evenements" className="btn btn-discret">
              Effacer
            </Link>
          )}
        </div>
      </form>

      <section aria-labelledby="titre-agenda">
        <h2 id="titre-agenda" className="sr-only">
          Agenda
        </h2>
        <p className="mb-3 text-sm text-gris" aria-live="polite">
          {r.total} événement{r.total > 1 ? "s" : ""}
          {filtre ? " correspondant aux filtres" : ""}
        </p>

        {r.lignes.length === 0 ? (
          <div className="carte p-10 text-center">
            <p className="font-semibold">{filtre ? "Aucun événement ne correspond." : "Aucun événement pour le moment."}</p>
            {filtre ? (
              <Link href="/evenements" className="lien mt-2 inline-block">
                Effacer les filtres
              </Link>
            ) : (
              communautes.length > 0 && (
                <Link href="/evenements/nouveau" className="lien mt-2 inline-block">
                  Déclarer le premier
                </Link>
              )
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {[...mois].map(([nomMois, liste]) => (
              <section key={nomMois} aria-label={nomMois}>
                <h3 className="titre-affiche sticky top-0 z-[1] border-b border-trait bg-fond/95 py-2 text-2xl backdrop-blur">{nomMois}</h3>
                <ol className="divide-y divide-trait">
                  {liste.map((e) => (
                    <li key={e.id}>
                      <Link href={`/evenements/${e.id}`} className="group grid grid-cols-[4rem_1fr] gap-4 py-4 transition-colors hover:bg-papier sm:grid-cols-[5rem_1fr_auto]">
                        <span className="flex flex-col items-center justify-center border-r-4 pr-2" style={{ borderColor: teinteDomaine(e.domaine ?? undefined) }}>
                          <span className="text-xs uppercase text-gris">{fmtJourSemaine.format(e.debut)}</span>
                          <span className="chiffre text-3xl leading-none">{fmtJour.format(e.debut)}</span>
                          <span className="text-xs text-gris">{fmtHeure.format(e.debut)}</span>
                        </span>
                        <span className="min-w-0">
                          <span className={`block font-bold group-hover:text-bleu ${e.statut === "annule" ? "line-through decoration-1" : ""}`}>{e.titre}</span>
                          <span className="mt-0.5 block truncate text-sm text-gris">
                            {e.communaute} · {LIBELLES_TYPE_EVENEMENT[e.type]}
                            {e.lieu && ` · ${e.lieu}`}
                          </span>
                          <span className="mt-2 flex flex-wrap gap-1.5 sm:hidden">
                            <Pastilles e={e} />
                          </span>
                        </span>
                        <span className="hidden flex-col items-end justify-center gap-1.5 sm:flex">
                          <span className="flex gap-1.5">
                            <Pastilles e={e} />
                          </span>
                          {e.participants !== null && <span className="text-sm text-gris">{fmt.format(e.participants)} participants</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}

        {r.pages > 1 && (
          <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-center gap-1">
            {r.page > 1 && (
              <Link href={lien(parametres, { page: String(r.page - 1) })} className="btn btn-discret" rel="prev">
                Précédente
              </Link>
            )}
            <span className="px-3 text-sm text-gris">
              Page {r.page} sur {r.pages}
            </span>
            {r.page < r.pages && (
              <Link href={lien(parametres, { page: String(r.page + 1) })} className="btn btn-discret" rel="next">
                Suivante
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}

function Pastilles({ e }: { e: { statut: StatutEvenement; valideLe: Date | null; pieces: number } }) {
  return (
    <>
      <span className={`pastille ${STYLE_STATUT[e.statut]}`}>{LIBELLES_STATUT_EVENEMENT[e.statut]}</span>
      {e.statut === "realise" && (e.valideLe ? <span className="pastille bg-bleu text-white">Validé</span> : <span className="pastille bg-ocre-voile text-ocre">À valider</span>)}
      {e.pieces > 0 && <span className="pastille bg-fond text-gris">{e.pieces} PJ</span>}
    </>
  );
}
