import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { getDb } from "@/db";
import { schemaUuid } from "@/lib/validation/comptes";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { chargerUtilisateur, listerCommunautesAttribuables } from "@/server/utilisateurs";
import { Pastilles } from "../pastilles";
import { BoutonRetrait, ControleMotDePasse, ControleStatut, FormulaireAttribution } from "./gestion";

export const metadata: Metadata = { title: "Fiche utilisateur" };

const fmtDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Lome" });

export default async function PageUtilisateur({ params }: { params: Promise<{ id: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  if (!schemaUuid.safeParse(id).success) notFound();

  const db = getDb();
  const [u, toutes] = await ouIntrouvable({ acteurId: acteur.id, ressource: "utilisateur", idRessource: id }, () =>
    Promise.all([chargerUtilisateur(db, acteur, id), listerCommunautesAttribuables(db, acteur)]),
  );
  const dejaAttribuees = new Set(u.rattachements.map((r) => r.id));
  const disponibles = toutes.filter((c) => !dejaAttribuees.has(c.id));
  const soiMeme = u.id === acteur.id;

  return (
    <div className="flex flex-col gap-8">
      <header className="apparition">
        <Link href="/utilisateurs" className="lien text-sm">
          Utilisateurs
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <ViewTransition name={`utilisateur-${u.id}`}>
              <h1 className="titre-affiche text-5xl">{u.nom}</h1>
            </ViewTransition>
            <p className="mt-2 text-gris">{u.email}</p>
          </div>
          <Pastilles role={u.role} statut={u.statut} temporaire={u.doitChangerMotDePasse} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="carte p-6" aria-labelledby="titre-communautes">
          <h2 id="titre-communautes" className="surtitre text-gris">
            Communautés attribuées
          </h2>
          {u.role === "admin" ? (
            <p className="mt-4">Un administrateur a accès à toutes les communautés.</p>
          ) : (
            <>
              {u.rattachements.length === 0 ? (
                <p className="mt-4 text-ocre">Aucune communauté : cette personne ne voit encore rien dans le portail.</p>
              ) : (
                <ul className="mt-4 divide-y divide-trait border-y border-trait">
                  {u.rattachements.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-semibold">{r.nom}</p>
                        <p className="text-sm text-gris">depuis le {fmtDate.format(r.depuis)}</p>
                      </div>
                      <BoutonRetrait userId={u.id} communauteId={r.id} nom={r.nom} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-6">
                <FormulaireAttribution userId={u.id} disponibles={disponibles} />
              </div>
            </>
          )}
        </section>

        <section className="carte flex flex-col gap-6 p-6" aria-labelledby="titre-compte">
          <h2 id="titre-compte" className="surtitre text-gris">
            Compte
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-gris">Créé le</dt>
            <dd>{fmtDate.format(u.creeLe)}</dd>
            <dt className="text-gris">Sessions ouvertes</dt>
            <dd>{u.sessionsActives}</dd>
          </dl>
          {soiMeme ? (
            <p className="text-sm text-gris">
              C&apos;est votre compte.{" "}
              <Link href="/mot-de-passe" className="lien">
                Changer mon mot de passe
              </Link>
            </p>
          ) : (
            <div className="flex flex-col gap-4 border-t border-trait pt-6">
              {u.statut === "actif" && <ControleMotDePasse id={u.id} nom={u.nom} />}
              <ControleStatut id={u.id} statut={u.statut} nom={u.nom} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
