import { reponseExportPresences } from "@/server/export-presences-http";

// Export CSV de toutes les présences de la portée : toutes les communautés pour l'Institut,
// les siennes pour un responsable. Journalisé.
export async function GET() {
  return reponseExportPresences();
}
