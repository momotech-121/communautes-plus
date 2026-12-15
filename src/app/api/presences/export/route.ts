import { formatDemande, reponseExportPresences } from "@/server/export-presences-http";

// Export de toutes les présences de la portée : toutes les communautés pour l'Institut,
// les siennes pour un responsable. CSV, ou Excel mis en forme avec ?format=xlsx. Journalisé.
export async function GET(request: Request) {
  return reponseExportPresences(formatDemande(request));
}
