import { schemaUuid } from "@/lib/validation/comptes";
import { formatDemande, reponseExportPresences } from "@/server/export-presences-http";

// Export des présences d'un événement, avec les coordonnées laissées : CSV, ou Excel mis en forme
// avec ?format=xlsx. Journalisé.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) return new Response("Introuvable.", { status: 404 });
  return reponseExportPresences(formatDemande(request), id);
}
