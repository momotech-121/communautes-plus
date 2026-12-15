import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { LIBELLES_RESEAU, RESEAUX } from "@/lib/validation/communautes";
import { communautePublique } from "@/server/publication";
import { albumsPublics } from "@/server/medias";
import { FilAriane, GrilleEvenements, LigneEvenement, TitreSection } from "../../elements";
import { Galerie } from "../../galerie";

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
  const albums = await albumsPublics(getDb(), { communauteSlug: c.slug, limite: 6, photosParAlbum: 6 });
  const liens = RESEAUX.filter((r) => typeof c.liens[r] === "string" && /^https:\/\//.test(c.liens[r]!));

  return (
    <div className="flex flex-col gap-12">
      <header>
        <FilAriane etapes={[{ href: "/public/communautes", libelle: "Communautés" }]} courant={c.nom} />

        <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end">
          <Monogramme nom={c.nom} domaine={c.domaines[0]} logo={c.logo} taille="xl" />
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

      <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        {c.description ? <p className="whitespace-pre-line text-lg leading-relaxed">{c.description}</p> : <span />}
        {liens.length > 0 && (
          <aside className="self-start rounded-2xl border border-trait bg-white p-6">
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

      <section aria-labelledby="titre-a-venir" className="flex flex-col gap-6">
        <TitreSection id="titre-a-venir" surtitre="Agenda" titre="À venir" />
        {c.aVenir.length === 0 ? (
          <p className="text-gris">Pas d&apos;événement public annoncé pour le moment.</p>
        ) : (
          <GrilleEvenements evenements={c.aVenir} />
        )}
      </section>

      {albums.length > 0 && (
        <section aria-labelledby="titre-archives" className="flex flex-col gap-8">
          <TitreSection id="titre-archives" surtitre="Archives" titre="En images" />
          {albums.map((a) => (
            <div key={a.evenementId} className="flex flex-col gap-3">
              <Link href={`/public/evenements/${a.evenementId}#photos`} className="font-bold hover:text-bleu">
                {a.titre} <span className="font-normal text-gris">· {a.total} photo{a.total > 1 ? "s" : ""}</span>
              </Link>
              <Galerie photos={a.photos} titre={a.titre} colonnes="grid-cols-3 sm:grid-cols-4 lg:grid-cols-6" />
            </div>
          ))}
        </section>
      )}

      {c.passes.length > 0 && (
        <section aria-labelledby="titre-passes" className="flex flex-col gap-2">
          <TitreSection id="titre-passes" surtitre="Historique" titre="Déjà organisés" />
          <ul className="divide-y divide-trait">
            {c.passes.map((e) => (
              <LigneEvenement key={e.id} e={e} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
