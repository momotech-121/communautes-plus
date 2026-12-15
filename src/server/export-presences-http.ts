import "server-only";
import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { contexteExportPresences, exporterPresences, preparerExportPresences, type FormatExport } from "./presences";
import { classeurPresences } from "./presences-excel";
import { acteurCourant } from "./session";

const PRIVE = { "Cache-Control": "private, no-store" };
const TYPES: Record<FormatExport, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Format demandé par ?format=… ; le CSV reste celui par défaut. */
export function formatDemande(request: Request): FormatExport {
  return new URL(request.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
}

/** Réponse HTTP commune aux exports des présences (un événement, ou toute la portée), en CSV ou en Excel. */
export async function reponseExportPresences(format: FormatExport, evenementId?: string): Promise<Response> {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return new Response("Connexion requise.", { status: 401, headers: PRIVE });
  const db = getDb();
  try {
    let corps: string | Uint8Array<ArrayBuffer>;
    if (format === "xlsx") {
      const ctx = await contexteExportPresences(db, acteur, evenementId);
      const lignes = await preparerExportPresences(db, acteur, { evenementId, format });
      corps = new Uint8Array(await classeurPresences(lignes, ctx));
    } else {
      corps = await exporterPresences(db, acteur, { evenementId });
    }
    const jour = new Date().toISOString().slice(0, 10);
    const nom = `${evenementId ? `presences-${evenementId.slice(0, 8)}` : `presences-${jour}`}.${format}`;
    return new Response(corps, {
      headers: {
        ...PRIVE,
        "Content-Type": TYPES[format],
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
