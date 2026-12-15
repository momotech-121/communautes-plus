import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { agendaPublic } from "@/server/publication";
import { getEnv } from "@/lib/env";
import { GrilleEvenements } from "../elements";
import { AbonnementAgenda } from "./abonnement";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

export default async function AgendaPublic({ searchParams }: { searchParams: Promise<{ quand?: string; page?: string }> }) {
  const sp = await searchParams;
  const quand = sp.quand === "passes" ? "passes" : "a_venir";
  const page = Number.parseInt(sp.page ?? "1", 10) || 1;
  const r = await agendaPublic(getDb(), quand, page);
  const lien = (p: number) => `/public/agenda?${new URLSearchParams({ ...(quand === "passes" ? { quand } : {}), page: String(p) })}`;
  const onglet = (actif: boolean) => `border-b-4 px-1 pb-2 text-lg font-bold ${actif ? "border-rouge text-encre" : "border-transparent text-gris hover:text-bleu"}`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-6">
        <div>
          <p className="surtitre text-rouge">Agenda public</p>
          <h1 className="titre-affiche mt-2 text-5xl sm:text-6xl">{quand === "passes" ? "Ils ont eu lieu" : "À venir"}</h1>
          <p className="mt-3 max-w-2xl text-gris">
            {quand === "passes"
              ? "Les événements passés des communautés, avec leurs photos quand elles ont été partagées."
              : "Les prochains rendez-vous des communautés tech de Lomé, ouverts au public."}
          </p>
        </div>
        <AbonnementAgenda
          webcal={`webcal://${new URL(getEnv().BETTER_AUTH_URL).host}/public/agenda.ics`}
          https={new URL(
            "/public/agenda.ics",
            getEnv().BETTER_AUTH_URL,
          ).toString()}
        />
        <nav aria-label="Période" className="flex gap-6 border-b border-trait">
          <Link href="/public/agenda" aria-current={quand === "a_venir" ? "page" : undefined} className={onglet(quand === "a_venir")}>
            À venir
          </Link>
          <Link href="/public/agenda?quand=passes" aria-current={quand === "passes" ? "page" : undefined} className={onglet(quand === "passes")}>
            Passés
          </Link>
        </nav>
      </header>

      {r.lignes.length === 0 ? (
        <p className="text-gris">{quand === "passes" ? "Aucun événement passé publié." : "Aucun événement public annoncé pour le moment."}</p>
      ) : (
        <GrilleEvenements evenements={r.lignes} />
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
