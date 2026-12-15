import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { actionResumerCompteRendu } from "@/app/actions-ia";
import { AssistantResume } from "@/components/assistant-ia";
import { Alerte } from "@/components/formulaire";
import { Monogramme } from "@/components/monogramme";
import { urlLogo } from "@/lib/logos";
import { getDb } from "@/db";
import { peutUtiliserIa } from "@/lib/authz";
import { LIBELLES_STATUT_EVENEMENT, LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { getEnv } from "@/lib/env";
import { aiConfiguree } from "@/lib/env-schema";
import { tailleLisible } from "@/lib/fichiers";
import { schemaUuid } from "@/lib/validation/comptes";
import { chargerEvenement } from "@/server/evenements";
import { donneesResume } from "@/server/ia";
import { mediasEvenement, PHOTOS_MAX_PAR_EVENEMENT } from "@/server/medias";
import { listerPresences } from "@/server/presences";
import { formaterTelephone } from "@/lib/validation/presences";
import { listerInscriptions } from "@/server/inscriptions";
import { GestionInscriptions } from "./inscriptions";
import { GestionMedias } from "./medias";
import { BasculePublication } from "../../publication";
import { ReporterPresences, RetirerPresence } from "./presences";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { STYLE_STATUT } from "../statut";
import { DepotPiece, Rouvrir, SupprimerBrouillon, SupprimerPiece, Valider } from "./gestion";

export const metadata: Metadata = { title: "Événement" };

const fmt = new Intl.NumberFormat("fr-FR");
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const fmtCourt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "UTC" });

const IMAGES = new Set(["image/png", "image/jpeg", "image/webp"]);

function Bloc({ titre, texte, vide }: { titre: string; texte: string; vide: string }) {
  return (
    <section className="carte p-6">
      <h2 className="surtitre text-gris">{titre}</h2>
      <p className="mt-4 whitespace-pre-line leading-relaxed">{texte || <span className="text-gris">{vide}</span>}</p>
    </section>
  );
}

export default async function PageEvenement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const acteur = await exigerActeurPage();
  const { id } = await params;
  const { ok } = await searchParams;
  if (!schemaUuid.safeParse(id).success) notFound();
  const f = await ouIntrouvable({ acteurId: acteur.id, ressource: "evenement", idRessource: id }, () => chargerEvenement(getDb(), acteur, id));
  const e = f.evenement;
  const memeJour = fmtJour.format(e.startsAt) === fmtJour.format(e.endsAt);
  // Aperçu des données IA : calculé par le même code que l'envoi réel.
  const ia = e.reportText.trim() && peutUtiliserIa(acteur) ? await donneesResume(getDb(), acteur, e.id) : null;
  const env = getEnv();
  const presences = await listerPresences(getDb(), acteur, e.id);
  const medias = await mediasEvenement(getDb(), acteur, e.id);
  const inscriptions = await listerInscriptions(getDb(), acteur, e.id);
  // Publier ne modifie pas le bilan : permis à l'Institut et au responsable, même après validation.
  const peutPublier = !f.communauteArchivee && (e.status !== "brouillon" || Boolean(e.publishedAt));
  const taux = e.attendanceCount && e.youthCount !== null ? Math.round((e.youthCount / e.attendanceCount) * 100) : null;

  return (
    <div className="flex flex-col gap-8">
      {ok === "cree" && <Alerte type="succes">Événement enregistré.</Alerte>}
      {ok === "modifie" && <Alerte type="succes">Modifications enregistrées.</Alerte>}
      {e.status === "realise" && !e.validatedAt && (
        <Alerte type="info">
          Bilan transmis, en attente de validation par l&apos;Institut.{f.droits.valider ? " Relisez-le puis validez." : ""}
        </Alerte>
      )}

      <header className="apparition">
        <Link href="/evenements" className="lien text-sm">
          Événements
        </Link>
        <div className="mt-4 flex flex-wrap items-end gap-6">
          <div className="min-w-0 flex-1 basis-96">
            <div className="flex flex-wrap gap-1.5">
              <span className={`pastille ${STYLE_STATUT[e.status]}`}>{LIBELLES_STATUT_EVENEMENT[e.status]}</span>
              <span className="pastille bg-fond text-encre">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
              {e.validatedAt && <span className="pastille bg-bleu text-white">Validé</span>}
              {e.publishedAt && <span className="pastille bg-vert text-white">Public</span>}
            </div>
            <h1 className={`titre-affiche mt-3 text-4xl sm:text-6xl ${e.status === "annule" ? "line-through decoration-4" : ""}`}>{e.title}</h1>
            <p className="mt-3 text-lg first-letter:uppercase">
              {fmtJour.format(e.startsAt)}, {fmtHeure.format(e.startsAt)}
              {memeJour ? ` à ${fmtHeure.format(e.endsAt)}` : ` au ${fmtJour.format(e.endsAt)}, ${fmtHeure.format(e.endsAt)}`}
            </p>
            {e.location && <p className="text-gris">{e.location}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            {f.droits.modifier && (
              <Link href={`/evenements/${e.id}/modifier`} className="btn btn-secondaire">
                {e.status === "realise" ? "Compléter le bilan" : "Modifier"}
              </Link>
            )}
            {f.droits.valider && <Valider id={e.id} />}
            {f.droits.rouvrir && <Rouvrir id={e.id} />}
            {f.droits.supprimer && <SupprimerBrouillon id={e.id} />}
            {peutPublier && <BasculePublication id={e.id} publie={Boolean(e.publishedAt)} type="evenement" />}
          </div>
        </div>
        <Link href={`/communautes/${e.communityId}`} className="mt-6 inline-flex items-center gap-3 hover:text-bleu">
          <Monogramme nom={f.communaute} domaine={f.domaine ?? undefined} logo={urlLogo(e.communityId, f.logoMaj)} />
          <span>
            <span className="block text-xs uppercase tracking-wide text-gris">Organisé par</span>
            <span className="font-bold">{f.communaute}</span>
          </span>
        </Link>
      </header>

      <section aria-label="Participation" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="carte p-5">
          <p className="surtitre text-gris">Participants</p>
          <p className="chiffre mt-3 text-4xl text-bleu">{e.attendanceCount === null ? "–" : fmt.format(e.attendanceCount)}</p>
        </div>
        <div className="carte p-5">
          <p className="surtitre text-gris">Jeunes bénéficiaires</p>
          <p className="chiffre mt-3 text-4xl text-bleu">{e.youthCount === null ? "–" : fmt.format(e.youthCount)}</p>
          {taux !== null && (
            <div className="mt-3 h-1.5 bg-fond" role="img" aria-label={`${taux} % des participants`}>
              <div className="h-full bg-terre" style={{ width: `${taux}%` }} />
            </div>
          )}
        </div>
        <div className="carte col-span-2 p-5 lg:col-span-1">
          <p className="surtitre text-gris">Suivi</p>
          <p className="mt-3 text-sm">
            Déclaré par <span className="font-semibold">{f.createur}</span> le {fmtCourt.format(e.createdAt)}
          </p>
          {e.validatedAt && (
            <p className="mt-1 text-sm">
              Validé par <span className="font-semibold">{f.validateur ?? "l'Institut"}</span> le {fmtCourt.format(e.validatedAt)}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-6">
          <Bloc titre="Description" texte={e.description} vide="Pas de description." />
          <Bloc titre="Objectifs" texte={e.objectives} vide="Objectifs non renseignés." />
          <Bloc titre="Résultats" texte={e.outcomes} vide={e.status === "realise" ? "Résultats à compléter." : "À renseigner après l'événement."} />
          <section className="carte p-6" aria-labelledby="titre-cr">
            <h2 id="titre-cr" className="surtitre text-gris">
              Compte rendu
            </h2>
            {e.reportText ? (
              <div className="mt-4 whitespace-pre-line border-l-4 border-bleu pl-4 leading-relaxed">{e.reportText}</div>
            ) : (
              <p className="mt-4 text-gris">{e.status === "realise" ? "Compte rendu pas encore transmis." : "Le compte rendu se rédige une fois l'événement réalisé."}</p>
            )}
          </section>
          {ia && (
            <AssistantResume
              action={actionResumerCompteRendu.bind(null, e.id)}
              configuree={aiConfiguree(env)}
              modele={env.AI_MODEL}
              apercu={JSON.stringify(ia.donnees, null, 2)}
              masques={ia.masques}
              tronque={ia.tronque}
            />
          )}
        </div>

        <div className="flex flex-col gap-6 self-start">
        <GestionMedias
          evenementId={e.id}
          titre={e.title}
          affiche={medias.affiche}
          photos={medias.photos}
          gerer={medias.gerer}
          publie={Boolean(e.publishedAt) && e.status !== "brouillon"}
          max={PHOTOS_MAX_PAR_EVENEMENT}
        />
        <GestionInscriptions
          evenementId={e.id}
          liste={inscriptions.liste}
          ouvertes={inscriptions.ouvertes}
          capacite={inscriptions.capacite}
          publie={inscriptions.publie}
          gerer={inscriptions.gerer}
          ouvrable={e.status !== "brouillon" && e.status !== "annule"}
        />
        <section id="presences" className="carte flex flex-col gap-4 p-6" aria-labelledby="titre-presences">
          <h2 id="titre-presences" className="surtitre text-gris">
            Présences par QR code ({presences.total})
          </h2>
          {presences.total === 0 ? (
            <p className="text-sm text-gris">
              Aucune présence déclarée. Le jour de l&apos;événement, les participants scannent le QR code affiché à l&apos;Institut.
            </p>
          ) : (
            <>
              <p className="text-sm">
                {presences.total} présent(s), dont <span className="font-semibold">{presences.jeunes} de moins de 25 ans</span>.{" "}
                Coordonnées laissées : {presences.avecEmail} e-mail(s), {presences.avecTelephone} téléphone(s).
                {e.attendanceCount !== null && e.attendanceCount !== presences.total && (
                  <span className="text-gris"> Le bilan indique {fmt.format(e.attendanceCount)} participant(s).</span>
                )}
              </p>
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-bleu">Voir la liste</summary>
                <ul className="mt-3 max-h-80 divide-y divide-trait overflow-y-auto">
                  {presences.liste.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        {p.nom}
                        <span className="ml-2 text-xs text-gris">
                          {p.jeune ? "moins de 25 ans" : "25 ans ou plus"} · {fmtHeure.format(p.date)}
                        </span>
                        {(p.email || p.telephone) && (
                          <span className="block break-words text-xs">
                            {p.email && (
                              <a href={`mailto:${p.email}`} className="text-bleu underline underline-offset-2">
                                {p.email}
                              </a>
                            )}
                            {p.email && p.telephone && " · "}
                            {p.telephone && (
                              <a href={`tel:${p.telephone}`} className="text-bleu underline underline-offset-2">
                                {formaterTelephone(p.telephone)}
                              </a>
                            )}
                          </span>
                        )}
                      </span>
                      {presences.droits.retirer && <RetirerPresence id={p.id} nom={p.nom} />}
                    </li>
                  ))}
                </ul>
              </details>
              <div className="flex flex-wrap gap-3">
                <a href={`/api/evenements/${e.id}/presences?format=xlsx`} className="btn btn-secondaire" download>
                  Télécharger la liste (Excel)
                </a>
                <a href={`/api/evenements/${e.id}/presences`} className="btn btn-secondaire" download>
                  Données brutes (CSV)
                </a>
              </div>
              {presences.droits.reporter && <ReporterPresences id={e.id} total={presences.total} jeunes={presences.jeunes} />}
            </>
          )}
        </section>
        <section className="carte flex flex-col gap-5 p-6" aria-labelledby="titre-pieces">
          <h2 id="titre-pieces" className="surtitre text-gris">
            Pièces jointes ({f.pieces.length})
          </h2>
          {f.pieces.length === 0 ? (
            <p className="text-sm text-gris">Aucune pièce jointe : photos, feuille de présence agrégée, support de présentation…</p>
          ) : (
            <ul className="divide-y divide-trait">
              {f.pieces.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  {IMAGES.has(p.mime) ? (
                    // eslint-disable-next-line @next/next/no-img-element -- fichier privé servi par la route protégée
                    <img src={`/api/pieces/${p.id}`} alt="" className="size-12 shrink-0 bg-fond object-cover" loading="lazy" />
                  ) : (
                    <span aria-hidden className="grid size-12 shrink-0 place-items-center bg-bleu-voile text-xs font-black uppercase text-bleu">
                      {p.nom.split(".").pop()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <a href={`/api/pieces/${p.id}?telecharger`} className="block truncate font-semibold hover:text-bleu" download>
                      {p.nom}
                    </a>
                    <p className="text-xs text-gris">{tailleLisible(p.taille)}</p>
                  </div>
                  {f.droits.modifier && <SupprimerPiece id={p.id} nom={p.nom} />}
                </li>
              ))}
            </ul>
          )}
          {f.droits.deposer && <DepotPiece evenementId={e.id} />}
          {f.droits.modifier && !f.droits.deposer && <p className="text-sm text-gris">Nombre maximal de pièces jointes atteint.</p>}
        </section>
        </div>
      </div>
    </div>
  );
}
