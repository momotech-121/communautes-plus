import type { Metadata } from "next";
import Link from "next/link";
import { Marque } from "@/components/marque";
import { getDb } from "@/db";
import { evenementsDuJour, jetonValide } from "@/server/presences";
import { actionDeclarerPresence } from "./actions";
import { FormulairePresence } from "./formulaire";

export const metadata: Metadata = { title: "Présence", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bandeau-tricolore" />
      <main id="contenu" className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-5 py-10">
        <Link href="/public" aria-label="Espace public de Communautés+">
          <Marque />
        </Link>
        {children}
      </main>
    </div>
  );
}

export default async function PagePresence({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const jeton = typeof code === "string" ? code : "";
  const maintenant = new Date();

  if (!(await jetonValide(getDb(), jeton))) {
    return (
      <Cadre>
        <div>
          <p className="surtitre text-rouge">Présence</p>
          <h1 className="titre-affiche mt-2 text-4xl">Lien non valable</h1>
          <p className="mt-4 text-gris">
            Pour signaler votre présence, scannez le QR code affiché à l&apos;Institut français du Togo. Ce lien est incomplet
            ou a été remplacé par un nouveau code.
          </p>
        </div>
        <Link href="/public/agenda" className="btn btn-secondaire self-start">
          Voir l&apos;agenda public
        </Link>
      </Cadre>
    );
  }

  const evenements = (await evenementsDuJour(getDb(), maintenant)).map((e) => ({
    id: e.id,
    titre: e.titre,
    communaute: e.communaute,
    lieu: e.lieu,
    horaire: `${fmtHeure.format(e.debut)} à ${fmtHeure.format(e.fin)}`,
  }));

  return (
    <Cadre>
      <div>
        <p className="surtitre text-rouge first-letter:uppercase">{fmtJour.format(maintenant)}</p>
        <h1 className="titre-affiche mt-2 text-4xl">Je signale ma présence</h1>
      </div>
      {evenements.length === 0 ? (
        <div className="flex flex-col gap-4">
          <p className="text-gris">
            Aucun événement n&apos;est ouvert aux présences aujourd&apos;hui. Les présences ne se déclarent que le jour même de
            l&apos;événement.
          </p>
          <Link href="/public/agenda" className="btn btn-secondaire self-start">
            Voir les prochains événements
          </Link>
        </div>
      ) : (
        <FormulairePresence evenements={evenements} action={actionDeclarerPresence.bind(null, jeton)} />
      )}
    </Cadre>
  );
}
