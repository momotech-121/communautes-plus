import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alerte } from "@/components/formulaire";
import { getDb } from "@/db";
import { aujourdhuiLome, joursAvant, LIBELLES_STATUT_CONVENTION, seuilAtteint, type StatutAffiche } from "@/lib/conventions";
import { tailleLisible } from "@/lib/fichiers";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerConvention } from "@/server/conventions";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { delaiLisible, PastilleStatut } from "../statut";
import { Archivage, DepotConvention, Transition } from "./gestion";

export const metadata: Metadata = { title: "Convention" };

const fmtDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" });
const jourDe = (d: string) => new Date(`${d}T00:00:00Z`);

const LIBELLES_HISTORIQUE: Record<string, string> = {
  "convention.creee": "Création",
  "convention.modifiee": "Modification",
  "convention.statut_change": "Changement de statut",
  "convention.fichier_ajoute": "Fichier ajouté",
  "convention.fichier_remplace": "Fichier remplacé",
  "convention.telechargee": "Téléchargement",
  "convention.archivee": "Archivage",
  "convention.restauree": "Restauration",
  "acces.refuse": "Accès refusé",
};

export default async function PageConvention({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  const { ok } = await searchParams;
  if (!schemaUuid.safeParse(id).success) notFound();
  const f = await ouIntrouvable({ acteurId: acteur.id, ressource: "convention", idRessource: id }, () => chargerConvention(getDb(), acteur, id));
  const c = f.convention;
  const aujourdhui = aujourdhuiLome();
  const restant = joursAvant(c.expiresAt, aujourdhui);
  const seuil = c.status === "active" ? seuilAtteint(restant, f.seuils) : null;
  const archivee = Boolean(c.archivedAt);
  const total = Math.max(1, joursAvant(c.expiresAt, c.startsAt));
  const ecoule = Math.min(Math.max(joursAvant(aujourdhui, c.startsAt), 0), total);

  return (
    <div className="flex flex-col gap-8">
      {ok === "creee" && <Alerte type="succes">Convention créée. Joignez maintenant le fichier signé.</Alerte>}
      {ok === "modifiee" && <Alerte type="succes">Modifications enregistrées.</Alerte>}
      {archivee && <Alerte type="info">Convention archivée : hors de la liste courante et des alertes. Restaurez-la pour la modifier.</Alerte>}
      {f.statut === "expiree" && !archivee && (
        <Alerte type="erreur">Expirée depuis {-restant} jour{restant < -1 ? "s" : ""}. Résiliez-la ou préparez une nouvelle convention.</Alerte>
      )}
      {f.statut === "expire_bientot" && !archivee && seuil !== null && (
        <Alerte type="info">
          Seuil d&apos;alerte de {seuil} jours franchi : expiration {delaiLisible(c.expiresAt, aujourdhui)}.
        </Alerte>
      )}

      <header className="apparition">
        <Link href="/conventions" className="lien text-sm">
          Conventions
        </Link>
        <div className="mt-4 flex flex-wrap items-end gap-6">
          <div className="min-w-0 flex-1 basis-96">
            <div className="flex flex-wrap items-center gap-2">
              <PastilleStatut statut={f.statut} />
              <span className="surtitre flex items-center gap-2 text-vert">
                <span aria-hidden className="inline-block size-2 rounded-full bg-vert-vif" />
                Confidentiel
              </span>
            </div>
            <h1 className="titre-affiche mt-3 break-all font-mono text-4xl sm:text-5xl">{c.reference}</h1>
            <p className="mt-2 text-lg">
              Avec{" "}
              <Link href={`/communautes/${c.communityId}`} className="font-bold hover:text-bleu">
                {f.communaute}
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {!archivee && (
              <>
                <Link href={`/conventions/${c.id}/modifier`} className="btn btn-secondaire">
                  Modifier
                </Link>
                {f.transitions.map((t) => (
                  <Transition key={t} id={c.id} vers={t} reference={c.reference} />
                ))}
              </>
            )}
            <Archivage id={c.id} archivee={archivee} />
          </div>
        </div>
      </header>

      <section className="carte p-6" aria-labelledby="titre-periode">
        <h2 id="titre-periode" className="sr-only">
          Période
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="surtitre text-gris">Signature</p>
            <p className="mt-1 font-semibold">{c.signedAt ? fmtDate.format(jourDe(c.signedAt)) : "Non signée"}</p>
          </div>
          <div>
            <p className="surtitre text-gris">Début</p>
            <p className="mt-1 font-semibold">{fmtDate.format(jourDe(c.startsAt))}</p>
          </div>
          <div>
            <p className="surtitre text-gris">Expiration</p>
            <p className="mt-1 font-semibold">{fmtDate.format(jourDe(c.expiresAt))}</p>
          </div>
        </div>
        <div className="relative mt-6 h-2 bg-fond" role="img" aria-label={`${Math.round((ecoule / total) * 100)} % de la période écoulée`}>
          <div className={`h-full ${f.statut === "expiree" ? "bg-rouge-fonce" : f.statut === "expire_bientot" ? "bg-ocre" : "bg-bleu"}`} style={{ width: `${(ecoule / total) * 100}%` }} />
          {/* Repères des seuils d'alerte, placés avant l'expiration. */}
          {f.seuils.map((s) => {
            const pos = ((total - s) / total) * 100;
            return pos > 0 ? (
              <span key={s} className="absolute -top-1 h-4 w-px bg-encre" style={{ left: `${pos}%` }} title={`${s} jours avant`}>
                <span className="absolute top-5 -translate-x-1/2 text-[10px] text-gris">{s} j</span>
              </span>
            ) : null;
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="carte p-6">
            <h2 className="surtitre text-gris">Objet</h2>
            <p className="mt-4 whitespace-pre-line leading-relaxed">{c.purpose}</p>
          </section>
          <section className="rounded-xl carte border-l-4 border-l-rouge p-6">
            <h2 className="surtitre text-gris">Notes internes</h2>
            <p className="mt-4 whitespace-pre-line leading-relaxed">{c.internalNotes || <span className="text-gris">Aucune note.</span>}</p>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="carte flex flex-col gap-4 p-6" aria-labelledby="titre-fichier">
            <h2 id="titre-fichier" className="surtitre text-gris">
              Document
            </h2>
            {f.aFichier && c.fileName ? (
              <div className="flex items-center gap-3">
                <span aria-hidden className="grid size-12 shrink-0 place-items-center bg-bleu text-xs font-black uppercase text-white">
                  {c.fileName.split(".").pop()}
                </span>
                <div className="min-w-0 flex-1">
                  <a href={`/api/conventions/${c.id}/fichier`} className="block truncate font-semibold text-bleu hover:underline" download>
                    {c.fileName}
                  </a>
                  <p className="text-xs text-gris">
                    {c.fileSizeBytes ? tailleLisible(c.fileSizeBytes) : ""} · téléchargement journalisé
                  </p>
                </div>
              </div>
            ) : (
              <p className="font-semibold text-ocre">Aucun fichier joint.</p>
            )}
            {!archivee && <DepotConvention id={c.id} remplacement={f.aFichier} />}
          </section>

          <section className="carte p-6">
            <h2 className="surtitre text-gris">Suivi</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-gris">Responsable du suivi</dt>
                <dd className="font-semibold">{f.suivi ?? "Non attribué"}</dd>
              </div>
              <div>
                <dt className="text-gris">Saisie par</dt>
                <dd>{f.auteur}</dd>
              </div>
              <div>
                <dt className="text-gris">Consultations de la fiche</dt>
                <dd>{f.consultations}</dd>
              </div>
            </dl>
          </section>

          <section className="carte p-6" aria-labelledby="titre-historique">
            <h2 id="titre-historique" className="surtitre text-gris">
              Historique
            </h2>
            <ol className="mt-4 flex flex-col gap-3 border-l-2 border-trait pl-4">
              {f.historique.map((h) => {
                const m = h.metadonnees as { de?: string; vers?: string };
                return (
                  <li key={h.id} className="relative text-sm">
                    <span aria-hidden className="absolute -left-[1.35rem] top-1.5 size-2.5 bg-bleu" />
                    <p className="font-semibold">
                      {LIBELLES_HISTORIQUE[h.action] ?? h.action}
                      {m.vers && m.de && (<span className="font-normal text-gris"> : {LIBELLES_STATUT_CONVENTION[m.de as StatutAffiche]?.toLowerCase()} vers {LIBELLES_STATUT_CONVENTION[m.vers as StatutAffiche]?.toLowerCase()}</span>)}
                    </p>
                    <p className="text-gris">
                      {fmtDateHeure.format(h.date)}
                      {h.acteur && ` · ${h.acteur}`}
                    </p>
                  </li>
                );
              })}
              {f.historique.length === 0 && <li className="text-sm text-gris">Aucune action depuis la mise en service du journal.</li>}
            </ol>
            <Link href={`/journal?ressource=convention&id=${c.id}`} className="lien mt-4 inline-block text-sm">
              Tout l&apos;historique, consultations comprises
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
