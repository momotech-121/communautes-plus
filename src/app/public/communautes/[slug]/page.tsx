import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { LIBELLES_RESEAU, RESEAUX } from "@/lib/validation/communautes";
import { communautePublique } from "@/server/publication";
import { LigneEvenement } from "../../elements";

export const dynamic = "force-dynamic";

const SLUG = /^[a-z0-9-]{1,80}$/;
const charger = async (slug: string) => (SLUG.test(slug) ? communautePublique(getDb(), slug) : null);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await charger((await params).slug);
  return { title: c?.nom ?? "Communauté" };
}

export default async function CommunautePublique({ params }: { params: Promise<{ slug: string }> }) {
  const c = await charger((await params).slug);
  if (!c) notFound();
  const liens = RESEAUX.filter((r) => typeof c.liens[r] === "string" && /^https:\/\//.test(c.liens[r]!));

  return (
    <div className="flex flex-col gap-10">
      <header>
        <Link href="/public/communautes" className="lien text-sm">
          Communautés
        </Link>
        <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end">
          <Monogramme nom={c.nom} domaine={c.domaines[0]} taille="xl" />
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              {c.domaines.map((d) => (
                <span key={d} className="pastille bg-bleu-voile text-bleu">
                  {d}
                </span>
              ))}
              {!c.active && <span className="pastille bg-fond text-gris">En pause</span>}
            </div>
            <h1 className="titre-affiche mt-3 text-4xl sm:text-6xl">{c.nom}</h1>
            {c.lieu && <p className="mt-2 text-gris">{c.lieu}</p>}
          </div>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-10">
          {c.description && <p className="whitespace-pre-line text-lg leading-relaxed">{c.description}</p>}
          <section aria-labelledby="titre-a-venir">
            <h2 id="titre-a-venir" className="titre-affiche text-3xl">
              À venir
            </h2>
            {c.aVenir.length === 0 ? (
              <p className="mt-4 text-gris">Pas d&apos;événement public annoncé pour le moment.</p>
            ) : (
              <ul className="mt-2 divide-y divide-trait">
                {c.aVenir.map((e) => (
                  <LigneEvenement key={e.id} e={e} />
                ))}
              </ul>
            )}
          </section>
          {c.passes.length > 0 && (
            <section aria-labelledby="titre-passes">
              <h2 id="titre-passes" className="titre-affiche text-3xl">
                Déjà organisés
              </h2>
              <ul className="mt-2 divide-y divide-trait">
                {c.passes.map((e) => (
                  <LigneEvenement key={e.id} e={e} />
                ))}
              </ul>
            </section>
          )}
        </div>
        {liens.length > 0 && (
          <aside className="carte self-start p-6">
            <h2 className="surtitre text-gris">Suivre la communauté</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {liens.map((r) => (
                <li key={r}>
                  <a href={c.liens[r]} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-secondaire min-h-9 px-3 text-sm">
                    {LIBELLES_RESEAU[r]}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
