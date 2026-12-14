import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { estAdmin } from "@/lib/authz";
import { communautesPourEvenement } from "@/server/evenements";
import { exigerActeurPage } from "@/server/session";
import { actionCreerEvenement } from "../actions";
import { FormulaireEvenement } from "../formulaire-evenement";

export const metadata: Metadata = { title: "Déclarer un événement" };

export default async function PageNouvelEvenement({ searchParams }: { searchParams: Promise<{ communaute?: string }> }) {
  const acteur = await exigerActeurPage();
  const { communaute } = await searchParams;
  const communautes = await communautesPourEvenement(getDb(), acteur);
  if (communautes.length === 0) notFound();
  // La communauté proposée dans l'URL n'est retenue que si elle est dans la portée.
  const choisie = communautes.find((c) => c.id === communaute)?.id ?? (communautes.length === 1 ? communautes[0]!.id : "");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href="/evenements" className="lien text-sm">
          Événements
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Déclarer un événement</h1>
        <p className="mt-2 text-gris">Commencez en brouillon si tout n&apos;est pas arrêté : vous pourrez compléter le bilan après coup.</p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireEvenement
          action={actionCreerEvenement}
          communautes={communautes}
          admin={estAdmin(acteur)}
          valeurs={{
            communityId: choisie,
            title: "",
            type: "atelier",
            status: "planifie",
            location: "",
            startsAt: "",
            endsAt: "",
            description: "",
            objectives: "",
            outcomes: "",
            attendanceCount: "",
            youthCount: "",
            reportText: "",
          }}
          libelleEnvoi="Enregistrer l'événement"
          annulerVers="/evenements"
        />
      </div>
    </div>
  );
}
