import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { schemaUuid } from "@/lib/validation/comptes";
import { lireMedia } from "@/server/medias";
import { acteurCourant } from "@/server/session";
import { getStockage } from "@/server/stockage";

// Affiches et photos d'événements. Publiques quand l'événement est publié, sinon
// réservées à la portée de l'événement. Toujours du WebP réencodé par le serveur.

const introuvable = () =>
  new Response("Introuvable.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) return introuvable();
  const vignette = new URL(request.url).searchParams.get("taille") === "vignette";
  const acteur = await acteurCourant();
  try {
    const m = await lireMedia(getDb(), getStockage(), acteur && !acteur.doitChangerMotDePasse ? acteur : null, id, vignette);
    return new Response(Buffer.from(m.octets), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(m.octets.length),
        // Courte durée : une image retirée du public ne reste pas longtemps en cache.
        "Cache-Control": m.publique ? "public, max-age=300" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (e) {
    if (!(e instanceof ErreurAcces)) console.error("Lecture d'image en erreur", { erreur: e instanceof Error ? e.message : "inconnue" });
    return introuvable();
  }
}
