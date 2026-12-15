import type { Metadata } from "next";
import Link from "next/link";
import { Constellation } from "@/components/constellation";
import { getDb } from "@/db";
import { agendaPublic, chiffresPublics, communautesPubliques } from "@/server/publication";
import { LigneEvenement } from "./elements";

export const metadata: Metadata = { title: { absolute: "Communautés+ · Communautés tech de Lomé" } };
export const dynamic = "force-dynamic";

const fmt = new Intl.NumberFormat("fr-FR");

function Chiffre({ valeur, libelle, filet }: { valeur: number; libelle: string; filet: string }) {
  return (
    <div className={`border-t-4 ${filet} bg-white p-5`}>
      <p className="chiffre text-5xl text-bleu">{fmt.format(valeur)}</p>
      <p className="mt-2 text-sm text-gris">{libelle}</p>
    </div>
  );
}

export default async function AccueilPublic() {
  const db = getDb();
  const [chiffres, prochains, communautes] = await Promise.all([chiffresPublics(db), agendaPublic(db, "a_venir"), communautesPubliques(db)]);

  return (
    <div className="flex flex-col gap-14">
      <section className="relative overflow-hidden bg-bleu px-6 py-12 text-white sm:px-12">
        <Constellation className="pointer-events-none absolute -right-24 -top-10 hidden w-[560px] text-white/70 md:block" />
        <div className="relative max-w-2xl">
          <p className="surtitre text-white/75">Lomé · Réseau des communautés tech</p>
          <h1 className="titre-affiche mt-4 text-5xl sm:text-7xl">
            Apprendre, créer,
            <br />
            <span className="text-rouge [-webkit-text-stroke:1px_white]">se retrouver.</span>
          </h1>
          <p className="mt-6 text-lg text-white/85">
            Ateliers, meetups, hackathons et formations des communautés tech accompagnées par l&apos;Institut français du Togo.
            Ouverts à toutes et à tous.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/public/agenda" className="btn bg-white text-bleu hover:bg-bleu-voile">
              Voir l&apos;agenda
            </Link>
            <Link href="/public/communautes" className="btn border border-white text-white hover:bg-white/10">
              Découvrir les communautés
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="titre-chiffres">
        <h2 id="titre-chiffres" className="surtitre text-gris">
          Le réseau en {chiffres.annee}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Chiffre valeur={chiffres.communautesActives} libelle="communautés actives" filet="border-bleu" />
          <Chiffre valeur={chiffres.evenements} libelle="événements réalisés" filet="border-rouge" />
          <Chiffre valeur={chiffres.participants} libelle="participations" filet="border-bleu" />
          <Chiffre valeur={chiffres.jeunes} libelle="jeunes de moins de 25 ans" filet="border-rouge" />
        </div>
        <p className="mt-3 text-xs text-gris">
          Totaux de l&apos;année calculés sur les bilans validés par l&apos;Institut. Aucune donnée individuelle n&apos;est publiée.
        </p>
      </section>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="titre-prochains">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="titre-prochains" className="titre-affiche text-3xl">
              Prochains événements
            </h2>
            <Link href="/public/agenda" className="lien text-sm">
              Tout l&apos;agenda
            </Link>
          </div>
          {prochains.lignes.length === 0 ? (
            <p className="mt-6 text-gris">Aucun événement public annoncé pour le moment. Revenez bientôt.</p>
          ) : (
            <ul className="mt-2 divide-y divide-trait">
              {prochains.lignes.slice(0, 6).map((e) => (
                <LigneEvenement key={e.id} e={e} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="titre-communautes">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="titre-communautes" className="titre-affiche text-3xl">
              Communautés
            </h2>
            <Link href="/public/communautes" className="lien text-sm">
              Annuaire
            </Link>
          </div>
          {communautes.length === 0 ? (
            <p className="mt-6 text-gris">Les communautés n&apos;ont pas encore publié leur fiche.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {communautes.slice(0, 8).map((c) => (
                <li key={c.slug}>
                  <Link href={`/public/communautes/${c.slug}`} className="carte block p-4 hover:border-bleu">
                    <span className="block font-bold">{c.nom}</span>
                    <span className="text-sm text-gris">{c.domaines.join(" · ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {chiffres.domaines.length > 0 && (
            <p className="mt-6 text-sm text-gris">
              Domaines les plus représentés : {chiffres.domaines.map((d) => d.domaine).join(", ")}.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
