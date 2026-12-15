import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { agendaPublic } from "@/server/publication";
import { LigneEvenement } from "../elements";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

export default async function AgendaPublic({ searchParams }: { searchParams: Promise<{ quand?: string; page?: string }> }) {
  const sp = await searchParams;
  const quand = sp.quand === "passes" ? "passes" : "a_venir";
  const page = Number.parseInt(sp.page ?? "1", 10) || 1;
  const r = await agendaPublic(getDb(), quand, page);
  const lien = (p: number) => `/public/agenda?${new URLSearchParams({ ...(quand === "passes" ? { quand } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="surtitre text-rouge">Agenda public</p>
        <h1 className="titre-affiche mt-2 text-5xl">{quand === "passes" ? "Événements passés" : "À venir"}</h1>
        <nav aria-label="Période" className="mt-6 flex gap-2">
          <Link href="/public/agenda" aria-current={quand === "a_venir" ? "page" : undefined} className={`btn min-h-9 px-4 ${quand === "a_venir" ? "btn-primaire" : "btn-secondaire"}`}>
            À venir
          </Link>
          <Link href="/public/agenda?quand=passes" aria-current={quand === "passes" ? "page" : undefined} className={`btn min-h-9 px-4 ${quand === "passes" ? "btn-primaire" : "btn-secondaire"}`}>
            Passés
          </Link>
        </nav>
      </header>

      {r.lignes.length === 0 ? (
        <p className="text-gris">{quand === "passes" ? "Aucun événement passé publié." : "Aucun événement public annoncé pour le moment."}</p>
      ) : (
        <ul className="divide-y divide-trait border-y border-trait">
          {r.lignes.map((e) => (
            <LigneEvenement key={e.id} e={e} />
          ))}
        </ul>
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
