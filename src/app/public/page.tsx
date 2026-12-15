import type { Metadata } from "next";
import Link from "next/link";
import { Constellation } from "@/components/constellation";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { albumsPublics } from "@/server/medias";
import { agendaPublic, chiffresPublics, communautesPubliques } from "@/server/publication";
import { dateLongue, GrilleEvenements, heure, TitreSection, urlImage, Visuel } from "./elements";

export const metadata: Metadata = { title: { absolute: "Communautés+ · Communautés tech de Lomé" } };
export const dynamic = "force-dynamic";

const fmt = new Intl.NumberFormat("fr-FR");

function Chiffre({ valeur, libelle, filet }: { valeur: number; libelle: string; filet: string }) {
  return (
    <div className={`border-t-4 ${filet} bg-white p-5`}>
      <p className="chiffre text-5xl text-bleu">{fmt.format(valeur)}</p>
      <p className="mt-2 text-sm text-gris">{libelle}</p>
    </div>
  );
}

export default async function AccueilPublic() {
  const db = getDb();
  const [chiffres, prochains, communautes, albums] = await Promise.all([
    chiffresPublics(db),
    agendaPublic(db, "a_venir"),
    communautesPubliques(db),
    albumsPublics(db, { limite: 3, photosParAlbum: 5 }),
  ]);
  const [vedette, ...suivants] = prochains.lignes;

  return (
    <div className="flex flex-col gap-16">
      <section className="relative overflow-hidden bg-bleu text-white">
        <Constellation className="pointer-events-none absolute -right-24 -top-10 hidden w-[560px] text-white/70 md:block" />
        <div className="relative grid gap-10 px-6 py-12 sm:px-12 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <p className="surtitre text-white/75">Lomé · Réseau des communautés tech</p>
            <h1 className="titre-affiche mt-4 text-5xl sm:text-7xl">
              Apprendre, créer,
              <br />
              <span className="text-rouge [-webkit-text-stroke:1px_white]">se retrouver.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/85">
              Ateliers, meetups, hackathons et formations des communautés tech accompagnées par l&apos;Institut français du
              Togo. Ouverts à toutes et à tous.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/public/agenda" className="btn bg-white text-bleu hover:bg-bleu-voile">
                Voir l&apos;agenda
              </Link>
              <Link href="/public/communautes" className="btn border border-white text-white hover:bg-white/10">
                Découvrir les communautés
              </Link>
            </div>
          </div>

          {vedette && (
            <Link href={`/public/evenements/${vedette.id}`} className="group relative block bg-white text-encre shadow-2xl">
              <span className="surtitre absolute left-0 top-0 z-10 bg-rouge px-3 py-1.5 text-white">Prochain rendez-vous</span>
              <Visuel e={vedette} className="aspect-[4/3] w-full" />
              <span className="block p-5">
                <span className="text-xs font-semibold uppercase tracking-wide text-rouge">{LIBELLES_TYPE_EVENEMENT[vedette.type]}</span>
                <span className="titre-affiche mt-1 block text-2xl group-hover:text-bleu">{vedette.titre}</span>
                <span className="mt-2 block text-sm text-gris first-letter:uppercase">
                  {dateLongue(vedette.debut)}, {heure(vedette.debut)} · {vedette.communaute}
                </span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="titre-chiffres">
        <h2 id="titre-chiffres" className="surtitre text-gris">
          Le réseau en {chiffres.annee}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Chiffre valeur={chiffres.communautesActives} libelle="communautés actives" filet="border-bleu" />
          <Chiffre valeur={chiffres.evenements} libelle="événements réalisés" filet="border-rouge" />
          <Chiffre valeur={chiffres.participants} libelle="participations" filet="border-bleu" />
          <Chiffre valeur={chiffres.jeunes} libelle="jeunes de moins de 25 ans" filet="border-rouge" />
        </div>
        <p className="mt-3 text-xs text-gris">
          Totaux de l&apos;année calculés sur les bilans validés par l&apos;Institut. Aucune donnée individuelle n&apos;est publiée.
        </p>
      </section>

      <section aria-labelledby="titre-prochains" className="flex flex-col gap-6">
        <TitreSection id="titre-prochains" surtitre="Agenda" titre="Ensuite" lien={{ href: "/public/agenda", libelle: "Tout l'agenda" }} />
        {prochains.lignes.length === 0 ? (
          <p className="text-gris">Aucun événement public annoncé pour le moment. Revenez bientôt.</p>
        ) : suivants.length === 0 ? (
          <p className="text-gris">Pas d&apos;autre événement annoncé après celui-ci pour l&apos;instant.</p>
        ) : (
          <GrilleEvenements evenements={suivants.slice(0, 6)} />
        )}
      </section>

      {albums.length > 0 && (
        <section aria-labelledby="titre-images" className="flex flex-col gap-6">
          <TitreSection id="titre-images" surtitre="Archives" titre="En images" lien={{ href: "/public/archives", libelle: "Toutes les archives" }} />
          <ul className="grid gap-6 lg:grid-cols-3">
            {albums.map((a) => (
              <li key={a.evenementId}>
                <Link href={`/public/evenements/${a.evenementId}#photos`} className="group block">
                  <span className="grid grid-cols-3 grid-rows-2 gap-1">
                    {a.photos.slice(0, 5).map((p, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée
                      <img
                        key={p.id}
                        src={urlImage(p.id)}
                        alt=""
                        loading="lazy"
                        width={p.largeur}
                        height={p.hauteur}
                        className={`h-full w-full bg-fond object-cover ${i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`}
                      />
                    ))}
                  </span>
                  <span className="mt-3 block font-bold group-hover:text-bleu">{a.titre}</span>
                  <span className="text-sm text-gris">
                    {a.communaute} · {a.total} photo{a.total > 1 ? "s" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="titre-communautes" className="flex flex-col gap-6">
        <TitreSection id="titre-communautes" surtitre="Annuaire" titre="Les communautés" lien={{ href: "/public/communautes", libelle: "Tout l'annuaire" }} />
        {communautes.length === 0 ? (
          <p className="text-gris">Les communautés n&apos;ont pas encore publié leur fiche.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {communautes.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link href={`/public/communautes/${c.slug}`} className="carte flex h-full items-center gap-3 p-4 hover:border-bleu">
                  <Monogramme nom={c.nom} domaine={c.domaines[0]} />
                  <span className="min-w-0">
                    <span className="block font-bold leading-tight">{c.nom}</span>
                    <span className="block truncate text-xs text-gris">{c.domaines.join(" · ")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
