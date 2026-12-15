import type { Metadata } from "next";
import Link from "next/link";
import { CarteCommunautes } from "@/components/carte";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { communautesPubliques } from "@/server/publication";

export const metadata: Metadata = { title: "Communautés" };
export const dynamic = "force-dynamic";

export default async function AnnuairePublic() {
  const communautes = await communautesPubliques(getDb());
  const placees = communautes.filter(
    (c) => c.latitude !== null && c.longitude !== null,
  );
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="surtitre text-rouge">Annuaire</p>
        <h1 className="titre-affiche mt-2 text-4xl sm:text-6xl">
          Les communautés
        </h1>
        <p className="mt-3 max-w-2xl text-gris">
          Développement, données, cybersécurité, inclusion numérique : des collectifs animés par des bénévoles, qui se
          retrouvent régulièrement à Lomé.
        </p>
      </header>
      {placees.length > 0 && (
        <section aria-labelledby="titre-carte" className="flex flex-col gap-2">
          <h2 id="titre-carte" className="sr-only">
            Carte des communautés
          </h2>
          <CarteCommunautes
            libelle="Carte des communautés à Lomé"
            points={placees.map((c) => ({
              cle: c.slug,
              latitude: c.latitude!,
              longitude: c.longitude!,
              titre: c.nom,
              detail: [c.lieu, c.domaines.join(", ")]
                .filter(Boolean)
                .join(" · "),
              lien: `/public/communautes/${c.slug}`,
            }))}
          />
          <p className="text-xs text-gris">
            Positions à l&apos;échelle du quartier. Fond de carte OpenStreetMap
            : votre navigateur le charge depuis les serveurs
            d&apos;OpenStreetMap.
          </p>
        </section>
      )}{" "}
      {communautes.length === 0 ? (
        <p className="text-gris">Aucune communauté n&apos;a encore publié sa fiche.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {communautes.map((c) => (
            <li key={c.slug}>
              <Link href={`/public/communautes/${c.slug}`} className="carte flex h-full flex-col gap-4 p-5 hover:border-bleu">
                <span className="flex items-center gap-3">
                  <Monogramme nom={c.nom} domaine={c.domaines[0]} />
                  <span className="font-bold leading-tight">{c.nom}</span>
                </span>
                {c.description && <span className="line-clamp-3 text-sm text-gris">{c.description}</span>}
                <span className="mt-auto flex flex-wrap gap-1.5">
                  {c.domaines.map((d) => (
                    <span key={d} className="pastille bg-bleu-voile text-bleu">
                      {d}
                    </span>
                  ))}
                  {!c.active && <span className="pastille bg-fond text-gris">En pause</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
