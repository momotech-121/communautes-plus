import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { Monogramme } from "@/components/monogramme";
import { urlLogo } from "@/lib/logos";
import { getDb } from "@/db";
import { estAdmin, peutCreerCommunaute } from "@/lib/authz";
import { DOMAINES, STATUTS_COMMUNAUTE, type Domaine, type StatutCommunaute } from "@/lib/constantes";
import { listerCommunautes } from "@/server/communautes";
import { exigerActeurPage } from "@/server/session";
import { demonstrationPresente } from "@/server/vitrine";
import { RemiseEnVitrine } from "./vitrine";

export const metadata: Metadata = { title: "Communautés" };

type Recherche = { q?: string; domaine?: string; statut?: string; archives?: string; page?: string };

const fmt = new Intl.NumberFormat("fr-FR");

function lienPage(p: Recherche, page: number) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...p, page: String(page) })) if (v) u.set(k, v);
  return `/communautes?${u.toString()}`;
}

export default async function PageCommunautes({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const admin = estAdmin(acteur);
  const domaine = DOMAINES.includes(p.domaine as Domaine) ? (p.domaine as Domaine) : undefined;
  const statut = STATUTS_COMMUNAUTE.includes(p.statut as StatutCommunaute) ? (p.statut as StatutCommunaute) : undefined;
  const archivees = admin && p.archives === "1";
  const q = (p.q ?? "").slice(0, 100);

  const [r, vitrine] = await Promise.all([
    listerCommunautes(getDb(), acteur, { recherche: q, domaine, statut, archivees, page: Number(p.page) || 1 }),
    admin ? demonstrationPresente(getDb()) : false,
  ]);
  const filtre = Boolean(q || domaine || statut || archivees);
  const parametres: Recherche = { q, domaine, statut, archives: archivees ? "1" : undefined };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4 apparition">
        <div>
          <p className="surtitre text-vert">{admin ? "Répertoire" : "Mes communautés"}</p>
          <h1 className="titre-affiche mt-2 text-5xl">Communautés</h1>
          <p className="mt-2 text-gris">
            {admin ? "Toutes les communautés partenaires de l'Institut." : "Les communautés dont vous êtes responsable."}
          </p>
        </div>
        {peutCreerCommunaute(acteur) && (
          <Link href="/communautes/nouvelle" className="btn btn-primaire">
            Nouvelle communauté
          </Link>
        )}
      </header>

      <form role="search" action="/communautes" className="carte grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1fr)_auto_auto_auto] lg:items-end">
        <div>
          <label htmlFor="q" className="etiquette">
            Rechercher
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Nom, lieu, mot de la présentation" className="champ" />
        </div>
        <div>
          <label htmlFor="domaine" className="etiquette">
            Domaine
          </label>
          <select id="domaine" name="domaine" defaultValue={domaine ?? ""} className="champ">
            <option value="">Tous</option>
            {DOMAINES.map((d) => (
              <option key={d} value={d}>
                {d}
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
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {admin && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="archives" value="1" defaultChecked={archivees} className="size-4 accent-[var(--color-bleu)]" />
              Archives
            </label>
          )}
          <button type="submit" className="btn btn-secondaire">
            Filtrer
          </button>
          {filtre && (
            <Link href="/communautes" className="btn btn-discret">
              Effacer
            </Link>
          )}
        </div>
      </form>

      <section aria-labelledby="titre-liste">
        <h2 id="titre-liste" className="sr-only">
          Résultats
        </h2>
        <p className="mb-3 text-sm text-gris" aria-live="polite">
          {r.total} communauté{r.total > 1 ? "s" : ""}
          {archivees ? " archivée" + (r.total > 1 ? "s" : "") : ""}
          {filtre && !archivees ? " correspondant aux filtres" : ""}
        </p>

        {r.lignes.length === 0 ? (
          <div className="carte p-10 text-center">
            <p className="font-semibold">{filtre ? "Aucune communauté ne correspond." : "Aucune communauté pour le moment."}</p>
            {filtre ? (
              <Link href="/communautes" className="lien mt-2 inline-block">
                Effacer les filtres
              </Link>
            ) : (
              !admin && <p className="mt-2 text-gris">L&apos;Institut ne vous a pas encore attribué de communauté.</p>
            )}
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {r.lignes.map((c, i) => (
              <li key={c.id} className="apparition" style={{ animationDelay: `${i * 35}ms` }}>
                <Link
                  href={`/communautes/${c.id}`}
                  className="carte group flex h-full flex-col gap-4 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-bleu"
                >
                  <div className="flex items-start gap-4">
                    <ViewTransition name={`communaute-${c.id}`}>
                      <Monogramme nom={c.nom} domaine={c.domaines[0]} logo={urlLogo(c.id, c.logoMaj)} />
                    </ViewTransition>
                    <div className="min-w-0">
                      <p className="font-bold leading-tight group-hover:text-bleu">{c.nom}</p>
                      <p className="mt-1 truncate text-sm text-gris">{c.lieu ?? "Lieu non renseigné"}</p>
                    </div>
                  </div>
                  <ul className="flex flex-wrap gap-1.5" aria-label="Domaines">
                    {c.domaines.map((d) => (
                      <li key={d} className="bg-fond px-2 py-0.5 text-xs font-medium">
                        {d}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-trait pt-3 text-sm">
                    <span>
                      <span className="chiffre text-2xl text-bleu">{c.evenements}</span>{" "}
                      <span className="text-gris">événement{c.evenements > 1 ? "s" : ""} réalisé{c.evenements > 1 ? "s" : ""}</span>
                    </span>
                    {c.archiveeLe ? (
                      <span className="pastille bg-encre text-white">Archivée</span>
                    ) : c.statut === "inactive" ? (
                      <span className="pastille bg-fond text-gris">Inactive</span>
                    ) : c.effectif !== null ? (
                      <span className="text-gris">≈ {fmt.format(c.effectif)} membres</span>
                    ) : null}
                  </div>
                  {admin && (
                    <p className={`text-xs ${c.responsables.length ? "text-gris" : "font-semibold text-ocre"}`}>
                      {c.responsables.length ? `Responsable : ${c.responsables.join(", ")}` : "Sans responsable"}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {r.pages > 1 && (
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-1">
            {r.page > 1 && (
              <Link href={lienPage(parametres, r.page - 1)} className="btn btn-discret" rel="prev">
                Précédente
              </Link>
            )}
            {Array.from({ length: r.pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={lienPage(parametres, n)}
                aria-current={n === r.page ? "page" : undefined}
                className={`grid size-10 place-items-center font-semibold ${n === r.page ? "bg-bleu text-white" : "text-bleu hover:bg-bleu-voile"}`}
              >
                {n}
              </Link>
            ))}
            {r.page < r.pages && (
              <Link href={lienPage(parametres, r.page + 1)} className="btn btn-discret" rel="next">
                Suivante
              </Link>
            )}
          </nav>
        )}
      </section>
      {vitrine && <RemiseEnVitrine />}
    </div>
  );
}
