import type { Metadata } from "next";
import { CodeQr } from "@/components/code-qr";
import { Marque } from "@/components/marque";
import { getDb } from "@/db";
import { jetonPresence } from "@/server/presences";
import { lienPresence } from "@/server/presences-lien";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { BoutonImprimer } from "./imprimer";

export const metadata: Metadata = { title: "Affiche de présence" };

// Affiche A4 à imprimer, hors de la coquille de l'application. Réservée à l'Institut.
export default async function AffichePresence() {
  const acteur = await exigerActeurPage();
  const jeton = await ouIntrouvable({ acteurId: acteur.id, ressource: "reglage" }, () => jetonPresence(getDb(), acteur));

  return (
    <div className="mx-auto flex min-h-screen max-w-[210mm] flex-col bg-white print:min-h-0">
      <div className="bandeau-tricolore" />
      <div className="flex flex-1 flex-col items-center gap-8 px-10 py-12 text-center">
        <Marque />
        <div>
          <p className="surtitre text-rouge">Vous participez à un événement aujourd&apos;hui ?</p>
          <h1 className="titre-affiche mt-3 text-6xl">Signalez votre présence</h1>
        </div>
        <CodeQr texte={lienPresence(jeton)} titre="QR code de présence" className="w-[110mm] max-w-full" />
        <ol className="flex max-w-xl flex-col gap-3 text-left text-lg">
          <li>
            <span className="font-black text-bleu">1.</span> Scannez le code avec l&apos;appareil photo de votre téléphone.
          </li>
          <li>
            <span className="font-black text-bleu">2.</span> Choisissez l&apos;événement du jour auquel vous assistez.
          </li>
          <li>
            <span className="font-black text-bleu">3.</span> Indiquez votre nom et votre tranche d&apos;âge. C&apos;est tout.
          </li>
        </ol>
        <p className="max-w-xl text-sm text-gris">
          Ces informations servent uniquement au bilan de l&apos;événement. Elles ne sont visibles que de la communauté
          organisatrice et de l&apos;Institut français du Togo.
        </p>
        <BoutonImprimer />
      </div>
    </div>
  );
}
