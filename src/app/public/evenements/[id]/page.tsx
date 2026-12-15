import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { schemaUuid } from "@/lib/validation/comptes";
import { mediasPublicsEvenement } from "@/server/medias";
import { evenementPublic } from "@/server/publication";
import { BlocDate, urlImage } from "../../elements";
import { Galerie } from "../../galerie";

export const dynamic = "force-dynamic";

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

async function charger(id: string) {
  if (!schemaUuid.safeParse(id).success) return null;
  return evenementPublic(getDb(), id);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const e = await charger((await params).id);
  return { title: e?.titre ?? "Événement" };
}

export default async function EvenementPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const e = await charger((await params).id);
  if (!e) notFound();
  const medias = await mediasPublicsEvenement(getDb(), e.id);
  const affiche = medias.find((m) => m.type === "affiche");
  const photos = medias.filter((m) => m.type === "photo");
  const memeJour = fmtJour.format(e.debut) === fmtJour.format(e.fin);
  const passe = e.fin < new Date();
  const annule = e.statut === "annule";

  return (
    <article className="flex flex-col gap-12">
      <div className={`grid gap-10 ${affiche ? "lg:grid-cols-[1.3fr_1fr]" : ""}`}>
        <header className="flex flex-col gap-6">
          <Link href={passe ? "/public/agenda?quand=passes" : "/public/agenda"} className="lien text-sm">
            Agenda
          </Link>
          <div className="flex flex-wrap gap-1.5">
            <span className="pastille bg-bleu-voile text-bleu">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
            {annule && <span className="pastille bg-rouge text-white">Annulé</span>}
            {passe && !annule && <span className="pastille bg-fond text-gris">Passé</span>}
          </div>
          <h1 className={`titre-affiche text-4xl sm:text-6xl ${annule ? "line-through decoration-4" : ""}`}>{e.titre}</h1>

          <dl className="grid gap-4 border-y border-trait py-5 sm:grid-cols-2">
            <div className="flex items-center gap-4">
              <BlocDate date={e.debut} />
              <div>
                <dt className="sr-only">Date</dt>
                <dd className="font-semibold first-letter:uppercase">{fmtJour.format(e.debut)}</dd>
                <dd className="text-gris">
                  {fmtHeure.format(e.debut)}
                  {memeJour ? ` à ${fmtHeure.format(e.fin)}` : ` au ${fmtJour.format(e.fin)}, ${fmtHeure.format(e.fin)}`}
                </dd>
              </div>
            </div>
            {e.lieu && (
              <div>
                <dt className="surtitre text-gris">Lieu</dt>
                <dd className="mt-1 font-semibold">{e.lieu}</dd>
              </div>
            )}
          </dl>

          {e.description && <p className="whitespace-pre-line text-lg leading-relaxed">{e.description}</p>}

          <p className="border-l-4 border-rouge pl-4">
            Organisé par{" "}
            {e.communauteSlug ? (
              <Link href={`/public/communautes/${e.communauteSlug}`} className="lien font-bold">
                {e.communaute}
              </Link>
            ) : (
              <span className="font-bold">{e.communaute}</span>
            )}
            , avec l&apos;Institut français du Togo.
          </p>
        </header>

        {affiche && (
          <figure className="self-start lg:sticky lg:top-6">
            <a href={urlImage(affiche.id, false)} target="_blank" rel="noopener" className="block border border-trait bg-white p-2 shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée */}
              <img src={urlImage(affiche.id, false)} alt={`Affiche de ${e.titre}`} width={affiche.largeur} height={affiche.hauteur} className="h-auto w-full" />
            </a>
            <figcaption className="mt-2 text-sm text-gris">Affiche de l&apos;événement, à ouvrir en grand.</figcaption>
          </figure>
        )}
      </div>

      {photos.length > 0 && (
        <section id="photos" aria-labelledby="titre-photos" className="flex flex-col gap-5">
          <div className="border-b-2 border-encre pb-3">
            <p className="surtitre text-rouge">Archives</p>
            <h2 id="titre-photos" className="titre-affiche mt-1 text-3xl sm:text-4xl">
              Retour en images
            </h2>
          </div>
          <Galerie photos={photos} titre={e.titre} />
        </section>
      )}
    </article>
  );
}
