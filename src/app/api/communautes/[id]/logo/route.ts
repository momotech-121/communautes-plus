import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { schemaUuid } from "@/lib/validation/comptes";
import { lireLogo } from "@/server/logos";
import { acteurCourant } from "@/server/session";
import { getStockage } from "@/server/stockage";

// Logo d'une communauté, désigné par son identifiant ou par son adresse publique (slug).
// Public quand la fiche est publiée, sinon réservé à la portée.
// Toujours du WebP réencodé par le serveur. L'adresse porte la date du logo (?v=…) :
// un logo remplacé change d'adresse, ce qui permet un cache long.

const introuvable = () =>
  new Response("Introuvable.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Identifiant (espace de travail) ou adresse publique de la communauté (portail).
  const cible = schemaUuid.safeParse(id).success ? { id } : /^[a-z0-9-]{1,80}$/.test(id) ? { slug: id } : null;
  if (!cible) return introuvable();
  const acteur = await acteurCourant();
  try {
    const l = await lireLogo(getDb(), getStockage(), acteur && !acteur.doitChangerMotDePasse ? acteur : null, cible);
    return new Response(Buffer.from(l.octets), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(l.octets.length),
        // Une fiche dépubliée ne garde pas son logo longtemps dans les caches partagés.
        "Cache-Control": l.publique ? "public, max-age=3600" : "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (e) {
    if (!(e instanceof ErreurAcces)) console.error("Lecture de logo en erreur", { erreur: e instanceof Error ? e.message : "inconnue" });
    return introuvable();
  }
}
