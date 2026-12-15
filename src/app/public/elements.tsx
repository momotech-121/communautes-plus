import Link from "next/link";
import { LIBELLES_TYPE_EVENEMENT, type TypeEvenement } from "@/lib/constantes";

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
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
};

/** Ligne d'agenda : date en bloc, titre, communauté. Aucun chiffre de participation. */
export function LigneEvenement({ e }: { e: EvenementPublic }) {
  return (
    <li>
      <Link href={`/public/evenements/${e.id}`} className="group flex items-start gap-4 py-4">
        <span className="grid w-16 shrink-0 place-items-center border-t-4 border-rouge bg-white py-2 text-center leading-none">
          <span className="chiffre text-3xl text-bleu">{e.debut.getUTCDate()}</span>
          <span className="mt-1 text-xs uppercase text-gris">{fmtMois.format(e.debut)}</span>
        </span>
        <span className="min-w-0">
          <span className="block font-bold group-hover:text-bleu">
            {e.titre}
            {e.statut === "annule" && <span className="pastille ml-2 bg-fond text-gris">Annulé</span>}
          </span>
          <span className="mt-1 block text-sm text-gris first-letter:uppercase">
            {fmtJour.format(e.debut)}, {fmtHeure.format(e.debut)} · {LIBELLES_TYPE_EVENEMENT[e.type]} · {e.communaute}
          </span>
          {e.lieu && <span className="block text-sm text-gris">{e.lieu}</span>}
        </span>
      </Link>
    </li>
  );
}
