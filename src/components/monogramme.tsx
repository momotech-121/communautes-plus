import { DOMAINES } from "@/lib/constantes";
import { ImageLogo } from "./image-logo";

// Logo d'une communauté, ou à défaut une pastille typographique : initiales sur la couleur
// du domaine principal. Les initiales sont rendues côté serveur, sans image à charger.

// Teintes du thème, toutes lisibles en blanc (contraste supérieur à 4,5:1).
const TEINTES = ["#3558a2", "#0f6b56", "#b9501f", "#26407a", "#14213d", "#5b4a9e", "#8c5e00", "#1f6f8b", "#7d4e5b", "#a51c1c"];
const MOTS_IGNORES = new Set(["de", "des", "du", "et", "la", "le", "les", "l", "d", "démo", "demo"]);

export function initialesCommunaute(nom: string) {
  const mots = nom
    .split(/[\s'’-]+/)
    .filter((m) => m && !MOTS_IGNORES.has(m.toLowerCase()));
  return (mots.length >= 2 ? mots[0]![0]! + mots[1]![0]! : (mots[0] ?? nom).slice(0, 2)).toUpperCase();
}

export function teinteDomaine(domaine: string | undefined) {
  const i = DOMAINES.indexOf(domaine as (typeof DOMAINES)[number]);
  return TEINTES[i >= 0 ? i % TEINTES.length : 0]!;
}

const DIMENSIONS = { md: "size-14 text-xl", xl: "size-24 text-4xl sm:size-32 sm:text-5xl" } as const;

export function Pastille({ nom, domaine, taille = "md" }: { nom: string; domaine?: string; taille?: "md" | "xl" }) {
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl font-bold text-white ${DIMENSIONS[taille]}`}
      style={{ background: teinteDomaine(domaine) }}
    >
      {initialesCommunaute(nom)}
    </span>
  );
}

/** Logo déposé par la communauté s'il existe, sinon ses initiales. */
export function Monogramme({ nom, domaine, logo, taille = "md" }: { nom: string; domaine?: string; logo?: string | null; taille?: "md" | "xl" }) {
  if (!logo) return <Pastille nom={nom} domaine={domaine} taille={taille} />;
  return (
    <ImageLogo src={logo} classe={DIMENSIONS[taille]}>
      <Pastille nom={nom} domaine={domaine} taille={taille} />
    </ImageLogo>
  );
}
