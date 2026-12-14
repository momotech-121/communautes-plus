import Link from "next/link";
import { connection } from "next/server";
import { Marque } from "@/components/marque";

// Rendu à la demande : la CSP pose un nonce neuf à chaque requête, incompatible avec une page figée au build.
export default async function Introuvable() {
  await connection();
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bandeau-tricolore" />
      <main id="contenu" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <Marque />
        <p className="chiffre mt-12 text-[9rem] leading-none text-bleu sm:text-[12rem]">
          4<span className="text-rouge">0</span>4
        </p>
        <h1 className="titre-affiche mt-4 text-4xl">Page introuvable</h1>
        <p className="mt-3 max-w-xl text-gris">
          Cette page n&apos;existe pas ou n&apos;est pas accessible avec votre compte. Si ce lien vous a été transmis,
          vérifiez auprès de la personne qui l&apos;a envoyé qu&apos;il vous est bien destiné.
        </p>
        <Link href="/" className="btn btn-primaire mt-8 self-start">
          Revenir à l&apos;accueil
        </Link>
      </main>
    </div>
  );
}
