import { getDb } from "@/db";
import { estFormatExport, lireFiltresRapport, type ParametresRapport } from "@/lib/rapports";
import { listerCommunautesCourtes } from "@/server/communautes";
import { exporterRapport } from "@/server/rapports";
import { acteurCourant } from "@/server/session";

// Export du rapport en PDF ou en classeur Excel, avec les filtres de l'écran. Les chiffres passent par
// le même service que la page, dans la même portée : un responsable n'exporte que ses
// communautés, quel que soit l'identifiant placé dans l'URL. Chaque export est journalisé.

const SANS_CACHE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const acteur = await acteurCourant();
  if (!acteur || acteur.doitChangerMotDePasse) return new Response("Connexion requise.", { status: 401, headers: SANS_CACHE });

  const recherche = new URL(request.url).searchParams;
  const format = recherche.get("format");
  if (!estFormatExport(format)) return new Response("Format inconnu.", { status: 400, headers: SANS_CACHE });

  const db = getDb();
  const maintenant = new Date();
  const permises = await listerCommunautesCourtes(db, acteur);
  const filtres = lireFiltresRapport(Object.fromEntries(recherche) as ParametresRapport, maintenant, permises);
  const { contenu, type, nom } = await exporterRapport(db, acteur, filtres, format, maintenant);

  return new Response(typeof contenu === "string" ? contenu : new Blob([contenu as Uint8Array<ArrayBuffer>]), {
    headers: {
      ...SANS_CACHE,
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${nom}"`,
      "Content-Security-Policy": "sandbox",
    },
  });
}
