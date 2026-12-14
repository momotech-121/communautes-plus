import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { schemaUuid } from "@/lib/validation/comptes";
import { lirePieceJointe } from "@/server/evenements";
import { acteurCourant } from "@/server/session";
import { getStockage } from "@/server/stockage";

// Seul chemin de lecture d'une pièce jointe : session, portée de la communauté, puis contenu.
// Rien n'est servi depuis un dossier public et aucune URL ne survit à la session.

const IMAGES = new Set(["image/png", "image/jpeg", "image/webp"]);

const refus = (status: number) =>
  new Response(status === 401 ? "Connexion requise." : "Introuvable.", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return refus(401);
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) return refus(404);

  try {
    const p = await lirePieceJointe(getDb(), getStockage(), acteur, id);
    const telecharger = new URL(request.url).searchParams.has("telecharger") || !IMAGES.has(p.mime);
    const nomAscii = p.nom.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "") || "piece";
    return new Response(Buffer.from(p.octets), {
      headers: {
        "Content-Type": p.mime,
        "Content-Length": String(p.octets.length),
        "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename="${nomAscii}"; filename*=UTF-8''${encodeURIComponent(p.nom)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // Même ouvert dans un onglet, le contenu ne peut exécuter aucun script.
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (e) {
    if (e instanceof ErreurAcces) return refus(404);
    console.error("Lecture de pièce jointe en erreur", { erreur: e instanceof Error ? e.message : "inconnue" });
    return refus(404);
  }
}
