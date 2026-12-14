import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerConvention, optionsFormulaire } from "@/server/conventions";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { actionModifierConvention } from "../../actions";
import { FormulaireConvention } from "../../formulaire-convention";

export const metadata: Metadata = { title: "Modifier la convention" };

export default async function PageModifierConvention({ params }: { params: Promise<{ id: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) notFound();
  const db = getDb();
  const { f, options } = await ouIntrouvable({ acteurId: acteur.id, ressource: "convention", idRessource: id }, async () => ({
    // Ouvrir le formulaire n'est pas une consultation de plus : elle a été journalisée sur la fiche.
    f: await chargerConvention(db, acteur, id, { journaliser: false }),
    options: await optionsFormulaire(db, acteur),
  }));
  if (f.convention.archivedAt) notFound();
  const c = f.convention;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href={`/conventions/${c.id}`} className="lien font-mono text-sm">
          {c.reference}
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Modifier</h1>
        <p className="mt-2 text-gris">
          {f.communaute}. Le statut se change depuis la fiche, selon les transitions prévues.
        </p>
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireConvention
          action={actionModifierConvention.bind(null, c.id)}
          suivis={options.suivis}
          valeurs={{
            communityId: c.communityId,
            reference: c.reference,
            purpose: c.purpose,
            signedAt: c.signedAt ?? "",
            startsAt: c.startsAt,
            expiresAt: c.expiresAt,
            status: c.status === "en_preparation" ? "en_preparation" : "active",
            internalNotes: c.internalNotes,
            followUpUserId: c.followUpUserId ?? "",
          }}
          libelleEnvoi="Enregistrer"
          annulerVers={`/conventions/${c.id}`}
        />
      </div>
    </div>
  );
}
