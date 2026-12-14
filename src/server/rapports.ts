import { asc, desc, eq, sql } from "drizzle-orm";
import { communities, events, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { estAdmin, type Acteur } from "@/lib/authz";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import { DEFINITIONS_INDICATEURS, FORMATS_EXPORT, libellesFiltres, type FiltresRapport, type FormatExport } from "@/lib/rapports";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import { listerCommunautesCourtes } from "./communautes";
import { celluleCsv } from "./journal";
import { genererPdfRapport } from "./rapports-pdf";
import { chargerIndicateurs, conditionEvenementsComptes } from "./statistiques";

// Rapports d'activité. Les chiffres viennent du même service que le tableau de bord
// (chargerIndicateurs), avec la même portée : un export ne voit jamais plus que l'écran.
// Les conventions n'y figurent pas, pour qu'un rapport puisse circuler sans rien dévoiler
// de l'espace confidentiel.

export const MAX_EVENEMENTS_RAPPORT = 2000;

export async function chargerRapport(db: Db, acteur: Acteur, f: FiltresRapport, maintenant = new Date()) {
  const comptes = conditionEvenementsComptes(acteur, f);
  const [indicateurs, mesCommunautes, parCommunaute, liste, [auteur]] = await Promise.all([
    chargerIndicateurs(db, acteur, f),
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
    parCommunaute,
    evenements: liste.slice(0, MAX_EVENEMENTS_RAPPORT),
    tronque: liste.length > MAX_EVENEMENTS_RAPPORT,
    definitions: DEFINITIONS_INDICATEURS,
  };
}

export type Rapport = Awaited<ReturnType<typeof chargerRapport>>;

const fmtDateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lome" });
const fmtJourCsv = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Africa/Lome" });
const fmtHeureCsv = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });

export const libelleGeneration = (r: Rapport) => `${fmtDateHeure.format(r.genereLe)} (heure de Lomé), par ${r.auteur}, ${r.role}`;

/** Une tranche de série en clair : « mars 2026 » ou « semaine du 4 mai 2026 ». */
export function libelleTranche(debut: string, granularite: "semaine" | "mois") {
  const d = new Date(`${debut}T00:00:00Z`);
  return granularite === "mois"
    ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d)
    : `semaine du ${new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d)}`;
}

const ligne = (cellules: unknown[]) => cellules.map(celluleCsv).join(";");

/** Synthèse en sections, lisible dans un tableur : en-tête, indicateurs, séries, répartitions, définitions. */
export function csvSynthese(r: Rapport): string {
  const l: string[] = [];
  l.push(ligne([r.titre]), ligne(["Périmètre", r.perimetre]), ligne(["Généré le", libelleGeneration(r)]));
  for (const f of r.filtres) l.push(ligne([f.libelle, f.valeur]));
  l.push("", ligne(["Indicateur", "Période", "Période précédente"]));
  l.push(ligne(["Événements comptés", r.actuel.evenements, r.precedent.evenements]));
  l.push(ligne(["Participations cumulées", r.actuel.participants, r.precedent.participants]));
  l.push(ligne(["Jeunes bénéficiaires déclarés", r.actuel.jeunes, r.precedent.jeunes]));
  l.push(ligne(["Événements comptés sans donnée jeunes", r.actuel.sansJeunes, r.precedent.sansJeunes]));
  l.push(ligne(["Bilans réalisés en attente de validation", r.actuel.enAttente, r.precedent.enAttente]));
  l.push(ligne(["Événements annulés", r.actuel.annules, r.precedent.annules]));
  l.push(ligne(["Communautés avec au moins un événement compté", r.actuel.communautesActives, r.precedent.communautesActives]));
  l.push(ligne(["Communautés actives (à la date de génération)", r.communautes.actives, ""]));
  l.push("", ligne([r.granularite === "mois" ? "Mois" : "Semaine", "Événements", "Participations"]));
  for (const s of r.serie) l.push(ligne([libelleTranche(s.debut, r.granularite), s.evenements, s.participants]));
  l.push("", ligne(["Domaine", "Événements", "Participations"]));
  for (const d of r.parDomaine) l.push(ligne([d.domaine, d.evenements, d.participants]));
  l.push("", ligne(["Type d'événement", "Événements", "Participations"]));
  for (const t of r.parType) l.push(ligne([LIBELLES_TYPE_EVENEMENT[t.type], t.evenements, t.participants]));
  l.push("", ligne(["Communauté", "Événements", "Participations", "Jeunes"]));
  for (const c of r.parCommunaute) l.push(ligne([c.nom, c.evenements, c.participants, c.jeunes]));
  l.push("", ligne(["Terme", "Définition"]));
  for (const d of r.definitions) l.push(ligne([d.terme, d.definition]));
  return "﻿" + l.join("\r\n") + "\r\n";
}

/** Une ligne par événement compté. Aucune donnée nominative : il n'y en a pas dans les bilans. */
export function csvEvenements(r: Rapport): string {
  const entete = ["Date", "Heure", "Communauté", "Événement", "Type", "Lieu", "Participations", "Jeunes", "Bilan"];
  const corps = r.evenements.map((e) =>
    ligne([
      fmtJourCsv.format(e.debut),
      fmtHeureCsv.format(e.debut),
      e.communaute,
      e.titre,
      LIBELLES_TYPE_EVENEMENT[e.type],
      e.lieu,
      e.participants ?? "",
      e.jeunes ?? "",
      e.valideLe ? "Validé" : "En attente de validation",
    ]),
  );
  return "﻿" + [ligne(entete), ...corps].join("\r\n") + "\r\n";
}

const TYPES_MIME: Record<FormatExport, string> = {
  pdf: "application/pdf",
  synthese: "text/csv; charset=utf-8",
  evenements: "text/csv; charset=utf-8",
};

/** Produit le fichier demandé et journalise l'export (format, filtres utilisés, volume). */
export async function exporterRapport(db: Db, acteur: Acteur, f: FiltresRapport, format: FormatExport, maintenant = new Date()) {
  const r = await chargerRapport(db, acteur, f, maintenant);
  const contenu: Uint8Array | string =
    format === "pdf" ? await genererPdfRapport(r) : format === "synthese" ? csvSynthese(r) : csvEvenements(r);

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
  const nom = `rapport-${format === "pdf" ? "activite" : format}-${suffixe}.${FORMATS_EXPORT[format].extension}`;
  return { contenu, type: TYPES_MIME[format], nom };
}
