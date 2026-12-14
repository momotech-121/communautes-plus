import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { lireFiltres, type ParametresJournal } from "@/app/(app)/journal/filtres";
import { ACTIONS_AUDIT, journaliser } from "@/server/audit";
import { exporterJournal } from "@/server/journal";
import { acteurCourant } from "@/server/session";

// Export CSV du journal avec les filtres de l'écran. Réservé à l'Institut, journalisé.

export async function GET(request: Request) {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return new Response("Connexion requise.", { status: 401, headers: { "Cache-Control": "no-store" } });
  const p = Object.fromEntries(new URL(request.url).searchParams) as ParametresJournal;
  const { filtres } = lireFiltres(p);
  const db = getDb();
  try {
    const { csv } = await exporterJournal(db, acteur, { ...filtres, page: undefined });
    const jour = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="journal-audit-${jour}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof ErreurAcces) {
      await journaliser(db, {
        acteurId: acteur.id,
        action: ACTIONS_AUDIT.accesRefuse,
        typeRessource: "journal",
        resultat: "refuse",
        metadonnees: { code: e.code, operation: "export" },
      }).catch(() => undefined);
      return new Response("Introuvable.", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    throw e;
  }
}
