import type { Metadata } from "next";
import Link from "next/link";
import { Alerte } from "@/components/formulaire";
import { BarresClassees } from "@/components/graphiques/barres-classees";
import { Colonnes } from "@/components/graphiques/colonnes";
import { getDb } from "@/db";
import { estAdmin } from "@/lib/authz";
import { LIBELLES_STATUT_EVENEMENT, LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { PRESETS_PERIODE, resoudrePeriode, type Periode } from "@/lib/periode";
import { listerCommunautesCourtes } from "@/server/communautes";
import { exigerActeurPage } from "@/server/session";
import { chargerTableauDeBord, type Alerte as AlerteTdb } from "@/server/statistiques";
import { PhotoInstitut, PHOTOS } from "@/components/institut";

export const metadata: Metadata = { title: "Tableau de bord" };

type Recherche = { mdp?: string; periode?: string; du?: string; au?: string; communaute?: string; attente?: string };

const fmt = new Intl.NumberFormat("fr-FR");
const fmtDate = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });
const fmtMoisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const fmtMoisLong = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "numeric", timeZone: "UTC" });
const fmtJourLong = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtRelatif = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });

function libellesTranche(debut: string, p: Periode) {
  const d = new Date(`${debut}T00:00:00Z`);
  if (p.granularite === "mois") {
    const court = fmtMoisCourt.format(d).replace(".", "");
    return { court: d.getUTCMonth() === 0 ? `${court} ${String(d.getUTCFullYear()).slice(2)}` : court, long: fmtMoisLong.format(d) };
  }
  return { court: fmtJourCourt.format(d), long: `semaine du ${fmtJourLong.format(d)}` };
}

function depuis(date: Date, maintenant: number) {
  const minutes = Math.round((date.getTime() - maintenant) / 60000);
  if (Math.abs(minutes) < 60) return fmtRelatif.format(minutes, "minute");
  const heures = Math.round(minutes / 60);
  if (Math.abs(heures) < 24) return fmtRelatif.format(heures, "hour");
  return fmtRelatif.format(Math.round(heures / 24), "day");
}

function Evolution({ actuel, precedent }: { actuel: number; precedent: number }) {
  // Sans données avant, une « hausse » ne voudrait rien dire.
  if (precedent === 0) return <span className="text-gris">aucune donnée sur la période précédente</span>;
  if (actuel === precedent) return <span className="text-gris">stable par rapport à la période précédente</span>;
  const hausse = actuel > precedent;
  const ecart = actuel - precedent;
  return (
    <span className={hausse ? "text-vert" : "text-alerte"}>
      <span aria-hidden>{hausse ? "▲" : "▼"} </span>
      {hausse ? "+" : "−"}
      {fmt.format(Math.abs(ecart))}
      <span className="text-gris"> par rapport à la période précédente</span>
    </span>
  );
}

function Indicateur({ libelle, valeur, detail, ton = "bleu", href }: { libelle: string; valeur: string; detail?: React.ReactNode; ton?: "bleu" | "rouge" | "ocre"; href?: string }) {
  const couleur = { bleu: "text-bleu", rouge: "text-alerte", ocre: "text-ocre" }[ton];
  // Filet de couleur en tête de carte : les quatre chiffres clés dominent la page.
  const filet = { bleu: "border-t-bleu", rouge: "border-t-alerte", ocre: "border-t-ocre" }[ton];
  const cadre = `carte flex flex-col border-t-4 p-5 sm:p-6 ${filet}`;
  const contenu = (
    <>
      <p className="surtitre text-gris">{libelle}</p>
      <p className={`chiffre mt-3 text-6xl ${couleur}`}>{valeur}</p>
      {detail && <p className="mt-2 text-sm">{detail}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`${cadre} transition-[border-color,box-shadow] hover:border-x-bleu hover:border-b-bleu hover:shadow-[0_6px_20px_-12px_rgba(0,0,145,0.45)]`}>
      {contenu}
    </Link>
  ) : (
    <div className={cadre}>{contenu}</div>
  );
}

const STYLE_ALERTE: Record<AlerteTdb["niveau"], string> = {
  critique: "rounded-xl border-alerte bg-alerte-voile",
  attention: "rounded-xl border-ocre bg-ocre-voile",
  info: "rounded-xl border-bleu bg-bleu-voile",
};

export default async function TableauDeBord({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acteur = await exigerActeurPage();
  const p = await searchParams;
  const db = getDb();
  const maintenant = new Date();
  const periode = resoudrePeriode(p, maintenant);
  const communautes = await listerCommunautesCourtes(db, acteur);
  // Seule une communauté de la portée est retenue ; la portée reste de toute façon appliquée en SQL.
  const communaute = communautes.some((c) => c.id === p.communaute) ? p.communaute : undefined;
  const inclureAttente = p.attente === "1";
  const t = await chargerTableauDeBord(db, acteur, { periode, communaute, inclureAttente }, maintenant);

  const admin = estAdmin(acteur);
  const prenom = acteur.nom.split(" ")[0];
  const heure = maintenant.getUTCHours(); // Lomé est en UTC toute l'année.
  const parametres = { communaute, attente: inclureAttente ? "1" : undefined };
  const lienPeriode = (preset: string) => {
    const u = new URLSearchParams();
    u.set("periode", preset);
    for (const [k, v] of Object.entries(parametres)) if (v) u.set(k, v);
    return `/tableau-de-bord?${u.toString()}`;
  };
  const filtreEvenements = `du=${periode.duSaisi}&au=${periode.auSaisi}${communaute ? `&communaute=${communaute}` : ""}`;
  const nomCommunaute = communautes.find((c) => c.id === communaute)?.nom;
  const qualif = inclureAttente ? "réalisés, validés ou en attente" : "réalisés et validés";

  return (
    <div className="flex flex-col gap-8">
      {p.mdp === "ok" && <Alerte type="succes">Mot de passe enregistré.</Alerte>}

      <header className="apparition grid overflow-hidden rounded-2xl border border-trait bg-white lg:grid-cols-[1.6fr_1fr]">
        <div className="p-6 sm:p-8">
        <p className="surtitre text-vert">{admin ? "Institut français du Togo" : "Espace responsable"}</p>
        <h1 className="titre-affiche mt-2 text-5xl sm:text-6xl">
          {heure < 18 ? "Bonjour" : "Bonsoir"}, {prenom}.
        </h1>
        <p className="mt-2 max-w-2xl text-gris">
          {nomCommunaute
            ? `${nomCommunaute}, ${periode.libelle.toLowerCase()}.`
            : admin
              ? `Le réseau des communautés partenaires, ${periode.libelle.toLowerCase()}.`
              : `${acteur.communauteIds.length > 1 ? `Vos ${acteur.communauteIds.length} communautés` : "Votre communauté"}, ${periode.libelle.toLowerCase()}.`}
        </p>
        </div>
        <div className="relative hidden min-h-52 lg:block">
          <PhotoInstitut photo={PHOTOS.entree} sizes="30vw" priority />
        </div>
      </header>

      {/* Une seule rangée de filtres, au-dessus de tout ce qu'elle concerne. */}
      <form action="/tableau-de-bord" className="flex flex-col gap-4 border-y border-trait py-4 apparition [animation-delay:40ms]" aria-label="Filtres du tableau de bord">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Période">
          {(Object.keys(PRESETS_PERIODE) as (keyof typeof PRESETS_PERIODE)[])
            .filter((k) => k !== "perso")
            .map((k) => (
              <Link
                key={k}
                href={lienPeriode(k)}
                aria-current={periode.preset === k ? "true" : undefined}
                className={`px-3 py-2 text-sm font-semibold transition-colors ${periode.preset === k ? "bg-bleu text-white" : "text-bleu hover:bg-bleu-voile"}`}
              >
                {PRESETS_PERIODE[k]}
              </Link>
            ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_auto_1fr_auto_auto] lg:items-end">
          <input type="hidden" name="periode" value="perso" />
          <div>
            <label htmlFor="du" className="etiquette">
              Du
            </label>
            <input id="du" name="du" type="date" defaultValue={periode.duSaisi} required className="champ" />
          </div>
          <div>
            <label htmlFor="au" className="etiquette">
              Au
            </label>
            <input id="au" name="au" type="date" defaultValue={periode.auSaisi} required className="champ" />
          </div>
          {communautes.length > 1 ? (
            <div>
              <label htmlFor="communaute" className="etiquette">
                Communauté
              </label>
              <select id="communaute" name="communaute" defaultValue={communaute ?? ""} className="champ">
                <option value="">{admin ? "Toutes" : "Toutes les miennes"}</option>
                {communautes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span />
          )}
          <label className="flex items-center gap-2 text-sm lg:pb-3">
            <input type="checkbox" name="attente" value="1" defaultChecked={inclureAttente} className="size-4 accent-[var(--color-bleu)]" />
            Inclure les bilans en attente
          </label>
          <button type="submit" className="btn btn-secondaire">
            Appliquer
          </button>
        </div>
      </form>

      <section aria-label="Indicateurs clés" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 apparition [animation-delay:80ms]">
        <Indicateur
          libelle="Communautés actives"
          valeur={fmt.format(t.communautes.actives)}
          detail={<span className="text-gris">sur {fmt.format(t.communautes.total)} suivie{t.communautes.total > 1 ? "s" : ""}, {fmt.format(t.actuel.communautesActives)} avec un événement sur la période</span>}
          href="/communautes"
        />
        <Indicateur
          libelle="Événements"
          valeur={fmt.format(t.actuel.evenements)}
          detail={
            <>
              <Evolution actuel={t.actuel.evenements} precedent={t.precedent.evenements} />
              {!inclureAttente && t.actuel.enAttente > 0 && (
                <span className="mt-1 block text-ocre">
                  + {fmt.format(t.actuel.enAttente)} bilan{t.actuel.enAttente > 1 ? "s" : ""} en attente de validation
                </span>
              )}
            </>
          }
          href={`/evenements?statut=realise&${filtreEvenements}`}
        />
        <Indicateur
          libelle="Participants cumulés"
          valeur={fmt.format(t.actuel.participants)}
          detail={
            <>
              <Evolution actuel={t.actuel.participants} precedent={t.precedent.participants} />
              <span className="mt-1 block text-gris">
                dont {fmt.format(t.actuel.jeunes)} jeunes bénéficiaires
                {t.actuel.participants > 0 && ` (${Math.round((t.actuel.jeunes / t.actuel.participants) * 100)} %)`}
              </span>
            </>
          }
        />
        {t.conventions ? (
          <Indicateur
            libelle="Conventions actives"
            valeur={fmt.format(t.conventions.actives)}
            ton={t.conventions.expirees > 0 || t.conventions.urgentes > 0 ? "rouge" : t.conventions.aEcheance > 0 ? "ocre" : "bleu"}
            detail={
              <span className="text-gris">
                {fmt.format(t.conventions.aEcheance)} à échéance proche
                {t.conventions.expirees > 0 && `, ${fmt.format(t.conventions.expirees)} expirée${t.conventions.expirees > 1 ? "s" : ""}`}
              </span>
            }
            href="/conventions"
          />
        ) : (
          <Indicateur
            libelle="À venir"
            valeur={fmt.format(t.aVenir.length)}
            detail={<span className="text-gris">dans les 30 prochains jours</span>}
            href="/evenements"
          />
        )}
      </section>

      <p className="-mt-4 text-xs text-gris">
        Événements {qualif}, datés dans la période. Les participants additionnent les présences déclarées : une même personne peut être comptée plusieurs fois.
      </p>

      {t.alertes.length > 0 && (
        <section aria-labelledby="titre-alertes" className="apparition [animation-delay:120ms]">
          <h2 id="titre-alertes" className="surtitre mb-3 text-gris">
            Alertes prioritaires
          </h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {t.alertes.map((a) => (
              <li key={a.href + a.texte}>
                <Link href={a.href} className={`flex items-center gap-4 border-l-4 p-4 transition-transform hover:translate-x-0.5 ${STYLE_ALERTE[a.niveau]}`}>
                  <span className="chiffre text-3xl">{fmt.format(a.nombre)}</span>
                  <span className="font-semibold">{a.texte}</span>
                  <span className="sr-only">{a.niveau === "critique" ? "(urgent)" : ""}</span>
                  <span aria-hidden className="ml-auto text-xl">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}


      <div className="grid gap-6 xl:grid-cols-2">
        <section className="carte p-6">
          <Colonnes
            titre={`Événements par ${periode.granularite}`}
            points={t.serie.map((s) => ({ cle: s.debut, ...libellesTranche(s.debut, periode), valeur: s.evenements }))}
            unite={["événement", "événements"]}
          />
        </section>
        <section className="carte p-6">
          <Colonnes
            titre={`Participants par ${periode.granularite}`}
            points={t.serie.map((s) => ({ cle: s.debut, ...libellesTranche(s.debut, periode), valeur: s.participants }))}
            unite={["participant", "participants"]}
          />
        </section>
        <section className="carte p-6">
          <BarresClassees
            titre="Répartition par domaine"
            sousTitre="Nombre d'événements. Un événement compte pour chaque domaine de sa communauté."
            lignes={t.parDomaine.map((d) => ({
              cle: d.domaine,
              libelle: d.domaine,
              valeur: d.evenements,
              detail: `${fmt.format(d.participants)} participants`,
              href: `/communautes?domaine=${encodeURIComponent(d.domaine)}`,
            }))}
          />
        </section>
        <section className="carte p-6">
          <BarresClassees
            titre="Types d'événements"
            sousTitre="Nombre d'événements par type."
            lignes={t.parType.map((d) => ({
              cle: d.type,
              libelle: LIBELLES_TYPE_EVENEMENT[d.type],
              valeur: d.evenements,
              detail: `${fmt.format(d.participants)} participants, ${t.actuel.evenements ? Math.round((d.evenements / t.actuel.evenements) * 100) : 0} % des événements`,
              href: `/evenements?type=${d.type}&statut=realise&${filtreEvenements}`,
            }))}
          />
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <section className="carte p-6" aria-labelledby="titre-flux">
          <h2 id="titre-flux" className="font-bold">
            Dernières activités
          </h2>
          {t.flux.length === 0 ? (
            <p className="mt-4 text-gris">Aucune activité.</p>
          ) : (
            <ol className="mt-4 flex flex-col gap-3 border-l-2 border-trait pl-4">
              {t.flux.map((f) => {
                const valideEnDernier = f.valideLe !== null && f.valideLe >= f.modifieLe;
                const recent = valideEnDernier ? f.valideLe! : f.modifieLe;
                const action = valideEnDernier
                    ? "bilan validé"
                    : f.creeLe.getTime() === f.modifieLe.getTime()
                      ? "déclaré"
                      : "mis à jour";
                return (
                  <li key={f.id} className="relative text-sm">
                    <span aria-hidden className={`absolute -left-[1.35rem] top-1.5 size-2.5 ${action === "bilan validé" ? "bg-bleu" : "bg-encre/40"}`} />
                    <Link href={`/evenements/${f.id}`} className="font-semibold hover:text-bleu">
                      {f.titre}
                    </Link>
                    <p className="text-gris">
                      {f.communaute} · {action} · {LIBELLES_STATUT_EVENEMENT[f.statut].toLowerCase()} · {depuis(recent, maintenant.getTime())}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className="carte p-6" aria-labelledby="titre-agenda">
          <h2 id="titre-agenda" className="font-bold">
            Agenda des 30 prochains jours
          </h2>
          {t.aVenir.length === 0 ? (
            <p className="mt-4 text-gris">Aucun événement prévu sur cette période.</p>
          ) : (
            <ol className="mt-4 divide-y divide-trait">
              {t.aVenir.map((e) => (
                <li key={e.id}>
                  <Link href={`/evenements/${e.id}`} className="group flex gap-4 py-3">
                    <time dateTime={e.debut.toISOString()} className="w-16 shrink-0 text-sm">
                      <span className="block font-bold first-letter:uppercase">{fmtDate.format(e.debut)}</span>
                      <span className="text-gris">{fmtHeure.format(e.debut)}</span>
                    </time>
                    <div className="min-w-0">
                      <p className="truncate font-semibold group-hover:text-bleu">{e.titre}</p>
                      <p className="truncate text-sm text-gris">
                        {LIBELLES_TYPE_EVENEMENT[e.type]} · {e.communaute}
                        {e.statut === "brouillon" && <span className="ml-2 pastille bg-ocre-voile text-ocre">Brouillon</span>}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
