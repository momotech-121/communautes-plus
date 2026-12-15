import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { STATUTS_DEMANDE_ACCES, type StatutDemandeAcces } from "@/lib/constantes";
import { compterDemandesEnAttente, listerDemandes, type FiltreDemandes } from "@/server/demandes-acces";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { listerCommunautesAttribuables } from "@/server/utilisateurs";
import { TraitementDemande } from "./traitement";

export const metadata: Metadata = { title: "Demandes d'accès" };

const ONGLETS: { valeur: FiltreDemandes; libelle: string }[] = [
  { valeur: "en_attente", libelle: "En attente" },
  { valeur: "acceptee", libelle: "Acceptées" },
  { valeur: "refusee", libelle: "Refusées" },
  { valeur: "toutes", libelle: "Toutes" },
];

const PASTILLE: Record<StatutDemandeAcces, { libelle: string; classe: string }> = {
  en_attente: { libelle: "En attente", classe: "bg-ocre-voile text-ocre" },
  acceptee: { libelle: "Acceptée", classe: "bg-vert-voile text-vert" },
  refusee: { libelle: "Refusée", classe: "bg-fond text-gris" },
};

const fmtDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lome" });

export default async function PageDemandes({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const acteur = await exigerActeurPage();
  const { statut } = await searchParams;
  const filtre: FiltreDemandes =
    statut === "toutes" || STATUTS_DEMANDE_ACCES.includes(statut as StatutDemandeAcces) ? (statut as FiltreDemandes) : "en_attente";

  const db = getDb();
  const { demandes, enAttente, communautes } = await ouIntrouvable({ acteurId: acteur.id, ressource: "demande_acces" }, async () => ({
    demandes: await listerDemandes(db, acteur, filtre),
    enAttente: await compterDemandesEnAttente(db, acteur),
    communautes: await listerCommunautesAttribuables(db, acteur),
  }));

  return (
    <div className="flex flex-col gap-8">
      <header className="apparition">
        <Link href="/utilisateurs" className="lien text-sm">
          Utilisateurs
        </Link>
        <h1 className="titre-affiche mt-3 text-5xl">Demandes d&apos;accès</h1>
        <p className="mt-2 max-w-2xl text-gris">
          Déposées depuis le formulaire public. Rien n&apos;est créé sans votre décision : accepter crée un compte responsable
          avec un mot de passe temporaire, refuser efface le message de la personne.
        </p>
      </header>

      <nav aria-label="Filtrer les demandes" className="flex flex-wrap gap-1 border-y border-trait py-3">
        {ONGLETS.map((o) => (
          <Link
            key={o.valeur}
            href={o.valeur === "en_attente" ? "/utilisateurs/demandes" : `/utilisateurs/demandes?statut=${o.valeur}`}
            aria-current={filtre === o.valeur ? "page" : undefined}
            className={`px-3 py-2 text-sm font-semibold transition-colors ${filtre === o.valeur ? "bg-bleu text-white" : "text-bleu hover:bg-bleu-voile"}`}
          >
            {o.libelle}
            {o.valeur === "en_attente" && enAttente > 0 && ` (${enAttente})`}
          </Link>
        ))}
      </nav>

      {demandes.length === 0 ? (
        <div className="carte p-10 text-center">
          <p className="font-semibold">{filtre === "en_attente" ? "Aucune demande en attente." : "Aucune demande dans cette catégorie."}</p>
          <p className="mt-1 text-sm text-gris">
            Le lien « Demander un accès » de la page de connexion mène au formulaire public.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4">
          {demandes.map((d) => (
            <li key={d.id} className="carte flex flex-col gap-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold">{d.nom}</h2>
                  <p className="text-sm text-gris break-all">{d.email}</p>
                </div>
                <span className={`pastille ${PASTILLE[d.statut].classe}`}>{PASTILLE[d.statut].libelle}</span>
              </div>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold">Communauté</dt>
                <dd>{d.communaute}</dd>
                {d.role && (
                  <>
                    <dt className="font-semibold">Rôle</dt>
                    <dd>{d.role}</dd>
                  </>
                )}
                <dt className="font-semibold">Reçue le</dt>
                <dd>{fmtDate.format(d.creeeLe)}</dd>
                {d.traiteeLe && (
                  <>
                    <dt className="font-semibold">Traitée le</dt>
                    <dd>
                      {fmtDate.format(d.traiteeLe)}
                      {d.traiteePar && `, par ${d.traiteePar}`}
                    </dd>
                  </>
                )}
              </dl>
              {d.message && (
                <blockquote className="rounded-xl whitespace-pre-line border-l-4 border-bleu bg-bleu-voile px-4 py-3 text-sm">{d.message}</blockquote>
              )}
              {d.statut === "en_attente" ? (
                <TraitementDemande id={d.id} nom={d.nom} communautes={communautes} />
              ) : (
                d.utilisateurId && (
                  <Link href={`/utilisateurs/${d.utilisateurId}`} className="lien self-start text-sm">
                    Voir le compte créé
                  </Link>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
