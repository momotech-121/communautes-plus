import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { schemaUuid } from "@/lib/validation/comptes";
import { ACTIONS_AUDIT, journaliser } from "@/server/audit";
import { telechargerConvention } from "@/server/conventions";
import { acteurCourant } from "@/server/session";
import { getStockage } from "@/server/stockage";

// Unique chemin de téléchargement d'une convention. Toujours en pièce jointe,
// jamais mis en cache, et chaque téléchargement (ou tentative refusée) est journalisé.

const refus = (status: number) =>
  new Response(status === 401 ? "Connexion requise." : "Introuvable.", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return refus(401);
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) return refus(404);
  const db = getDb();

  try {
    const f = await telechargerConvention(db, getStockage(), acteur, id);
    const nomAscii = f.nom.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "") || "convention";
    return new Response(Buffer.from(f.octets), {
      headers: {
        "Content-Type": f.mime,
        "Content-Length": String(f.octets.length),
        "Content-Disposition": `attachment; filename="${nomAscii}"; filename*=UTF-8''${encodeURIComponent(f.nom)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (e) {
    if (e instanceof ErreurAcces) {
      if (e.code === "interdit") {
        await journaliser(db, {
          acteurId: acteur.id,
          action: ACTIONS_AUDIT.accesRefuse,
          typeRessource: "convention",
          idRessource: id,
          resultat: "refuse",
          metadonnees: { code: e.code, operation: "telechargement" },
        }).catch(() => undefined);
      }
      return refus(404);
    }
    console.error("Téléchargement de convention en erreur", { erreur: e instanceof Error ? e.message : "inconnue" });
    return refus(404);
  }
}
