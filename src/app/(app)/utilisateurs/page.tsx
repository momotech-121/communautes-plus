import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { getDb } from "@/db";
import { ROLES, STATUTS_UTILISATEUR, type Role, type StatutUtilisateur } from "@/lib/constantes";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { compterDemandesEnAttente } from "@/server/demandes-acces";
import { listerUtilisateurs } from "@/server/utilisateurs";
import { Pastilles } from "./pastilles";

export const metadata: Metadata = { title: "Utilisateurs" };

type Recherche = { q?: string; role?: string; statut?: string };

export default async function PageUtilisateurs({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const role = ROLES.includes(p.role as Role) ? (p.role as Role) : undefined;
  const statut = STATUTS_UTILISATEUR.includes(p.statut as StatutUtilisateur) ? (p.statut as StatutUtilisateur) : undefined;
  const q = (p.q ?? "").slice(0, 100);

  const liste = await ouIntrouvable({ acteurId: acteur.id, ressource: "utilisateur" }, () =>
    listerUtilisateurs(getDb(), acteur, { recherche: q, role, statut }),
  );
  const filtre = Boolean(q || role || statut);
  const demandes = await compterDemandesEnAttente(getDb(), acteur);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4 apparition">
        <div>
          <p className="surtitre text-rouge">Administration</p>
          <h1 className="titre-affiche mt-2 text-5xl">Utilisateurs</h1>
          <p className="mt-2 text-gris">Comptes de l&apos;équipe et des responsables de communauté.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/utilisateurs/demandes" className="btn btn-secondaire">
            Demandes d&apos;accès
            {demandes > 0 && <span className="ml-1 bg-rouge px-1.5 text-xs font-bold text-white">{demandes}</span>}
          </Link>
          <Link href="/utilisateurs/nouveau" className="btn btn-primaire">
            Créer un compte
          </Link>
        </div>
      </header>

      <form role="search" className="carte grid gap-4 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end" action="/utilisateurs">
        <div>
          <label htmlFor="q" className="etiquette">
            Rechercher
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Nom ou adresse e-mail" className="champ" />
        </div>
        <div>
          <label htmlFor="role" className="etiquette">
            Rôle
          </label>
          <select id="role" name="role" defaultValue={role ?? ""} className="champ">
            <option value="">Tous</option>
            <option value="admin">Administrateur</option>
            <option value="responsable">Responsable</option>
          </select>
        </div>
        <div>
          <label htmlFor="statut" className="etiquette">
            Statut
          </label>
          <select id="statut" name="statut" defaultValue={statut ?? ""} className="champ">
            <option value="">Tous</option>
            <option value="actif">Actif</option>
            <option value="desactive">Désactivé</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-secondaire">
            Filtrer
          </button>
          {filtre && (
            <Link href="/utilisateurs" className="btn btn-discret">
              Effacer
            </Link>
          )}
        </div>
      </form>

      <section aria-labelledby="titre-liste">
        <h2 id="titre-liste" className="sr-only">
          Liste des comptes
        </h2>
        <p className="mb-3 text-sm text-gris" aria-live="polite">
          {liste.length} compte{liste.length > 1 ? "s" : ""}
          {filtre ? " correspondant aux filtres" : ""}
        </p>
        {liste.length === 0 ? (
          <div className="carte p-10 text-center">
            <p className="font-semibold">Aucun compte ne correspond.</p>
            <Link href="/utilisateurs" className="lien mt-2 inline-block">
              Voir tous les comptes
            </Link>
          </div>
        ) : (
          <ul className="grid gap-2">
            {liste.map((u) => (
              <li key={u.id}>
                <Link
                  href={`/utilisateurs/${u.id}`}
                  className="carte group grid gap-2 p-4 transition-colors hover:border-bleu sm:grid-cols-[1.2fr_1fr_auto] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0">
                    <ViewTransition name={`utilisateur-${u.id}`}>
                      <p className="truncate font-semibold group-hover:text-bleu">{u.nom}</p>
                    </ViewTransition>
                    <p className="truncate text-sm text-gris">{u.email}</p>
                  </div>
                  <p className="truncate text-sm">
                    {u.role === "admin"
                      ? "Toutes les communautés"
                      : u.communautes.length
                        ? u.communautes.join(", ")
                        : <span className="text-ocre">Aucune communauté attribuée</span>}
                  </p>
                  <Pastilles role={u.role} statut={u.statut} temporaire={u.doitChangerMotDePasse} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
