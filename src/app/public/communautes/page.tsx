import type { Metadata } from "next";
import { CarteCommunautes } from "@/components/carte";
import { PHOTOS } from "@/components/institut";
import { EnTetePage } from "../elements";
import { Annuaire } from "./annuaire";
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
      <EnTetePage surtitre="Annuaire" titre="Les communautés" photo={PHOTOS.conference}>
        <p className="mt-3 max-w-2xl text-lg text-gris">
          Développement, données, cybersécurité, inclusion numérique : des collectifs animés par des bénévoles, qui se
          retrouvent régulièrement à Lomé.
        </p>
      </EnTetePage>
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
      )}
      {communautes.length === 0 ? (
        <p className="text-gris">Aucune communauté n&apos;a encore publié sa fiche.</p>
      ) : (
        <Annuaire
          communautes={communautes.map((c) => ({ slug: c.slug, nom: c.nom, description: c.description, domaines: c.domaines, lieu: c.lieu, active: c.active, logo: c.logo }))}
        />
      )}
    </div>
  );
}
