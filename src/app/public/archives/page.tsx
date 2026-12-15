import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { albumsPublics } from "@/server/medias";
import { PHOTOS } from "@/components/institut";
import { EnTetePage } from "../elements";
import { Galerie } from "../galerie";

export const metadata: Metadata = { title: "Archives" };
export const dynamic = "force-dynamic";

const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function ArchivesPubliques() {
  const albums = await albumsPublics(getDb(), { limite: 24, photosParAlbum: 8 });
  return (
    <div className="flex flex-col gap-12">
      <EnTetePage surtitre="Archives" titre="En images" photo={PHOTOS.mediatheque}>
        <p className="mt-3 max-w-2xl text-lg text-gris">
          Les photos partagées par les communautés après leurs événements. Chaque album renvoie à la page de l&apos;événement.
        </p>
      </EnTetePage>
      {albums.length === 0 ? (
        <p className="text-gris">Aucune photo publiée pour le moment.</p>
      ) : (
        albums.map((a) => (
          <section key={a.evenementId} aria-labelledby={`album-${a.evenementId}`} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-trait pb-3">
              <div>
                <p className="text-sm text-gris">
                  {fmtJour.format(a.debut)} · {a.communaute}
                </p>
                <h2 id={`album-${a.evenementId}`} className="text-2xl font-bold">
                  {a.titre}
                </h2>
              </div>
              <Link href={`/public/evenements/${a.evenementId}#photos`} className="lien text-sm font-semibold">
                {a.total > a.photos.length ? `Voir les ${a.total} photos` : "Voir l'événement"}
              </Link>
            </div>
            <Galerie photos={a.photos} titre={a.titre} />
          </section>
        ))
      )}
    </div>
  );
}
