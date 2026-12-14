import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { estAdmin } from "@/lib/authz";
import { saisieDepuisDate } from "@/lib/validation/evenements";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerEvenement } from "@/server/evenements";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { actionModifierEvenement } from "../../actions";
import { FormulaireEvenement } from "../../formulaire-evenement";

export const metadata: Metadata = { title: "Modifier l'événement" };

export default async function PageModifierEvenement({ params }: { params: Promise<{ id: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) notFound();
  const f = await ouIntrouvable({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, () => chargerEvenement(getDb(), acteur, id));
  // Un événement validé n'est plus modifiable par le responsable : la page n'existe pas pour lui.
  if (!f.droits.modifier) notFound();
  const e = f.evenement;
  const n = (v: number | null) => (v === null ? "" : String(v));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href={`/evenements/${e.id}`} className="lien text-sm">
          {e.title}
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Modifier</h1>
        <p className="mt-2 text-gris">Organisé par {f.communaute}.</p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireEvenement
          action={actionModifierEvenement.bind(null, e.id)}
          admin={estAdmin(acteur)}
          valeurs={{
            communityId: e.communityId,
            title: e.title,
            type: e.type,
            status: e.status,
            location: e.location ?? "",
            startsAt: saisieDepuisDate(e.startsAt),
            endsAt: saisieDepuisDate(e.endsAt),
            description: e.description,
            objectives: e.objectives,
            outcomes: e.outcomes,
            attendanceCount: n(e.attendanceCount),
            youthCount: n(e.youthCount),
            reportText: e.reportText,
          }}
          libelleEnvoi="Enregistrer"
          annulerVers={`/evenements/${e.id}`}
        />
      </div>
    </div>
  );
}
