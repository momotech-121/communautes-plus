import type { Metadata } from "next";
import Link from "next/link";
import { CHAMPS_COMMUNAUTE_ADMIN, exiger, peutCreerCommunaute } from "@/lib/authz";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { actionCreerCommunaute } from "../actions";
import { FormulaireCommunaute, VALEURS_VIDES } from "../formulaire-communaute";

export const metadata: Metadata = { title: "Nouvelle communauté" };

export default async function PageNouvelleCommunaute() {
  const acteur = await exigerActeurPage();
  await ouIntrouvable({ acteurId: acteur.id, ressource: "communaute" }, async () => exiger(peutCreerCommunaute(acteur)));
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href="/communautes" className="lien text-sm">
          Communautés
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Nouvelle communauté</h1>
        <p className="mt-2 text-gris">Les responsables pourront ensuite compléter la présentation et les contacts.</p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireCommunaute
          action={actionCreerCommunaute}
          valeurs={VALEURS_VIDES}
          champs={CHAMPS_COMMUNAUTE_ADMIN.filter((c) => c !== "logoUrl")}
          libelleEnvoi="Créer la communauté"
          annulerVers="/communautes"
        />
      </div>
    </div>
  );
}
