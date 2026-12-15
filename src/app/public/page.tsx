import type { Metadata } from "next";
import Link from "next/link";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { albumsPublics } from "@/server/medias";
import { agendaPublic, chiffresPublics, communautesPubliques } from "@/server/publication";
import { BlocDate, GrilleEvenements, heure, TitreSection, urlImage, Visuel } from "./elements";

export const metadata: Metadata = { title: { absolute: "Communautés+ · Communautés tech de Lomé" } };
export const dynamic = "force-dynamic";

const fmt = new Intl.NumberFormat("fr-FR");

function Chiffre({ valeur, libelle, filet }: { valeur: number; libelle: string; filet: string }) {
  return (
    <div className="rounded-2xl bg-white p-6">
      <p className={`chiffre text-[2.5rem] leading-none ${filet}`}>{fmt.format(valeur)}</p>
      <p className="mt-3 text-[15px] text-[#3d475c]">{libelle}</p>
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
      <section className="grid gap-12 pt-2 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div className="flex flex-col gap-6">
          <p className="surtitre self-start rounded-full bg-vert-voile px-3 py-1.5 text-vert">Réseau des communautés tech de Lomé</p>
          <h1 className="titre-affiche text-[clamp(1.9rem,11vw,2.6rem)] sm:text-6xl">
            Apprendre, créer, <span className="text-bleu">se retrouver.</span>
          </h1>
          <span aria-hidden className="hachures block h-3.5 w-56" />
          <p className="max-w-xl text-lg leading-relaxed text-[#3d475c]">
            Ateliers, meetups, hackathons et formations des communautés tech accompagnées par l&apos;Institut français du Togo.
            Ouverts à toutes et à tous.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/public/agenda" className="btn btn-primaire">
              Voir l&apos;agenda
            </Link>
            <Link href="/public/communautes" className="btn btn-secondaire">
              Découvrir les communautés
            </Link>
          </div>
        </div>

        <div className="relative">
          <span aria-hidden className="absolute -right-4 -top-6 hidden size-56 rounded-full bg-vert-vif sm:block" />
          <span aria-hidden className="trame-points absolute -bottom-5 -left-5 hidden h-32 w-40 text-bleu sm:block" />
          {vedette ? (
            <Link
              href={`/public/evenements/${vedette.id}`}
              className="group relative block overflow-hidden rounded-[20px] bg-white text-encre shadow-[0_12px_40px_rgba(20,33,61,0.14)]"
            >
              <Visuel e={vedette} className="aspect-[4/3] w-full" />
              <span className="absolute left-4 top-4 rounded-lg bg-white px-3 py-1.5 text-[13px] font-bold text-bleu shadow">Prochain rendez-vous</span>
              <span className="flex items-center gap-4 p-5">
                <BlocDate date={vedette.debut} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-rouge">{LIBELLES_TYPE_EVENEMENT[vedette.type]}</span>
                  <span className="mt-0.5 block text-xl font-bold leading-snug group-hover:text-bleu">{vedette.titre}</span>
                  <span className="mt-1 block text-sm text-gris">
                    {heure(vedette.debut)} · {vedette.communaute}
                  </span>
                </span>
              </span>
            </Link>
          ) : (
            <div className="relative grid aspect-[4/3] place-items-center rounded-[20px] bg-bleu-voile p-8 text-center text-gris">
              Le prochain rendez-vous s&apos;affichera ici dès qu&apos;une communauté l&apos;aura publié.
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="titre-chiffres">
        <h2 id="titre-chiffres" className="surtitre text-gris">
          Le réseau en {chiffres.annee}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Chiffre valeur={chiffres.communautesActives} libelle="communautés actives" filet="text-bleu" />
          <Chiffre valeur={chiffres.evenements} libelle="événements réalisés" filet="text-bleu" />
          <Chiffre valeur={chiffres.participants} libelle="participations" filet="text-bleu" />
          <Chiffre valeur={chiffres.jeunes} libelle="jeunes de moins de 25 ans" filet="text-vert" />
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
                        className={`h-full w-full rounded-lg bg-fond object-cover ${i === 0 ? "col-span-2 row-span-2 aspect-square" : "aspect-square"}`}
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
                <Link href={`/public/communautes/${c.slug}`} className="carte flex h-full items-center gap-3 p-4 transition-shadow hover:border-bleu hover:shadow-md">
                  <Monogramme nom={c.nom} domaine={c.domaines[0]} />
                  <span className="min-w-0">
                    <span className="block font-bold leading-tight [overflow-wrap:anywhere]">{c.nom}</span>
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
