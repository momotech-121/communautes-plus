import { getDb } from "@/db";
import { reponseIcs } from "@/server/agenda-ics";
import { evenementsPourFlux } from "@/server/publication";

export const dynamic = "force-dynamic";

// Flux abonnable (Google Agenda, Outlook, Apple Calendrier) : le calendrier de la
// personne se met à jour seul quand un événement est publié, modifié ou annulé.
export async function GET() {
  return reponseIcs("Communautés tech de Lomé", await evenementsPourFlux(getDb()), "communautes-plus.ics");
}
