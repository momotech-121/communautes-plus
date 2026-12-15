import Link from "next/link";
import { PhotoInstitut, PHOTOS, type Photo } from "@/components/institut";
import { LIBELLES_TYPE_EVENEMENT, type TypeEvenement } from "@/lib/constantes";

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

export type EvenementPublic = {
  id: string;
  titre: string;
  type: TypeEvenement;
  statut: string;
  lieu: string | null;
  debut: Date;
  fin: Date;
  communaute: string;
  affiche: { id: string; largeur: number; hauteur: number } | null;
  photos: number;
  inscriptions?: boolean;
  participants?: number | null;
};

export const urlImage = (id: string, vignette = true) => `/api/medias/${id}${vignette ? "?taille=vignette" : ""}`;

export const dateLongue = (d: Date) => fmtJour.format(d);
export const heure = (d: Date) => fmtHeure.format(d);

/** Pastille de date du réseau : jour en grand, mois en dessous, sur fond terre ou blanc. */
export function BlocDate({ date, inverse = false }: { date: Date; inverse?: boolean }) {
  return (
    <span className={`grid w-16 shrink-0 place-items-center rounded-xl py-2 text-center leading-none ${inverse ? "bg-white shadow" : "bg-terre-voile"}`}>
      <span className="chiffre text-[1.6rem] text-terre">{date.getUTCDate()}</span>
      <span className="mt-1 text-xs font-bold text-terre">{fmtMois.format(date)}</span>
    </span>
  );
}

// Sans affiche, une carte prend une photo de l'Institut qui correspond à son type,
// choisie de façon stable d'après l'identifiant : un événement garde toujours la même image.
const PHOTOS_PAR_TYPE: Record<TypeEvenement, Photo[]> = {
  atelier: [PHOTOS.mediatheque, PHOTOS.ludotheque, PHOTOS.jeunesse],
  formation: [PHOTOS.mediatheque, PHOTOS.conference, PHOTOS.jeunesse],
  conference: [PHOTOS.conference, PHOTOS.communaute, PHOTOS.batiment],
  meetup: [PHOTOS.communaute, PHOTOS.entree, PHOTOS.batiment],
  hackathon: [PHOTOS.communaute, PHOTOS.ludotheque, PHOTOS.scene],
  autre: [PHOTOS.concert, PHOTOS.scene, PHOTOS.entree],
};
export function photoDeRepli(id: string, type: TypeEvenement) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const choix = PHOTOS_PAR_TYPE[type];
  return choix[h % choix.length]!;
}

/** En-tête des pages du portail : titre et texte à gauche, photo de l'Institut à droite. */
export function EnTetePage({
  surtitre,
  titre,
  photo,
  children,
}: {
  surtitre: string;
  titre: React.ReactNode;
  photo: Photo;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
      <div>
        <p className="surtitre text-vert">{surtitre}</p>
        <h1 className="titre-affiche mt-2 text-4xl sm:text-6xl">{titre}</h1>
        {children}
      </div>
      <div className="relative">
        <span aria-hidden className="hachures absolute -bottom-3 -right-3 hidden h-24 w-40 sm:block" />
        <div className="relative aspect-[16/7] overflow-hidden rounded-2xl lg:aspect-[16/10]">
          <PhotoInstitut photo={photo} sizes="(min-width: 1024px) 40vw, 100vw" priority />
        </div>
      </div>
    </div>
  );
}

/** Visuel d'un événement : son affiche, ou à défaut une photo de l'Institut. */
export function Visuel({ e, className = "" }: { e: EvenementPublic; className?: string }) {
  if (e.affiche) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée
      <img
        src={urlImage(e.affiche.id)}
        alt={`Affiche de ${e.titre}`}
        width={e.affiche.largeur}
        height={e.affiche.hauteur}
        loading="lazy"
        className={`bg-fond object-cover ${className}`}
      />
    );
  }
  return (
    <span aria-hidden className={`relative block overflow-hidden bg-encre ${className}`}>
      <span className="absolute inset-0">
        <PhotoInstitut photo={photoDeRepli(e.id, e.type)} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" decorative />
      </span>
    </span>
  );
}

/** Carte d'agenda : visuel, date, titre, communauté ; pour un événement passé, le total validé. */
export function CarteEvenement({ e }: { e: EvenementPublic }) {
  const annule = e.statut === "annule";
  return (
    <li>
      <Link
        href={`/public/evenements/${e.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-trait bg-white transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(20,33,61,0.14)]"
      >
        <span className="relative block overflow-hidden">
          <Visuel e={e} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.04]" />
          <span className="absolute left-3 top-3">
            <BlocDate date={e.debut} inverse />
          </span>
          {annule && <span className="pastille absolute right-3 top-3 bg-terre text-white">Annulé</span>}
          {!annule && e.inscriptions && e.fin > new Date() && <span className="pastille absolute right-3 top-3 bg-vert text-white">Inscriptions ouvertes</span>}
          {!annule && e.photos > 0 && (
            <span className="pastille absolute bottom-3 right-3 bg-white text-encre">{e.photos} photo{e.photos > 1 ? "s" : ""}</span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-1 p-4">
          <span className="text-[13px] font-bold text-terre">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
          <span className={`text-lg font-bold leading-snug group-hover:text-bleu ${annule ? "line-through" : ""}`}>{e.titre}</span>
          <span className="mt-auto pt-2 text-sm text-gris first-letter:uppercase">
            {dateLongue(e.debut)}, {heure(e.debut)}
          </span>
          <span className="text-sm text-gris">{e.communaute}</span>
          {e.participants ? (
            <span className="mt-2 self-start rounded-full bg-vert-voile px-3 py-1 text-[13px] font-bold text-vert">
              {e.participants.toLocaleString("fr-FR")} participants
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

const fmtMoisAnnee = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

/** Agenda découpé par mois, avec un intertitre collant : on voit d'un coup d'œil où l'on en est. */
export function AgendaParMois({ evenements }: { evenements: EvenementPublic[] }) {
  const mois: { cle: string; libelle: string; evenements: EvenementPublic[] }[] = [];
  for (const e of evenements) {
    const cle = `${e.debut.getUTCFullYear()}-${e.debut.getUTCMonth()}`;
    const dernier = mois.at(-1);
    if (dernier?.cle === cle) dernier.evenements.push(e);
    else mois.push({ cle, libelle: fmtMoisAnnee.format(e.debut), evenements: [e] });
  }
  return (
    <div className="flex flex-col gap-10">
      {mois.map((m) => (
        <section key={m.cle} aria-label={m.libelle}>
          <div className="sticky top-[68px] z-10 -mx-2 mb-4 flex items-baseline gap-3 bg-fond/90 px-2 py-2 backdrop-blur">
            <h2 className="titre-affiche text-2xl first-letter:uppercase sm:text-3xl">{m.libelle}</h2>
            <span className="text-sm font-semibold text-gris">
              {m.evenements.length} événement{m.evenements.length > 1 ? "s" : ""}
            </span>
            <span aria-hidden className="hachures ml-auto hidden h-3 w-24 sm:block" />
          </div>
          <GrilleEvenements evenements={m.evenements} />
        </section>
      ))}
    </div>
  );
}

export function GrilleEvenements({ evenements }: { evenements: EvenementPublic[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {evenements.map((e) => (
        <CarteEvenement key={e.id} e={e} />
      ))}
    </ul>
  );
}

/** Ligne compacte, pour les listes longues (fiche communauté). */
export function LigneEvenement({ e }: { e: EvenementPublic }) {
  return (
    <li>
      <Link href={`/public/evenements/${e.id}`} className="group flex items-start gap-4 py-4">
        <BlocDate date={e.debut} />
        <span className="min-w-0">
          <span className="block font-bold group-hover:text-bleu">
            {e.titre}
            {e.statut === "annule" && <span className="pastille ml-2 bg-fond text-gris">Annulé</span>}
          </span>
          <span className="mt-1 block text-sm text-gris first-letter:uppercase">
            {dateLongue(e.debut)}, {heure(e.debut)} · {LIBELLES_TYPE_EVENEMENT[e.type]}
            {e.photos > 0 ? ` · ${e.photos} photo${e.photos > 1 ? "s" : ""}` : ""}
          </span>
          {e.lieu && <span className="block text-sm text-gris">{e.lieu}</span>}
        </span>
      </Link>
    </li>
  );
}

/** Fil d'Ariane : on sait toujours où l'on est et comment revenir à l'accueil. */
export function FilAriane({ etapes, courant }: { etapes: { href: string; libelle: string }[]; courant: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="text-sm">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-gris">
        <li>
          <Link href="/public" className="font-semibold text-bleu hover:underline">
            Accueil
          </Link>
        </li>
        {etapes.map((e) => (
          <li key={e.href} className="flex items-center gap-2">
            <span aria-hidden>›</span>
            <Link href={e.href} className="font-semibold text-bleu hover:underline">
              {e.libelle}
            </Link>
          </li>
        ))}
        <li className="flex min-w-0 items-center gap-2">
          <span aria-hidden>›</span>
          <span aria-current="page" className="max-w-[16rem] truncate">
            {courant}
          </span>
        </li>
      </ol>
    </nav>
  );
}

/** Titre de section de l'espace public, avec un lien facultatif à droite. */
export function TitreSection({ id, titre, surtitre, lien }: { id: string; titre: string; surtitre?: string; lien?: { href: string; libelle: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {surtitre && <p className="surtitre text-vert">{surtitre}</p>}
        <h2 id={id} className="titre-affiche mt-1 text-3xl sm:text-4xl">
          {titre}
        </h2>
      </div>
      {lien && (
        <Link href={lien.href} className="font-bold text-bleu hover:underline hover:underline-offset-4">
          {lien.libelle} <span aria-hidden>→</span>
        </Link>
      )}
    </div>
  );
}
