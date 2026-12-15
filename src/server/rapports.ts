import { asc, desc, eq, sql } from "drizzle-orm";
import { communities, events, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { estAdmin, type Acteur } from "@/lib/authz";
import { DEFINITIONS_INDICATEURS, FORMATS_EXPORT, libellesFiltres, type FiltresRapport, type FormatExport } from "@/lib/rapports";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { listerCommunautesCourtes } from "./communautes";
import { genererPdfRapport } from "./rapports-pdf";
import { genererXlsxRapport } from "./rapports-xlsx";
import {
  chargerIndicateurs,
  comparaisonAnnuelle,
  conditionEvenementsComptes,
} from "./statistiques";

// Rapports d'activité. Les chiffres viennent du même service que le tableau de bord
// (chargerIndicateurs), avec la même portée : un export ne voit jamais plus que l'écran.
// Les conventions n'y figurent pas, pour qu'un rapport puisse circuler sans rien dévoiler
// de l'espace confidentiel.

export const MAX_EVENEMENTS_RAPPORT = 2000;

export async function chargerRapport(db: Db, acteur: Acteur, f: FiltresRapport, maintenant = new Date()) {
  const comptes = conditionEvenementsComptes(acteur, f);
  const [indicateurs, comparaison, mesCommunautes, parCommunaute, liste, [auteur]] = await Promise.all([
    chargerIndicateurs(db, acteur, f),
    comparaisonAnnuelle(db, acteur, f, maintenant),
    listerCommunautesCourtes(db, acteur),
    db
      .select({
        id: communities.id,
        nom: communities.name,
        evenements: sql<number>`count(*)::int`,
        participants: sql<number>`coalesce(sum(${events.attendanceCount}), 0)::int`,
        jeunes: sql<number>`coalesce(sum(${events.youthCount}), 0)::int`,
      })
      .from(events)
      .innerJoin(communities, eq(communities.id, events.communityId))
      .where(comptes)
      .groupBy(communities.id, communities.name)
      .orderBy(desc(sql`count(*)`), asc(communities.name)),
    db
      .select({
        id: events.id,
        debut: events.startsAt,
        titre: events.title,
        communaute: communities.name,
        type: events.type,
        lieu: events.location,
        participants: events.attendanceCount,
        jeunes: events.youthCount,
        valideLe: events.validatedAt,
      })
      .from(events)
      .innerJoin(communities, eq(communities.id, events.communityId))
      .where(comptes)
      .orderBy(asc(events.startsAt), asc(events.title))
      .limit(MAX_EVENEMENTS_RAPPORT + 1),
    db.select({ nom: users.name }).from(users).where(eq(users.id, acteur.id)),
  ]);
  const nomAuteur = auteur?.nom ?? "Compte inconnu";

  const nomCommunaute = mesCommunautes.find((c) => c.id === f.communaute)?.nom;
  const perimetre = nomCommunaute
    ? nomCommunaute
    : estAdmin(acteur)
      ? "Toutes les communautés partenaires"
      : mesCommunautes.length === 1
        ? mesCommunautes[0]!.nom
        : `Communautés ${mesCommunautes
            .map((c) => c.nom)
            .join(", ")
            .replace(/, ([^,]*)$/, " et $1")}`;

  return {
    titre: "Rapport d'activité des communautés",
    genereLe: maintenant,
    auteur: nomAuteur,
    role: estAdmin(acteur) ? "Institut français du Togo" : "Responsable de communauté",
    perimetre,
    filtres: libellesFiltres(f, nomCommunaute),
    granularite: f.periode.granularite,
    // Bornes incluses, pour les écrire en toutes lettres (« du 1er janvier au 31 décembre »).
    bornes: {
      du: f.periode.du,
      au: new Date(f.periode.au.getTime() - 86_400_000),
      precedentDu: f.periode.precedente.du,
      precedentAu: new Date(f.periode.precedente.au.getTime() - 86_400_000),
    },
    toutesCommunautes: !nomCommunaute && estAdmin(acteur),
    inclureAttente: f.inclureAttente,
    ...indicateurs,
    comparaison,
    parCommunaute,
    evenements: liste.slice(0, MAX_EVENEMENTS_RAPPORT),
    tronque: liste.length > MAX_EVENEMENTS_RAPPORT,
    definitions: DEFINITIONS_INDICATEURS,
  };
}

export type Rapport = Awaited<ReturnType<typeof chargerRapport>>;

const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lome" });

export const libelleGeneration = (r: Rapport) => `${fmtDateHeure.format(r.genereLe)} (heure de Lomé), par ${r.auteur}, ${r.role}`;

/** Une tranche de série en clair : « mars 2026 » ou « semaine du 4 mai 2026 ». */
export function libelleTranche(debut: string, granularite: "semaine" | "mois") {
  const d = new Date(`${debut}T00:00:00Z`);
  return granularite === "mois"
    ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d)
    : `semaine du ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d)}`;
}

const TYPES_MIME: Record<FormatExport, string> = {
  pdf: "application/pdf",
  excel: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Produit le fichier demandé et journalise l'export (format, filtres utilisés, volume). */
export async function exporterRapport(db: Db, acteur: Acteur, f: FiltresRapport, format: FormatExport, maintenant = new Date()) {
  const r = await chargerRapport(db, acteur, f, maintenant);
  const contenu = format === "pdf" ? await genererPdfRapport(r) : genererXlsxRapport(r);

  await journaliser(db, {
    acteurId: acteur.id,
    action: ACTIONS_AUDIT.rapportExporte,
    typeRessource: "rapport",
    idRessource: f.communaute ?? null,
    metadonnees: {
      format,
      periode: `${f.periode.duSaisi}/${f.periode.auSaisi}`,
      filtres: (["communaute", "domaine", "type"] as const).filter((k) => f[k]),
      attente: f.inclureAttente,
      evenements: r.evenements.length,
      tronque: r.tronque,
    },
  });

  const suffixe = f.periode.preset === "perso" ? `${f.periode.duSaisi}-au-${f.periode.auSaisi}` : `${f.periode.preset}-${maintenant.toISOString().slice(0, 10)}`;
  const nom = `rapport-activite-${suffixe}.${FORMATS_EXPORT[format].extension}`;
  return { contenu, type: TYPES_MIME[format], nom };
}
