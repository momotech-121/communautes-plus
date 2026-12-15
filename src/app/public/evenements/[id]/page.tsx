import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { schemaUuid } from "@/lib/validation/comptes";
import { evenementPublic } from "@/server/publication";

export const dynamic = "force-dynamic";

const fmtJour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

async function charger(id: string) {
  if (!schemaUuid.safeParse(id).success) return null;
  return evenementPublic(getDb(), id);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const e = await charger((await params).id);
  return { title: e?.titre ?? "Événement" };
}

export default async function EvenementPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const e = await charger((await params).id);
  if (!e) notFound();
  const memeJour = fmtJour.format(e.debut) === fmtJour.format(e.fin);
  const passe = e.fin < new Date();

  return (
    <article className="flex max-w-3xl flex-col gap-8">
      <header>
        <Link href={passe ? "/public/agenda?quand=passes" : "/public/agenda"} className="lien text-sm">
          Agenda
        </Link>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="pastille bg-bleu-voile text-bleu">{LIBELLES_TYPE_EVENEMENT[e.type]}</span>
          {e.statut === "annule" && <span className="pastille bg-rouge text-white">Annulé</span>}
          {passe && e.statut !== "annule" && <span className="pastille bg-fond text-gris">Passé</span>}
        </div>
        <h1 className={`titre-affiche mt-3 text-4xl sm:text-6xl ${e.statut === "annule" ? "line-through decoration-4" : ""}`}>{e.titre}</h1>
        <p className="mt-4 text-lg first-letter:uppercase">
          {fmtJour.format(e.debut)}, {fmtHeure.format(e.debut)}
          {memeJour ? ` à ${fmtHeure.format(e.fin)}` : ` au ${fmtJour.format(e.fin)}, ${fmtHeure.format(e.fin)}`}
        </p>
        {e.lieu && <p className="text-gris">{e.lieu}</p>}
      </header>

      {e.description && <p className="whitespace-pre-line text-lg leading-relaxed">{e.description}</p>}

      <p className="border-l-4 border-rouge pl-4">
        Organisé par{" "}
        {e.communauteSlug ? (
          <Link href={`/public/communautes/${e.communauteSlug}`} className="lien font-bold">
            {e.communaute}
          </Link>
        ) : (
          <span className="font-bold">{e.communaute}</span>
        )}
        , avec l&apos;Institut français du Togo.
      </p>
    </article>
  );
}
