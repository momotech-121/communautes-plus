import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { agendaPublic, communautesPubliques } from "@/server/publication";
import { lireFiltresAgenda } from "@/lib/validation/agenda";
import { getEnv } from "@/lib/env";
import { PHOTOS } from "@/components/institut";
import { AgendaParMois, EnTetePage } from "../elements";
import { AbonnementAgenda } from "./abonnement";
import { FiltresAgenda } from "./filtres";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

export default async function AgendaPublic({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const quand = sp.quand === "passes" ? "passes" : "a_venir";
  const page = Number.parseInt(String(sp.page ?? "1"), 10) || 1;
  const filtres = lireFiltresAgenda(sp);
  const [r, communautes] = await Promise.all([agendaPublic(getDb(), quand, page, new Date(), filtres), communautesPubliques(getDb())]);
  // Les liens gardent les filtres en cours : on change de période ou de page sans les perdre.
  const avecFiltres = (extra: Record<string, string>) => {
    const p = new URLSearchParams(extra);
    for (const [k, v] of Object.entries(filtres)) if (v) p.set(k, v);
    const qs = p.toString();
    return qs ? `/public/agenda?${qs}` : "/public/agenda";
  };
  const lien = (p: number) => avecFiltres({ ...(quand === "passes" ? { quand } : {}), page: String(p) });
  const onglet = (actif: boolean) => `rounded-lg px-4 py-2 text-base font-bold transition-colors ${actif ? "bg-bleu text-white" : "text-gris hover:bg-bleu-voile hover:text-bleu"}`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-6">
        <EnTetePage surtitre="Agenda public" titre={quand === "passes" ? "Ils ont eu lieu" : "À venir"} photo={quand === "passes" ? PHOTOS.communaute : PHOTOS.scene}>
          <p className="mt-3 max-w-2xl text-lg text-gris">
            {quand === "passes"
              ? "Les événements passés des communautés, avec leurs photos quand elles ont été partagées et le nombre de participants une fois le bilan validé."
              : "Les prochains rendez-vous des communautés tech de Lomé, ouverts au public."}
          </p>
        </EnTetePage>
        <AbonnementAgenda
          webcal={`webcal://${new URL(getEnv().BETTER_AUTH_URL).host}/public/agenda.ics`}
          https={new URL(
            "/public/agenda.ics",
            getEnv().BETTER_AUTH_URL,
          ).toString()}
        />
        <nav aria-label="Période" className="flex gap-2">
          <Link href={avecFiltres({})} scroll={false} aria-current={quand === "a_venir" ? "page" : undefined} className={onglet(quand === "a_venir")}>
            À venir
          </Link>
          <Link href={avecFiltres({ quand: "passes" })} scroll={false} aria-current={quand === "passes" ? "page" : undefined} className={onglet(quand === "passes")}>
            Passés
          </Link>
        </nav>
        <FiltresAgenda quand={quand} valeurs={filtres} communautes={communautes.map((c) => ({ slug: c.slug, nom: c.nom }))} total={r.total} />
      </header>

      {r.lignes.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <p className="text-lg font-bold">
            {filtres.type || filtres.communaute || filtres.q
              ? "Aucun événement ne correspond à ces filtres."
              : quand === "passes"
                ? "Aucun événement passé publié."
                : "Aucun événement public annoncé pour le moment."}
          </p>
          <p className="mt-2 text-gris">
            {quand === "passes" ? (
              <Link href={avecFiltres({})} className="font-semibold text-bleu hover:underline">
                Voir les événements à venir
              </Link>
            ) : (
              <Link href={avecFiltres({ quand: "passes" })} className="font-semibold text-bleu hover:underline">
                Voir les événements passés
              </Link>
            )}
          </p>
        </div>
      ) : (
        <AgendaParMois evenements={r.lignes} />
      )}

      {r.pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-4 text-sm">
          {r.page > 1 && (
            <Link href={lien(r.page - 1)} className="btn btn-secondaire min-h-9 px-4">
              Précédent
            </Link>
          )}
          <span className="text-gris">
            Page {r.page} sur {r.pages}
          </span>
          {r.page < r.pages && (
            <Link href={lien(r.page + 1)} className="btn btn-secondaire min-h-9 px-4">
              Suivant
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
