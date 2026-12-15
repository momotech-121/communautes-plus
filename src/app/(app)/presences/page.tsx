import type { Metadata } from "next";
import Link from "next/link";
import { CodeQr } from "@/components/code-qr";
import { getDb } from "@/db";
import { evenementsDuJour, jetonPresence, statistiquesPresences } from "@/server/presences";
import { lienPresence } from "@/server/presences-lien";
import { ouIntrouvable } from "@/server/page";
import { exigerActeurPage } from "@/server/session";
import { RegenererCode } from "./regenerer";

export const metadata: Metadata = { title: "QR code de présence" };

const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtNombre = new Intl.NumberFormat("fr-FR");

export default async function PagePresences() {
  const acteur = await exigerActeurPage();
  // Réservé à l'Institut : un responsable reçoit une page introuvable, et le refus est journalisé.
  const jeton = await ouIntrouvable({ acteurId: acteur.id, ressource: "reglage" }, () => jetonPresence(getDb(), acteur));
  const lien = lienPresence(jeton);
  const maintenant = new Date();
  const duJour = await evenementsDuJour(getDb(), maintenant);
  const stats = await statistiquesPresences(getDb(), acteur);
  const pourcent = (n: number) => (stats.total === 0 ? "—" : `${Math.round((n / stats.total) * 100)} % des présences`);

  return (
    <div className="flex flex-col gap-8">
      <header className="apparition">
        <p className="surtitre text-vert">Accueil des participants</p>
        <h1 className="titre-affiche mt-2 text-4xl sm:text-6xl">QR code de présence</h1>
        <p className="mt-3 max-w-2xl text-gris">
          Un seul code, affiché à l&apos;Institut. En le scannant, chaque participant choisit l&apos;événement du jour auquel il
          assiste et indique son nom, sa tranche d&apos;âge et, s&apos;il le souhaite, son e-mail et son téléphone. La présence est rattachée à l&apos;événement, donc à la
          communauté qui l&apos;organise. Les événements d&apos;un autre jour ne sont jamais proposés.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section className="carte flex flex-col items-center gap-4 p-6" aria-labelledby="titre-code">
          <h2 id="titre-code" className="sr-only">
            Code à afficher
          </h2>
          <CodeQr texte={lien} titre="QR code de présence de l'Institut" className="size-64 sm:size-72" />
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/affiche-presence" className="btn btn-primaire" target="_blank">
              Imprimer l&apos;affiche
            </Link>
            <RegenererCode />
          </div>
        </section>

        <div className="flex flex-col gap-6">
          <section className="carte p-6" aria-labelledby="titre-jour">
            <h2 id="titre-jour" className="surtitre text-gris">
              Proposés aujourd&apos;hui, <span className="normal-case">{fmtJour.format(maintenant)}</span>
            </h2>
            {duJour.length === 0 ? (
              <p className="mt-4 text-gris">
                Aucun événement planifié aujourd&apos;hui. Un participant qui scanne le code verra un message le lui indiquer.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-trait">
                {duJour.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                    <Link href={`/evenements/${e.id}#presences`} className="font-semibold hover:text-bleu">
                      {e.titre}
                    </Link>
                    <span className="text-sm text-gris">
                      {e.communaute} · {fmtHeure.format(e.debut)} à {fmtHeure.format(e.fin)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="carte flex flex-col gap-4 p-6" aria-labelledby="titre-base">
            <h2 id="titre-base" className="surtitre text-gris">
              Base des présences
            </h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { l: "Présences", v: stats.total, d: `sur ${stats.evenements} événement(s)` },
                { l: "Moins de 25 ans", v: stats.jeunes, d: pourcent(stats.jeunes) },
                { l: "Avec e-mail", v: stats.avecEmail, d: pourcent(stats.avecEmail) },
                { l: "Avec téléphone", v: stats.avecTelephone, d: pourcent(stats.avecTelephone) },
              ].map((k) => (
                <div key={k.l}>
                  <dt className="text-sm text-gris">{k.l}</dt>
                  <dd className="text-3xl font-semibold tabular-nums">{fmtNombre.format(k.v)}</dd>
                  <dd className="text-xs text-gris">{k.d}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <a href="/api/presences/export?format=xlsx" className="btn btn-primaire" download>
                Télécharger toutes les présences (Excel)
              </a>
              <a href="/api/presences/export" className="btn btn-secondaire" download>
                Données brutes (CSV)
              </a>
              <span className="text-xs text-gris">
                Le fichier Excel est mis en forme aux couleurs du portail, avec les indicateurs ; le CSV sert aux imports dans
                un autre outil. Une ligne par présence : communauté, événement, date, nom, tranche d&apos;âge, e-mail et
                téléphone. Chaque export est inscrit au journal.
              </span>
            </div>
          </section>

          <section className="carte p-6 text-sm leading-relaxed" aria-labelledby="titre-regles">
            <h2 id="titre-regles" className="surtitre text-gris">
              Règles appliquées
            </h2>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5">
              <li>Seuls les événements planifiés ou réalisés qui ont lieu aujourd&apos;hui (heure de Lomé) sont proposés.</li>
              <li>Un même nom n&apos;est compté qu&apos;une fois par événement, quelle que soit la façon de l&apos;écrire.</li>
              <li>
                L&apos;e-mail et le téléphone sont facultatifs, donnés avec l&apos;accord de la personne et effacés un an après
                l&apos;événement. Aucune adresse IP n&apos;est conservée. La liste nominative n&apos;est visible que du responsable de
                la communauté et de l&apos;Institut.
              </li>
              <li>Le responsable reporte les décomptes dans le bilan d&apos;un clic, puis l&apos;Institut valide comme d&apos;habitude.</li>
              <li>Si une photo du code circule, régénérez-le : les anciennes affiches cessent aussitôt de fonctionner.</li>
            </ul>
            <p className="mt-4 break-all text-xs text-gris">Adresse encodée : {lien.replace(/code=.*/, "code=…")}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
