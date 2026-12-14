import { DOMAINES } from "@/lib/constantes";

// Pastille typographique à la place d'un logo : initiales sur la couleur du domaine principal.
// Rendue côté serveur, sans image à charger.

const TEINTES = ["#000091", "#e1000f", "#18753c", "#b34000", "#161616", "#6a6af4", "#a94645", "#3558a2", "#7d4e5b", "#009081"];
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

export function Monogramme({ nom, domaine, taille = "md" }: { nom: string; domaine?: string; taille?: "md" | "xl" }) {
  const dims = taille === "xl" ? "size-24 text-4xl sm:size-32 sm:text-5xl" : "size-14 text-xl";
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center overflow-hidden font-black text-white ${dims}`}
      style={{ background: teinteDomaine(domaine), fontStretch: "75%" }}
    >
      <span className="absolute inset-x-0 bottom-0 h-1 bg-white/30" />
      {initialesCommunaute(nom)}
    </span>
  );
}
