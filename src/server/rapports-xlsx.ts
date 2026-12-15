import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import type { Rapport } from "./rapports";
import { libelleTranche } from "./rapports";
import { classeurXlsx, lettreColonne, type Cellule, type Feuille, type Ligne, type TypeCellule } from "./xlsx";

// Classeur Excel du rapport : une feuille par partie, chacune avec le même en-tête
// (titre, Institut, période et périmètre), des tableaux à bordures, en-têtes colorés,
// lignes de total et formats de nombre, de pourcentage et de date.

const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const fmtJourLome = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });
const fmtMois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const majuscule = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const c = (v: string | number | Date | null, t: TypeCellule, zebre = false): Cellule => ({ v, t, zebre });

/** Hauteur d'une ligne fusionnée : Excel n'ajuste pas seul la hauteur des cellules fusionnées. */
// Les notes sont en italique corps 10 : environ 1,25 caractère par unité de largeur de colonne.
const hauteurPour = (texte: string, largeurTotale: number) => Math.max(1, Math.ceil(texte.length / (largeurTotale * 1.25))) * 14 + 4;

function nouvelleFeuille(r: Rapport, nom: string, largeurs: number[], paysage = false) {
  const lignes: Ligne[] = [];
  const fusions: string[] = [];
  const derniere = lettreColonne(largeurs.length - 1);
  const total = largeurs.reduce((s, w) => s + w, 0);

  const pleine = (v: string, t: TypeCellule, hauteur?: number) => {
    const n = lignes.length + 1;
    lignes.push({ cellules: [c(v, t)], hauteur: hauteur ?? (t === "note" ? hauteurPour(v, total) : undefined) });
    if (largeurs.length > 1) fusions.push(`A${n}:${derniere}${n}`);
  };

  pleine(r.titre, "titre", 28);
  pleine(`Institut français du Togo, portail COMMUNAUTÉS+. ${r.perimetre}.`, "note");
  pleine(`Période du ${fmtJour.format(r.bornes.du)} au ${fmtJour.format(r.bornes.au)}. Établi le ${fmtJourLome.format(r.genereLe)} à ${fmtHeure.format(r.genereLe)} par ${r.auteur}.`, "note");
  lignes.push({ cellules: [] });

  return {
    lignes,
    fusions,
    pleine,
    vide: () => lignes.push({ cellules: [] }),
    ligne: (cellules: Cellule[], hauteur?: number) => lignes.push({ cellules, hauteur }),
    /** Ajoute un tableau : en-tête coloré, lignes à bordures (zébrées si demandé), total en gras. */
    tableau: (entetes: string[], corps: Cellule[][], o: { total?: Cellule[]; zebre?: boolean; hauteurEntete?: number } = {}) => {
      const debut = lignes.length + 1;
      lignes.push({ cellules: entetes.map((e) => c(e, "entete")), hauteur: o.hauteurEntete ?? 30 });
      corps.forEach((l, i) => lignes.push({ cellules: o.zebre && i % 2 === 1 ? l.map((x) => (x ? { ...x, zebre: true } : x)) : l }));
      if (o.total) lignes.push({ cellules: o.total });
      return { debut, fin: lignes.length };
    },
    finir: (o: { figer?: number; filtre?: string } = {}): Feuille => ({ nom, largeurs, lignes, fusions, paysage, ...o }),
  };
}

export function genererXlsxRapport(r: Rapport): Uint8Array {
  const a = r.actuel;
  const p = r.precedent;
  const entetePeriode = (du: Date, au: Date) => `Du ${fmtJour.format(du)} au ${fmtJour.format(au)}`;
  const valeurFiltre = (libelle: string) => r.filtres.find((x) => x.libelle === libelle)?.valeur ?? "";

  // 1. Synthèse
  const s = nouvelleFeuille(r, "Synthèse", [46, 22, 22, 16]);
  s.ligne([c("Critères du rapport", "section")], 20);
  const criteres: [string, string][] = [
    ["Période", `Du ${fmtJour.format(r.bornes.du)} au ${fmtJour.format(r.bornes.au)}`],
    ["Établi le", `${fmtJourLome.format(r.genereLe)} à ${fmtHeure.format(r.genereLe)} (heure de Lomé)`],
    ["Établi par", `${r.auteur}, ${r.role}`],
    ["Périmètre", r.perimetre],
    ["Domaine", valeurFiltre("Domaine")],
    ["Type d'événement", valeurFiltre("Type d'événement")],
    ["Événements pris en compte", r.inclureAttente ? "Réalisés, bilan validé ou en attente de validation" : "Réalisés, bilan validé par l'Institut"],
  ];
  for (const [libelle, valeur] of criteres) {
    const n = s.lignes.length + 1;
    s.ligne([c(libelle, "libelle"), c(valeur, "texte"), c(null, "texte"), c(null, "texte")], valeur.length > 60 ? 32 : undefined);
    s.fusions.push(`B${n}:D${n}`);
  }
  s.vide();
  s.ligne([c("Indicateurs clés", "section")], 20);
  const ecart = (x: number, y: number) => c(x - y, "nombre");
  s.tableau(
    ["Indicateur", entetePeriode(r.bornes.du, r.bornes.au), `Période précédente (${entetePeriode(r.bornes.precedentDu, r.bornes.precedentAu).toLowerCase()})`, "Écart"],
    [
      [c("Événements réalisés", "texte"), c(a.evenements, "nombre"), c(p.evenements, "nombre"), ecart(a.evenements, p.evenements)],
      [c("Participations cumulées", "texte"), c(a.participants, "nombre"), c(p.participants, "nombre"), ecart(a.participants, p.participants)],
      [c("Dont jeunes bénéficiaires", "texte"), c(a.jeunes, "nombre"), c(p.jeunes, "nombre"), ecart(a.jeunes, p.jeunes)],
      [c("Part des jeunes dans les participations", "texte"), c(a.participants ? a.jeunes / a.participants : 0, "pourcent"), c(p.participants ? p.jeunes / p.participants : 0, "pourcent"), c(null, "texte")],
      [c("Communautés ayant organisé au moins un événement", "texte"), c(a.communautesActives, "nombre"), c(p.communautesActives, "nombre"), ecart(a.communautesActives, p.communautesActives)],
      [c("Communautés actives à la date du rapport", "texte"), c(r.communautes.actives, "nombre"), c(null, "texte"), c(null, "texte")],
    ],
    { hauteurEntete: 46 },
  );
  s.vide();
  if (a.enAttente > 0 && !r.inclureAttente) {
    s.pleine(
      a.enAttente > 1
        ? `${a.enAttente} événements réalisés sur la période attendent la validation de leur bilan par l'Institut ; ils ne sont pas comptés.`
        : "Un événement réalisé sur la période attend la validation de son bilan par l'Institut ; il n'est pas compté.",
      "note",
    );
  }
  if (a.sansJeunes > 0) s.pleine(`L'effectif des jeunes n'a pas été renseigné pour ${a.sansJeunes} événement(s) : le nombre de jeunes est un minimum.`, "note");
  s.pleine("Une même personne venue à plusieurs événements est comptée à chaque fois : les participations cumulées ne sont pas un nombre de personnes distinctes.", "note");

  // 2. Évolution
  const ev = nouvelleFeuille(r, "Évolution", [28, 16, 18]);
  ev.tableau(
    [r.granularite === "mois" ? "Mois" : "Semaine", "Événements", "Participations"],
    r.serie.map((x) => [
      c(majuscule(r.granularite === "mois" ? fmtMois.format(new Date(`${x.debut}T00:00:00Z`)) : libelleTranche(x.debut, "semaine")), "texte"),
      c(x.evenements, "nombre"),
      c(x.participants, "nombre"),
    ]),
    { total: [c("Total", "totalTexte"), c(a.evenements, "totalNombre"), c(a.participants, "totalNombre")], zebre: true },
  );

  // 2 bis. D'une année sur l'autre
  const cmp = r.comparaison;
  const an = nouvelleFeuille(r, "Année précédente", [34, 22, 22, 14]);
  const variation = (x: number, y: number) =>
    c(y === 0 ? null : (x - y) / y, "pourcent");
  an.tableau(
    [
      "Indicateur",
      entetePeriode(r.bornes.du, r.bornes.au),
      `Même période un an plus tôt (${entetePeriode(cmp.bornesAnPasse.du, new Date(cmp.bornesAnPasse.au.getTime() - 86_400_000)).toLowerCase()})`,
      "Évolution",
    ],
    [
      [
        c("Événements réalisés", "texte"),
        c(cmp.actuel.evenements, "nombre"),
        c(cmp.anPasse.evenements, "nombre"),
        variation(cmp.actuel.evenements, cmp.anPasse.evenements),
      ],
      [
        c("Participations cumulées", "texte"),
        c(cmp.actuel.participants, "nombre"),
        c(cmp.anPasse.participants, "nombre"),
        variation(cmp.actuel.participants, cmp.anPasse.participants),
      ],
      [
        c("Jeunes bénéficiaires", "texte"),
        c(cmp.actuel.jeunes, "nombre"),
        c(cmp.anPasse.jeunes, "nombre"),
        variation(cmp.actuel.jeunes, cmp.anPasse.jeunes),
      ],
    ],
    { hauteurEntete: 46 },
  );
  an.vide();
  an.ligne([c("Totaux par année civile", "section")], 20);
  an.tableau(
    ["Année", "Événements", "Participations", "Jeunes"],
    cmp.annees.map((x) => [
      c(String(x.annee), "texte"),
      c(x.evenements, "nombre"),
      c(x.participants, "nombre"),
      c(x.jeunes, "nombre"),
    ]),
    { zebre: true },
  );
  an.vide();
  an.pleine(
    "Évolution laissée vide quand la période de référence ne compte aucun événement. Mêmes règles de comptage et même périmètre que la synthèse.",
    "note",
  );

  // 3. Domaines
  const dom = nouvelleFeuille(r, "Domaines", [34, 16, 18]);
  dom.lignes[3] = { cellules: [c("Un événement compte pour chacun des domaines de sa communauté : les lignes ne s'additionnent pas.", "note")], hauteur: 32 };
  dom.fusions.push("A4:C4");
  dom.tableau(
    ["Domaine", "Événements", "Participations"],
    r.parDomaine.map((d) => [c(d.domaine, "texte"), c(d.evenements, "nombre"), c(d.participants, "nombre")]),
    { zebre: true },
  );

  // 4. Types
  const ty = nouvelleFeuille(r, "Types", [26, 14, 12, 18]);
  ty.tableau(
    ["Type d'événement", "Événements", "Part", "Participations"],
    r.parType.map((t) => [c(LIBELLES_TYPE_EVENEMENT[t.type], "texte"), c(t.evenements, "nombre"), c(a.evenements ? t.evenements / a.evenements : 0, "pourcent"), c(t.participants, "nombre")]),
    { total: [c("Total", "totalTexte"), c(a.evenements, "totalNombre"), c(a.evenements ? 1 : 0, "totalPourcent"), c(a.participants, "totalNombre")], zebre: true },
  );

  // 5. Communautés
  const co = nouvelleFeuille(r, "Communautés", [36, 14, 18, 14]);
  co.tableau(
    ["Communauté", "Événements", "Participations", "Jeunes"],
    r.parCommunaute.map((x) => [c(x.nom, "texte"), c(x.evenements, "nombre"), c(x.participants, "nombre"), c(x.jeunes, "nombre")]),
    { total: [c("Total", "totalTexte"), c(a.evenements, "totalNombre"), c(a.participants, "totalNombre"), c(a.jeunes, "totalNombre")], zebre: true },
  );

  // 6. Événements, avec filtre automatique
  const li = nouvelleFeuille(r, "Événements", [12, 8, 28, 40, 14, 22, 15, 10, 24], true);
  const tLi = li.tableau(
    ["Date", "Heure", "Communauté", "Intitulé", "Type", "Lieu", "Participations", "Jeunes", "Bilan"],
    r.evenements.map((e) => [
      // Lomé est en UTC : la date du jour suffit, sans décalage.
      c(new Date(Date.UTC(e.debut.getUTCFullYear(), e.debut.getUTCMonth(), e.debut.getUTCDate())), "date"),
      c(fmtHeure.format(e.debut), "texte"),
      c(e.communaute, "texte"),
      c(e.titre, "texte"),
      c(LIBELLES_TYPE_EVENEMENT[e.type], "texte"),
      c(e.lieu, "texte"),
      c(e.participants, "nombre"),
      c(e.jeunes, "nombre"),
      c(e.valideLe ? "Validé" : "En attente de validation", "texte"),
    ]),
    { zebre: true },
  );
  if (r.tronque) li.pleine(`Liste limitée aux ${r.evenements.length} premiers événements ; les totaux des autres feuilles restent complets.`, "note");

  // 7. Méthodologie
  const me = nouvelleFeuille(r, "Méthodologie", [30, 90]);
  me.tableau(
    ["Terme", "Définition"],
    r.definitions.map((d) => [c(d.terme, "libelle"), c(d.definition, "texte")]),
  );
  // Hauteur des définitions longues, l'ajustement automatique n'étant pas garanti à l'ouverture.
  for (let i = 5; i < me.lignes.length; i++) {
    const texte = String(me.lignes[i]!.cellules[1]?.v ?? "");
    me.lignes[i]!.hauteur = Math.max(1, Math.ceil(texte.length / 95)) * 15 + 4;
  }
  me.vide();
  me.pleine(
    "Les données proviennent des bilans déclarés par les responsables de communauté et enregistrés dans le portail COMMUNAUTÉS+. Elles sont arrêtées à la date du rapport et limitées au périmètre de son auteur.",
    "note",
  );

  const filtreListe = r.evenements.length ? `A${tLi.debut}:I${tLi.fin}` : undefined;
  return classeurXlsx(
    [
      s.finir(),
      ev.finir({ figer: 5 }),
      an.finir(),
      dom.finir({ figer: 5 }),
      ty.finir({ figer: 5 }),
      co.finir({ figer: 5 }),
      li.finir({ figer: 5, filtre: filtreListe }),
      me.finir(),
    ],
    { titre: r.titre, auteur: r.auteur, cree: r.genereLe },
  );
}
