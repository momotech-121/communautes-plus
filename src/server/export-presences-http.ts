import "server-only";
import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { exporterPresences } from "./presences";
import { acteurCourant } from "./session";

const PRIVE = { "Cache-Control": "private, no-store" };

/** Réponse HTTP commune aux deux exports CSV des présences (un événement, ou toute la portée). */
export async function reponseExportPresences(evenementId?: string): Promise<Response> {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return new Response("Connexion requise.", { status: 401, headers: PRIVE });
  const db = getDb();
  try {
    const csv = await exporterPresences(db, acteur, { evenementId });
    const jour = new Date().toISOString().slice(0, 10);
    const nom = evenementId ? `presences-${evenementId.slice(0, 8)}.csv` : `presences-${jour}.csv`;
    return new Response(csv, {
      headers: {
        ...PRIVE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nom}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof ErreurAcces) {
      await journaliser(db, {
        acteurId: acteur.id,
        action: ACTIONS_AUDIT.accesRefuse,
        typeRessource: "evenement",
        idRessource: evenementId ?? null,
        resultat: "refuse",
        metadonnees: { code: e.code, operation: "export_presences" },
      }).catch(() => undefined);
      return new Response("Introuvable.", { status: 404, headers: PRIVE });
    }
    throw e;
  }
}
