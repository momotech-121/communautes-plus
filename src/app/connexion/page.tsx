import type { Metadata } from "next";
import { like } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Constellation } from "@/components/constellation";
import { Marque } from "@/components/marque";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { DOMAINE_DEMO } from "@/lib/constantes";
import { acteurCourant } from "@/server/session";
import { FormulaireConnexion } from "./formulaire";

export const metadata: Metadata = { title: "Connexion" };

const LIBELLES_DEMO: Record<string, string> = {
  admin: "Administrateur",
  responsable1: "Responsable 1",
  responsable2: "Responsable 2",
  responsable3: "Responsable 3",
};

export default async function PageConnexion({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  if (await acteurCourant()) redirect("/tableau-de-bord");
  const { suite } = await searchParams;

  // Les raccourcis n'apparaissent que si la base contient les comptes fictifs du seed.
  const demo = await getDb()
    .select({ email: users.email })
    .from(users)
    .where(like(users.email, `%@${DOMAINE_DEMO}`));
  const comptesDemo = demo
    .map((u) => ({ email: u.email, libelle: LIBELLES_DEMO[u.email.split("@")[0]!] }))
    .filter((c): c is { email: string; libelle: string } => Boolean(c.libelle))
    .sort((a, b) => a.libelle.localeCompare(b.libelle));

  return (
    <div className="flex min-h-screen flex-col">
      <div className="bandeau-tricolore" />
      <div className="grid flex-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Panneau éditorial */}
        <aside aria-label="Présentation du portail" className="relative hidden overflow-hidden bg-bleu text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
          <Constellation className="pointer-events-none absolute -right-24 -top-10 w-[620px] text-white/80" />
          <Marque inverse />
          <div className="relative max-w-lg">
            <p className="surtitre text-white/70">Lomé · Réseau des communautés tech</p>
            <h1 className="titre-affiche mt-4 text-7xl xl:text-8xl">
              Suivre,
              <br />
              mesurer,
              <br />
              <span className="text-rouge [-webkit-text-stroke:1px_white]">relier.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-white/80">
              Le registre des communautés partenaires, leurs événements et leurs conventions, en un seul endroit.
            </p>
          </div>
          
        </aside>

        {/* Formulaire */}
        <main id="contenu" className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
          <div className="mx-auto w-full max-w-md apparition">
            <div className="lg:hidden">
              <Marque />
            </div>
            <p className="surtitre mt-10 text-rouge lg:mt-0">Espace de travail</p>
            <h2 className="titre-affiche mt-2 text-5xl">Connexion</h2>
            <p className="mt-3 text-gris">
              Accès réservé à l&apos;équipe de l&apos;Institut et aux responsables de communauté. Les comptes sont créés par
              l&apos;Institut.
            </p>
            <div className="mt-8">
              <FormulaireConnexion suite={suite ?? "/tableau-de-bord"} comptesDemo={comptesDemo} />
            </div>
            <p className="mt-8 border-t border-trait pt-6 text-sm text-gris">
              Vous animez une communauté et n&apos;avez pas encore de compte ?{" "}
              <Link href="/demande-acces" className="lien font-semibold">
                Demander un accès
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
