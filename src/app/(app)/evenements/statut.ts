import type { StatutEvenement } from "@/lib/constantes";

export const STYLE_STATUT: Record<StatutEvenement, string> = {
  realise: "bg-vert-voile text-vert",
  planifie: "bg-bleu-voile text-bleu",
  brouillon: "bg-ocre-voile text-ocre",
  annule: "bg-fond text-gris",
};
