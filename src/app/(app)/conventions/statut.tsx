import { joursAvant, LIBELLES_STATUT_CONVENTION, type StatutAffiche } from "@/lib/conventions";

export const STYLE_STATUT_CONVENTION: Record<StatutAffiche, string> = {
  en_preparation: "bg-fond text-encre",
  active: "bg-vert-voile text-vert",
  expire_bientot: "bg-ocre-voile text-ocre",
  expiree: "bg-rouge-fonce text-white",
  resiliee: "bg-encre text-white",
};

export function PastilleStatut({ statut }: { statut: StatutAffiche }) {
  return <span className={`pastille ${STYLE_STATUT_CONVENTION[statut]}`}>{LIBELLES_STATUT_CONVENTION[statut]}</span>;
}

/** « dans 12 jours », « expirée depuis 3 jours », « aujourd'hui ». */
export function delaiLisible(expiresAt: string, aujourdhui: string) {
  const j = joursAvant(expiresAt, aujourdhui);
  if (j === 0) return "expire aujourd'hui";
  if (j > 0) return `dans ${j} jour${j > 1 ? "s" : ""}`;
  return `expirée depuis ${-j} jour${j < -1 ? "s" : ""}`;
}
