import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { estAdmin } from "@/lib/authz";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerFicheCommunaute } from "@/server/communautes";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { actionModifierCommunaute } from "../../actions";
import { FormulaireCommunaute } from "../../formulaire-communaute";

export const metadata: Metadata = { title: "Modifier la communauté" };

export default async function PageModifierCommunaute({ params }: { params: Promise<{ id: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) notFound();
  const f = await ouIntrouvable({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, () => chargerFicheCommunaute(getDb(), acteur, id));
  if (f.champsModifiables.length === 0 || f.communaute.archivedAt) notFound();
  const c = f.communaute;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="apparition">
        <Link href={`/communautes/${c.id}`} className="lien text-sm">
          {c.name}
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Modifier</h1>
        {!estAdmin(acteur) && (
          <p className="mt-2 text-gris">
            Vous pouvez mettre à jour la présentation, le lieu et les contacts. Le nom, les domaines et le statut sont gérés par l&apos;Institut.
          </p>
        )}
      </header>
      <div className="carte p-6 sm:p-8">
        <FormulaireCommunaute
          action={actionModifierCommunaute.bind(null, c.id)}
          valeurs={{
            name: c.name,
            slug: c.slug,
            description: c.description,
            domains: c.domains,
            foundedOn: c.foundedOn ?? "",
            location: c.location ?? "",
            contactEmail: c.contactEmail ?? "",
            contactPhone: c.contactPhone ?? "",
            socialLinks: c.socialLinks,
            status: c.status,
            estimatedMembers: c.estimatedMembers === null ? "" : String(c.estimatedMembers),
          }}
          champs={f.champsModifiables.filter((x) => x !== "logoUrl")}
          libelleEnvoi="Enregistrer"
          annulerVers={`/communautes/${c.id}`}
        />
      </div>
    </div>
  );
}
