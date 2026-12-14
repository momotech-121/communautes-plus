import type { Metadata } from "next";
import Link from "next/link";
import { FriseActivite } from "@/components/frise-activite";
import { Alerte } from "@/components/formulaire";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { chargerApercu } from "@/server/apercu";
import { exigerActeurPage } from "@/server/session";

export const metadata: Metadata = { title: "Tableau de bord" };

const fmtNombre = new Intl.NumberFormat("fr-FR");
const fmtDate = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });

function Indicateur({ valeur, libelle, detail, ton = "bleu" }: { valeur: number; libelle: string; detail?: string; ton?: "bleu" | "rouge" | "ocre" }) {
  const couleur = { bleu: "text-bleu", rouge: "text-rouge", ocre: "text-ocre" }[ton];
  return (
    <div className="carte flex flex-col justify-between p-5">
      <p className="surtitre text-gris">{libelle}</p>
      <p className={`chiffre mt-4 text-5xl ${couleur}`}>{fmtNombre.format(valeur)}</p>
      {detail && <p className="mt-1 text-sm text-gris">{detail}</p>}
    </div>
  );
}

export default async function TableauDeBord({ searchParams }: { searchParams: Promise<{ mdp?: string }> }) {
  const acteur = await exigerActeurPage();
  const { mdp } = await searchParams;
  const a = await chargerApercu(getDb(), acteur);
  const prenom = acteur.nom.split(" ")[0];
  // Lomé vit à l'heure UTC toute l'année, sans changement d'heure.
  const heure = new Date().getUTCHours();

  return (
    <div className="flex flex-col gap-8">
      {mdp === "ok" && <Alerte type="succes">Mot de passe enregistré.</Alerte>}

      <header className="apparition">
        <p className="surtitre text-rouge">{acteur.role === "admin" ? "Institut français du Togo" : "Espace responsable"}</p>
        <h1 className="titre-affiche mt-2 text-5xl sm:text-6xl">
          {heure < 18 ? "Bonjour" : "Bonsoir"}, {prenom}.
        </h1>
        <p className="mt-2 max-w-2xl text-gris">
          {acteur.role === "admin"
            ? "Vue d'ensemble du réseau des communautés partenaires."
            : `Vue de ${acteur.communauteIds.length > 1 ? `vos ${acteur.communauteIds.length} communautés` : "votre communauté"}.`}
        </p>
      </header>

      <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 lg:grid-cols-4 apparition [animation-delay:80ms]">
        <Indicateur valeur={a.communautes.actives} libelle="Communautés actives" detail={`sur ${a.communautes.total} suivies`} />
        <Indicateur valeur={a.periode.evenements} libelle="Événements réalisés" detail="sur douze mois" />
        <Indicateur
          valeur={a.periode.participations}
          libelle="Participations"
          detail={`dont ${fmtNombre.format(a.periode.jeunes)} jeunes déclarés`}
        />
        {a.conventionsAlerte ? (
          <Indicateur
            valeur={a.conventionsAlerte.aEcheance}
            libelle="Conventions à échéance"
            detail={
              a.conventionsAlerte.expirees > 0
                ? `sous 90 jours, et ${a.conventionsAlerte.expirees} expirée${a.conventionsAlerte.expirees > 1 ? "s" : ""}`
                : "sous 90 jours"
            }
            ton={a.conventionsAlerte.expirees > 0 ? "rouge" : "ocre"}
          />
        ) : (
          <Indicateur valeur={a.aVenir.length} libelle="À venir" detail="dans les 30 jours" />
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="carte p-6 apparition [animation-delay:160ms]">
          <FriseActivite donnees={a.frise} />
        </section>

        <section className="carte p-6 apparition [animation-delay:240ms]" aria-labelledby="titre-agenda">
          <h2 id="titre-agenda" className="surtitre text-gris">
            Agenda des 30 prochains jours
          </h2>
          {a.aVenir.length === 0 ? (
            <p className="mt-6 text-gris">Aucun événement prévu sur cette période.</p>
          ) : (
            <ol className="mt-4 divide-y divide-trait">
              {a.aVenir.map((e) => (
                <li key={e.id}>
                  <Link href={`/evenements/${e.id}`} className="group flex gap-4 py-3">
                  <time dateTime={e.debut.toISOString()} className="w-16 shrink-0 text-sm">
                    <span className="block font-bold capitalize">{fmtDate.format(e.debut)}</span>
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
