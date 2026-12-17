import type { Metadata } from "next";
import Link from "next/link";
import { Compteur } from "@/components/compteur";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT, TYPES_EVENEMENT } from "@/lib/constantes";
import { albumsPublics } from "@/server/medias";
import { agendaPublic, chiffresPublics, communautesPubliques } from "@/server/publication";
import { PhotoInstitut, PHOTOS, type Photo } from "@/components/institut";
import { Carrousel } from "./carrousel";
import { BlocDate, CarteEvenement, heure, TitreSection, urlImage } from "./elements";
import { FriseJours } from "./frise-jours";

// Les espaces où se tiennent les rendez-vous. La légende détaillée apparaît au survol.
const LIEUX: { nom: string; texte: string; photo: Photo; grand?: boolean }[] = [
  { nom: "La médiathèque", texte: "Livres, presse, postes de travail : le lieu des ateliers et des formations.", photo: PHOTOS.mediatheque, grand: true },
  { nom: "L'espace jeux", texte: "Consoles et jeux en accès libre, pour les plus jeunes.", photo: PHOTOS.ludotheque },
  { nom: "L'espace jeunesse", texte: "Albums et lectures pour les enfants.", photo: PHOTOS.jeunesse },
  { nom: "La scène extérieure", texte: "Concerts, restitutions de hackathon et grands rendez-vous.", photo: PHOTOS.concert },
  { nom: "Campus France", texte: "Information et accompagnement pour étudier en France.", photo: PHOTOS.campusFrance },
];

export const metadata: Metadata = { title: { absolute: "Communautés+ · Communautés tech de Lomé" } };
export const dynamic = "force-dynamic";

const JOUR = 24 * 60 * 60 * 1000;

/** « Aujourd'hui », « Demain », « Dans 5 jours » : en jours calendaires de Lomé (UTC). */
function echeance(debut: Date, maintenant = new Date()) {
  const jours = Math.round((Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate()) - Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate())) / JOUR);
  if (jours <= 0) return debut <= maintenant ? "En ce moment" : "Aujourd'hui";
  if (jours === 1) return "Demain";
  return `Dans ${jours} jours`;
}

function Chiffre({ valeur, libelle, filet }: { valeur: number; libelle: string; filet: string }) {
  return (
    <div className="rounded-2xl bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
      <p className={`chiffre text-[2.5rem] leading-none ${filet}`}>
        <Compteur valeur={valeur} />
      </p>
      <p className="mt-3 text-[15px] text-[#3d475c]">{libelle}</p>
    </div>
  );
}

// Mosaïque d'un album selon son nombre de photos : une seule occupe toute la largeur, deux se partagent la ligne,
// à partir de trois la première est grande et les suivantes s'alignent à droite. Aucune colonne ne reste vide et
// la hauteur reste celle d'une mosaïque complète (deux tiers de la largeur).
const MOSAIQUE: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3 grid-rows-2" };

export default async function AccueilPublic() {
  const db = getDb();
  const [chiffres, prochains, passes, communautes, albums] = await Promise.all([
    chiffresPublics(db),
    agendaPublic(db, "a_venir"),
    agendaPublic(db, "passes"),
    communautesPubliques(db),
    albumsPublics(db, { limite: 3, photosParAlbum: 5 }),
  ]);
  const vedette = prochains.lignes[0];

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

        <div className="relative pb-24 sm:pb-16">
          <span aria-hidden className="absolute -right-4 -top-6 hidden size-56 rounded-full bg-vert-vif sm:block" />
          <span aria-hidden className="trame-points absolute bottom-6 -left-5 hidden h-32 w-40 text-bleu sm:block" />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] shadow-[0_12px_40px_rgba(20,33,61,0.18)]">
            <PhotoInstitut photo={PHOTOS.batiment} priority />
          </div>
          {vedette ? (
            <Link
              href={`/public/evenements/${vedette.id}`}
              className="group absolute inset-x-3 bottom-0 flex items-center gap-4 rounded-2xl bg-white p-4 text-encre shadow-[0_12px_32px_rgba(20,33,61,0.18)] transition hover:-translate-y-0.5 sm:inset-x-auto sm:-left-6 sm:max-w-sm"
            >
              <BlocDate date={vedette.debut} />
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-gris">
                  Prochain rendez-vous · <span className="text-terre">{echeance(vedette.debut)}</span>
                </span>
                <span className="mt-0.5 block font-bold leading-snug group-hover:text-bleu">{vedette.titre}</span>
                <span className="mt-0.5 block text-sm text-gris">
                  {LIBELLES_TYPE_EVENEMENT[vedette.type]} · {heure(vedette.debut)} · {vedette.communaute}
                </span>
              </span>
            </Link>
          ) : (
            <p className="absolute inset-x-3 bottom-0 rounded-2xl bg-white p-4 text-sm text-gris shadow-lg sm:inset-x-auto sm:-left-6 sm:max-w-sm">
              Le prochain rendez-vous s&apos;affichera ici dès qu&apos;une communauté l&apos;aura publié.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="titre-chiffres" className="revele">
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

      <section aria-labelledby="titre-prochains" className="revele flex flex-col gap-6">
        <TitreSection id="titre-prochains" surtitre="Agenda" titre="Ensuite" lien={{ href: "/public/agenda", libelle: "Tout l'agenda" }} />
        <nav aria-label="Explorer l'agenda par type" className="flex flex-wrap gap-2">
          {TYPES_EVENEMENT.filter((t) => t !== "autre").map((t) => (
            <Link
              key={t}
              href={`/public/agenda?type=${t}`}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-encre ring-1 ring-trait transition-colors hover:bg-bleu hover:text-white hover:ring-bleu"
            >
              {LIBELLES_TYPE_EVENEMENT[t]}
            </Link>
          ))}
        </nav>
        {prochains.lignes.length === 0 ? (
          <p className="text-gris">Aucun événement public annoncé pour le moment. Revenez bientôt.</p>
        ) : (
          <FriseJours
            tous={prochains.lignes}
            complet={prochains.total <= prochains.lignes.length}
            aujourdhui={new Date().toISOString().slice(0, 10)}
          />
        )}
      </section>

      {passes.lignes.length > 0 && (
        <section aria-labelledby="titre-passes" className="revele flex flex-col gap-6">
          <TitreSection
            id="titre-passes"
            surtitre="Retour sur"
            titre="Ils ont eu lieu"
            lien={{ href: "/public/agenda?quand=passes", libelle: `Les ${passes.total} événements passés` }}
          />
          <Carrousel libelle="Événements passés, du plus récent au plus ancien">
            {passes.lignes.map((e) => (
              <CarteEvenement key={e.id} e={e} />
            ))}
          </Carrousel>
        </section>
      )}

      <section aria-labelledby="titre-lieux" className="revele flex flex-col gap-6">
        <TitreSection id="titre-lieux" surtitre="Sur place" titre="Les lieux de l'Institut" />
        <ul className="grid auto-rows-[9rem] grid-cols-2 gap-3 sm:auto-rows-[11rem] lg:grid-cols-4">
          {LIEUX.map((l) => (
            <li key={l.nom} className={`group relative overflow-hidden rounded-2xl bg-encre ${l.grand ? "col-span-2 row-span-2" : ""}`}>
              <figure className="h-full">
                <PhotoInstitut
                  photo={l.photo}
                  sizes={l.grand ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                  className="transition-transform duration-700 group-hover:scale-105"
                />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-encre/85 via-encre/20 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <span className={`block font-bold leading-tight ${l.grand ? "text-2xl" : "text-base"}`}>{l.nom}</span>
                  <span className="mt-1 block max-h-0 overflow-hidden text-sm text-white/85 opacity-0 transition-all duration-500 group-hover:max-h-16 group-hover:opacity-100 max-lg:max-h-16 max-lg:opacity-100 max-sm:hidden">
                    {l.texte}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      {albums.length > 0 && (
        <section aria-labelledby="titre-images" className="revele flex flex-col gap-6">
          <TitreSection id="titre-images" surtitre="Archives" titre="En images" lien={{ href: "/public/archives", libelle: "Toutes les archives" }} />
          <ul className="grid gap-6 lg:grid-cols-3">
            {albums.map((a) => (
              <li key={a.evenementId}>
                <Link href={`/public/evenements/${a.evenementId}#photos`} className="group block">
                  <span className={`grid gap-1 ${MOSAIQUE[Math.min(a.photos.length, 3)]}`}>
                    {a.photos.slice(0, 5).map((p, i) => (
                      // eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée
                      <img
                        key={p.id}
                        src={urlImage(p.id)}
                        alt=""
                        loading="lazy"
                        width={p.largeur}
                        height={p.hauteur}
                        className={`h-full w-full rounded-lg bg-fond object-cover ${a.photos.length >= 3 && i === 0 ? "col-span-2 row-span-2 aspect-square" : a.photos.length === 1 ? "aspect-[3/2]" : a.photos.length === 2 ? "aspect-[3/4]" : "aspect-square"}`}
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

      <section aria-labelledby="titre-communautes" className="revele flex flex-col gap-6">
        <TitreSection id="titre-communautes" surtitre="Annuaire" titre="Les communautés" lien={{ href: "/public/communautes", libelle: "Tout l'annuaire" }} />
        {communautes.length === 0 ? (
          <p className="text-gris">Les communautés n&apos;ont pas encore publié leur fiche.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {communautes.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link href={`/public/communautes/${c.slug}`} className="carte flex h-full items-center gap-3 p-4 transition-shadow hover:border-bleu hover:shadow-md">
                  <Monogramme nom={c.nom} domaine={c.domaines[0]} logo={c.logo} />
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
