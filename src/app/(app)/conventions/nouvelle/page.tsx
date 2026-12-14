import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { aujourdhuiLome } from "@/lib/conventions";
import { optionsFormulaire } from "@/server/conventions";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { actionCreerConvention } from "../actions";
import { FormulaireConvention } from "../formulaire-convention";

export const metadata: Metadata = { title: "Nouvelle convention" };

export default async function PageNouvelleConvention({ searchParams }: { searchParams: Promise<{ communaute?: string }> }) {
  const acteur = await exigerActeurPage();
  const { communaute } = await searchParams;
  const options = await ouIntrouvable({ acteurId: acteur.id, ressource: "convention" }, () => optionsFormulaire(getDb(), acteur));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href="/conventions" className="lien text-sm">
          Conventions
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Nouvelle convention</h1>
        <p className="mt-2 text-gris">Le fichier signé s&apos;ajoute ensuite depuis la fiche, dans l&apos;espace privé.</p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireConvention
          action={actionCreerConvention}
          communautes={options.communautes}
          suivis={options.suivis}
          valeurs={{
            communityId: options.communautes.some((c) => c.id === communaute) ? communaute! : "",
            reference: "",
            purpose: "",
            signedAt: "",
            startsAt: aujourdhuiLome(),
            expiresAt: "",
            status: "en_preparation",
            internalNotes: "",
            followUpUserId: acteur.id,
          }}
          libelleEnvoi="Créer la convention"
          annulerVers="/conventions"
        />
      </div>
    </div>
  );
}
