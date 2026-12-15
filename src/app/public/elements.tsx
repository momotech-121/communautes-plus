import Link from "next/link";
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
};

export const urlImage = (id: string, vignette = true) => `/api/medias/${id}${vignette ? "?taille=vignette" : ""}`;

export const dateLongue = (d: Date) => fmtJour.format(d);
export const heure = (d: Date) => fmtHeure.format(d);

/** Pastille de date du réseau : jour en grand, mois en dessous, sur fond terre ou blanc. */
export function BlocDate({ date, inverse = false }: { date: Date; inverse?: boolean }) {
  return (
    <span className={`grid w-16 shrink-0 place-items-center rounded-xl py-2 text-center leading-none ${inverse ? "bg-white shadow" : "bg-terre-voile"}`}>
      <span className="chiffre text-[1.6rem] text-rouge">{date.getUTCDate()}</span>
      <span className="mt-1 text-xs font-bold text-rouge">{fmtMois.format(date)}</span>
    </span>
  );
}

/** Visuel d'un événement : son affiche, ou à défaut un aplat aux couleurs du réseau. */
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
    <span aria-hidden className={`relative flex flex-col justify-between overflow-hidden bg-bleu p-4 text-white ${className}`}>
      <span className="surtitre text-white/70">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
      <span className="titre-affiche line-clamp-3 text-2xl">{e.titre}</span>
      <span className="absolute -bottom-8 -right-8 size-28 rounded-full bg-vert-vif" />
    </span>
  );
}

/** Carte d'agenda : visuel, date, titre, communauté. Aucun chiffre de participation. */
export function CarteEvenement({ e }: { e: EvenementPublic }) {
  const annule = e.statut === "annule";
  return (
    <li>
      <Link href={`/public/evenements/${e.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-trait bg-white transition-shadow hover:shadow-lg">
        <span className="relative block">
          <Visuel e={e} className="aspect-[4/3] w-full" />
          <span className="absolute left-3 top-3">
            <BlocDate date={e.debut} inverse />
          </span>
          {annule && <span className="pastille absolute right-3 top-3 bg-rouge text-white">Annulé</span>}
          {!annule && e.inscriptions && e.fin > new Date() && <span className="pastille absolute right-3 top-3 bg-vert text-white">Inscriptions ouvertes</span>}
          {!annule && e.photos > 0 && (
            <span className="pastille absolute bottom-3 right-3 bg-white text-encre">{e.photos} photo{e.photos > 1 ? "s" : ""}</span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-1 p-4">
          <span className="text-[13px] font-bold text-rouge">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
          <span className={`text-lg font-bold leading-snug group-hover:text-bleu ${annule ? "line-through" : ""}`}>{e.titre}</span>
          <span className="mt-auto pt-2 text-sm text-gris first-letter:uppercase">
            {dateLongue(e.debut)}, {heure(e.debut)}
          </span>
          <span className="text-sm text-gris">{e.communaute}</span>
        </span>
      </Link>
    </li>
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
