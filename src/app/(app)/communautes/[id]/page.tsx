import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { Alerte } from "@/components/formulaire";
import { Monogramme } from "@/components/monogramme";
import { getDb } from "@/db";
import { estAdmin, peutPublierCommunaute } from "@/lib/authz";
import { urlLogo } from "@/lib/logos";
import { GestionLogo } from "./logo";
import { LIBELLES_STATUT_EVENEMENT, LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { LIBELLES_RESEAU, RESEAUX } from "@/lib/validation/communautes";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerFicheCommunaute, listerResponsablesAttribuables } from "@/server/communautes";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { BasculePublication } from "../../publication";
import { AjoutResponsable, ControleArchivage, RetraitResponsable } from "./gestion";
import { PositionCommunaute } from "./position";

export const metadata: Metadata = { title: "Fiche communauté" };

const fmt = new Intl.NumberFormat("fr-FR");
const fmtDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Lome" });
const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" });

const LIBELLES_AUDIT: Record<string, string> = {
  "communaute.creee": "Création",
  "communaute.modifiee": "Modification",
  "communaute.archivee": "Archivage",
  "communaute.restauree": "Restauration",
  "communaute.logo_modifie": "Logo ajouté ou remplacé",
  "communaute.logo_retire": "Logo retiré",
  "responsable.attribue": "Responsable attribué",
  "responsable.retire": "Responsable retiré",
  "acces.refuse": "Accès refusé",
};

const STYLE_STATUT_EV: Record<string, string> = {
  realise: "bg-vert-voile text-vert",
  planifie: "bg-bleu-voile text-bleu",
  brouillon: "bg-ocre-voile text-ocre",
  annule: "bg-fond text-gris line-through",
};

export default async function PageCommunaute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  const { ok } = await searchParams;
  if (!schemaUuid.safeParse(id).success) notFound();

  const db = getDb();
  const admin = estAdmin(acteur);
  const f = await ouIntrouvable({ acteurId: acteur.id, ressource: "communaute", idRessource: id }, () => chargerFicheCommunaute(db, acteur, id));
  const candidats = admin && !f.communaute.archivedAt ? await listerResponsablesAttribuables(db, acteur, id) : [];
  const c = f.communaute;
  const liens = RESEAUX.filter((r) => c.socialLinks[r]);
  const peutModifier = f.champsModifiables.length > 0 && !c.archivedAt;
  const logo = urlLogo(c.id, { logoMaj: c.logoUpdatedAt, logoLargeur: c.logoLargeur, logoHauteur: c.logoHauteur });

  return (
    <div className="flex flex-col gap-8">
      {ok === "creee" && <Alerte type="succes">Communauté créée. Pensez à lui attribuer un responsable.</Alerte>}
      {ok === "modifiee" && <Alerte type="succes">Modifications enregistrées.</Alerte>}
      {c.archivedAt && (
        <Alerte type="info">
          Archivée le {fmtDate.format(c.archivedAt)}. Elle n&apos;apparaît plus dans le répertoire et ses responsables n&apos;y ont plus accès.
        </Alerte>
      )}

      <header className="apparition">
        <Link href="/communautes" className="lien text-sm">
          Communautés
        </Link>
        <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-end">
          <ViewTransition name={`communaute-${c.id}`}>
            <Monogramme nom={c.name} domaine={c.domains[0]} logo={logo} taille="xl" />
          </ViewTransition>
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap gap-1.5">
              {c.domains.map((d) => (
                <span key={d} className="pastille bg-bleu-voile text-bleu">
                  {d}
                </span>
              ))}
              {c.status === "inactive" && <span className="pastille bg-fond text-gris">Inactive</span>}
              {c.publishedAt && !c.archivedAt && <span className="pastille bg-terre text-white">Publique</span>}
            </div>
            <h1 className="titre-affiche mt-3 text-4xl sm:text-6xl">{c.name}</h1>
            <p className="mt-2 text-gris">
              {[c.location, c.foundedOn && `créée le ${fmtDate.format(new Date(c.foundedOn))}`, c.estimatedMembers !== null && `≈ ${fmt.format(c.estimatedMembers)} membres`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {peutModifier && (
              <Link href={`/communautes/${c.id}/modifier`} className="btn btn-secondaire">
                Modifier
              </Link>
            )}
            {peutModifier && <BasculePublication id={c.id} publie={Boolean(c.publishedAt)} type="communaute" />}
            {admin && <ControleArchivage id={c.id} nom={c.name} archivee={Boolean(c.archivedAt)} />}
          </div>
        </div>
      </header>

      <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [f.chiffres.realises, "Événements réalisés"],
          [f.chiffres.aVenir, "À venir"],
          [f.chiffres.participations, "Participations"],
          [f.chiffres.jeunes, "Jeunes déclarés"],
        ].map(([v, l]) => (
          <div key={l} className="carte p-5">
            <p className="surtitre text-gris">{l}</p>
            <p className="chiffre mt-3 text-4xl text-bleu">{fmt.format(Number(v))}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="carte p-6" aria-labelledby="titre-presentation">
            <h2 id="titre-presentation" className="surtitre text-gris">
              Présentation
            </h2>
            <p className="mt-4 whitespace-pre-line leading-relaxed">{c.description || <span className="text-gris">Pas encore de présentation.</span>}</p>
          </section>

          <section className="carte p-6" aria-labelledby="titre-evenements">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="titre-evenements" className="surtitre text-gris">
                Derniers événements
              </h2>
              <span className="flex gap-4 text-sm">
                {f.evenements.length > 0 && (
                  <Link href={`/evenements?communaute=${c.id}`} className="lien">
                    Tout l&apos;historique
                  </Link>
                )}
                {!c.archivedAt && (
                  <Link href={`/evenements/nouveau?communaute=${c.id}`} className="lien">
                    Déclarer un événement
                  </Link>
                )}
              </span>
            </div>
            {f.evenements.length === 0 ? (
              <p className="mt-4 text-gris">Aucun événement enregistré.</p>
            ) : (
              <ol className="mt-4 divide-y divide-trait">
                {f.evenements.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link href={`/evenements/${e.id}`} className="font-semibold hover:text-bleu">
                        {e.titre}
                      </Link>
                      <p className="text-sm text-gris">
                        {fmtDate.format(e.debut)} · {LIBELLES_TYPE_EVENEMENT[e.type]}
                        {e.participants !== null && ` · ${fmt.format(e.participants)} participants`}
                      </p>
                    </div>
                    <span className="flex gap-1.5">
                      <span className={`pastille ${STYLE_STATUT_EV[e.statut]}`}>{LIBELLES_STATUT_EVENEMENT[e.statut]}</span>
                      {e.statut === "realise" && !e.valideLe && <span className="pastille bg-ocre-voile text-ocre">À valider</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          {peutModifier && peutPublierCommunaute(acteur, c.id) && (
            <GestionLogo communauteId={c.id} nom={c.name} domaine={c.domains[0]} logo={logo} />
          )}
          {peutModifier && f.champsModifiables.includes("location") && (
            <PositionCommunaute
              communauteId={c.id}
              initiale={
                c.latitude !== null && c.longitude !== null
                  ? { latitude: c.latitude, longitude: c.longitude }
                  : null
              }
            />
          )}

          <section className="carte p-6" aria-labelledby="titre-contacts">
            <h2 id="titre-contacts" className="surtitre text-gris">
              Contacts
            </h2>
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-gris">E-mail</dt>
                <dd>{c.contactEmail ? <a className="lien" href={`mailto:${c.contactEmail}`}>{c.contactEmail}</a> : "Non renseigné"}</dd>
              </div>
              <div>
                <dt className="text-gris">Téléphone</dt>
                <dd>{c.contactPhone ? <a className="lien" href={`tel:${c.contactPhone.replace(/[^+0-9]/g, "")}`}>{c.contactPhone}</a> : "Non renseigné"}</dd>
              </div>
            </dl>
            {liens.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {liens.map((r) => (
                  <li key={r}>
                    <a href={c.socialLinks[r]} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-secondaire min-h-9 px-3 text-sm">
                      {LIBELLES_RESEAU[r]}
                      <span className="sr-only"> (nouvel onglet)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="carte p-6" aria-labelledby="titre-responsables">
            <h2 id="titre-responsables" className="surtitre text-gris">
              Responsables
            </h2>
            {f.responsables.length === 0 ? (
              <p className="mt-4 font-semibold text-ocre">Aucun responsable attribué.</p>
            ) : (
              <ul className="mt-4 divide-y divide-trait">
                {f.responsables.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      {admin ? (
                        <Link href={`/utilisateurs/${r.id}`} className="font-semibold hover:text-bleu">
                          {r.nom}
                        </Link>
                      ) : (
                        <p className="font-semibold">{r.nom}</p>
                      )}
                      {r.statut === "desactive" && <span className="ml-2 pastille bg-alerte-voile text-alerte">Désactivé</span>}
                    </div>
                    {admin && !c.archivedAt && <RetraitResponsable communauteId={c.id} userId={r.id} nom={r.nom} />}
                  </li>
                ))}
              </ul>
            )}
            {admin && !c.archivedAt && (
              <div className="mt-5 border-t border-trait pt-5">
                <AjoutResponsable communauteId={c.id} candidats={candidats} />
              </div>
            )}
          </section>

          {admin && (
            <section className="carte p-6" aria-labelledby="titre-historique">
              <h2 id="titre-historique" className="surtitre text-gris">
                Historique
              </h2>
              {f.historique.length === 0 ? (
                <p className="mt-4 text-sm text-gris">Aucune action enregistrée depuis la mise en service du journal.</p>
              ) : (
                <ol className="mt-4 flex flex-col gap-3 border-l-2 border-trait pl-4">
                  {f.historique.map((h) => (
                    <li key={h.id} className="relative text-sm">
                      <span aria-hidden className={`absolute -left-[1.35rem] top-1.5 size-2.5 ${h.resultat === "succes" ? "bg-bleu" : "bg-terre"}`} />
                      <p className="font-semibold">{LIBELLES_AUDIT[h.action] ?? h.action}</p>
                      <p className="text-gris">
                        {fmtDateHeure.format(h.date)}
                        {h.acteur && ` · ${h.acteur}`}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
              <Link href={`/journal?ressource=communaute&id=${c.id}`} className="lien mt-4 inline-block text-sm">
                Voir dans le journal d&apos;audit
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
