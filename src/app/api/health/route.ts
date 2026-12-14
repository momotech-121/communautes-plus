// Sonde de disponibilité pour l'hébergeur. Aucune donnée interne exposée.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ statut: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
