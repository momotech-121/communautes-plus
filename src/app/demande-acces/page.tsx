import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PhotoInstitut, PHOTOS } from "@/components/institut";
import { Marque } from "@/components/marque";
import { acteurCourant } from "@/server/session";
import { FormulaireDemandeAcces } from "./formulaire";

export const metadata: Metadata = { title: "Demander un accès" };

export default async function PageDemandeAcces() {
  if (await acteurCourant()) redirect("/tableau-de-bord");

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.2fr]">
      <aside aria-hidden className="relative hidden lg:block">
        <div className="sticky top-0 h-screen">
          <PhotoInstitut photo={PHOTOS.conference} sizes="45vw" decorative priority />
        </div>
      </aside>
      <main id="contenu" className="flex flex-1 flex-col items-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-xl apparition">
          <Marque />
          <p className="surtitre mt-10 text-vert">Responsables de communauté</p>
          <h1 className="titre-affiche mt-2 text-5xl">Demander un accès</h1>
          <p className="mt-3 text-gris">
            Vous animez une communauté technologique partenaire, ou qui souhaite le devenir ? Présentez-vous : l&apos;équipe
            de l&apos;Institut examine chaque demande et crée le compte si elle l&apos;accepte.
          </p>
          <div className="carte mt-8 p-6 sm:p-8">
            <FormulaireDemandeAcces />
          </div>
        </div>
      </main>
    </div>
  );
}
