import type { Metadata } from "next";
import Link from "next/link";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { communautesPubliques } from "@/server/publication";

export const metadata: Metadata = { title: "Communautés" };
export const dynamic = "force-dynamic";

export default async function AnnuairePublic() {
  const communautes = await communautesPubliques(getDb());
  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="surtitre text-rouge">Annuaire</p>
        <h1 className="titre-affiche mt-2 text-5xl">Les communautés</h1>
        <p className="mt-3 max-w-2xl text-gris">
          Développement, données, cybersécurité, inclusion numérique : des collectifs animés par des bénévoles, qui se
          retrouvent régulièrement à Lomé.
        </p>
      </header>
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
