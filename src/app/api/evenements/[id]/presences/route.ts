import { schemaUuid } from "@/lib/validation/comptes";
import { reponseExportPresences } from "@/server/export-presences-http";

// Export CSV des présences d'un événement, avec les coordonnées laissées. Journalisé.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) return new Response("Introuvable.", { status: 404 });
  return reponseExportPresences(id);
}
