import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import type { Rapport } from "./rapports";
import { libelleTranche } from "./rapports";

// Rapport PDF au format d'un document administratif : A4, marges de 2,5 cm, Times 12 en
// noir sur fond blanc, sections numérotées, paragraphes justifiés, tableaux à filets.
// Polices standard du PDF (Times correspond à Times New Roman) : aucun fichier de police
// à charger, ce qui convient à une fonction serverless. Elles couvrent Windows-1252 ;
// un caractère hors de ce jeu est remplacé avant d'être écrit.

const A4: [number, number] = [595.28, 841.89];
const MARGE = 70.87; // 2,5 cm
const LARGEUR = A4[0] - 2 * MARGE;
const TAILLE = 12;
const INTERLIGNE = 15;
const NOIR = rgb(0, 0, 0);

// Séparateur de milliers insécable : « 1 780 » ne doit jamais se couper en fin de ligne.
const INSECABLE = " ";
const nombre = new Intl.NumberFormat("fr-FR");
const fmt = { format: (n: number) => nombre.format(n).replace(/[   ]/g, INSECABLE) };
const fmtMoisAn = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });

/** « 1er janvier 2026 », « 14 décembre 2026 ». */
function dateLongue(d: Date, fuseau: "UTC" | "Africa/Lome" = "UTC") {
  const jour = Number(new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: fuseau }).format(d));
  const reste = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: fuseau }).format(d);
  return `${jour === 1 ? "1er" : jour} ${reste}`;
}

const pourcentage = (part: number, total: number) => `${total > 0 ? fmt.format(Math.round((part / total) * 100)) : "0"}${INSECABLE}%`;

type Colonne = { titre: string; largeur: number; droite?: boolean };

export async function genererPdfRapport(r: Rapport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${r.titre}, ${dateLongue(r.bornes.du)} au ${dateLongue(r.bornes.au)}`);
  doc.setAuthor(`${r.auteur}, ${r.role}`);
  doc.setSubject(r.perimetre);
  doc.setCreator("Institut français du Togo, portail COMMUNAUTÉS+");
  doc.setProducer("Institut français du Togo");
  doc.setLanguage("fr-FR");
  doc.setCreationDate(r.genereLe);
  doc.setModificationDate(r.genereLe);

  const romain = await doc.embedFont(StandardFonts.TimesRoman);
  const gras = await doc.embedFont(StandardFonts.TimesRomanBold);
  const italique = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const permis = new Set(romain.getCharacterSet());

  const propre = (t: string) =>
    [...t.replace(/[   ]/g, " ").replace(/[‐-‒]/g, "-")]
      .map((c) => (permis.has(c.codePointAt(0)!) ? c : "?"))
      .join("");
  const largeurDe = (t: string, police: PDFFont, taille = TAILLE) => police.widthOfTextAtSize(propre(t), taille);

  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - MARGE;
  const nouvellePage = () => {
    page = doc.addPage(A4);
    y = A4[1] - MARGE;
  };
  /** Passe à la page suivante si la hauteur demandée ne tient plus. */
  const assurer = (hauteur: number) => {
    if (y - hauteur < MARGE) {
      nouvellePage();
      return true;
    }
    return false;
  };
  const ecrire = (t: string, x: number, police: PDFFont = romain, taille = TAILLE) =>
    page.drawText(propre(t), { x, y, size: taille, font: police, color: NOIR });

  /** Découpe en lignes ; un mot trop long pour la colonne est coupé, jamais tronqué. */
  const couper = (t: string, police: PDFFont, largeur: number, taille = TAILLE) => {
    const lignes: string[] = [];
    let courante = "";
    // Coupure sur les seules espaces ordinaires : les espaces insécables restent dans le mot.
    for (const mot of t.split(/[ \t\n]+/).filter(Boolean)) {
      const essai = courante ? `${courante} ${mot}` : mot;
      if (largeurDe(essai, police, taille) <= largeur) {
        courante = essai;
        continue;
      }
      if (courante) lignes.push(courante);
      courante = "";
      let reste = mot;
      while (largeurDe(reste, police, taille) > largeur) {
        let n = reste.length - 1;
        while (n > 1 && largeurDe(reste.slice(0, n), police, taille) > largeur) n--;
        lignes.push(reste.slice(0, n));
        reste = reste.slice(n);
      }
      courante = reste;
    }
    if (courante) lignes.push(courante);
    return lignes.length ? lignes : [""];
  };

  const paragraphe = (t: string, o: { police?: PDFFont; justifie?: boolean; apres?: number; centre?: boolean; taille?: number } = {}) => {
    const police = o.police ?? romain;
    const taille = o.taille ?? TAILLE;
    const lignes = couper(t, police, LARGEUR, taille);
    lignes.forEach((l, i) => {
      assurer(INTERLIGNE);
      y -= INTERLIGNE;
      const mots = l.split(" ");
      if (o.centre) {
        ecrire(l, MARGE + (LARGEUR - largeurDe(l, police, taille)) / 2, police, taille);
      } else if ((o.justifie ?? true) && i < lignes.length - 1 && mots.length > 1) {
        const pleins = mots.reduce((s, m) => s + largeurDe(m, police, taille), 0);
        const espace = (LARGEUR - pleins) / (mots.length - 1);
        let x = MARGE;
        for (const m of mots) {
          ecrire(m, x, police, taille);
          x += largeurDe(m, police, taille) + espace;
        }
      } else {
        ecrire(l, MARGE, police, taille);
      }
    });
    y -= o.apres ?? 8;
  };

  let numero = 0;
  const section = (titre: string) => {
    numero++;
    // Un titre n'est jamais laissé seul en bas de page.
    assurer(INTERLIGNE * 5);
    y -= 14;
    paragraphe(`${numero}. ${titre}`, { police: gras, justifie: false, apres: 8 });
  };

  const filet = (epaisseur: number) => page.drawLine({ start: { x: MARGE, y }, end: { x: MARGE + LARGEUR, y }, thickness: epaisseur, color: NOIR });

  /** Tableau à filets : cellules sur plusieurs lignes si nécessaire, en-tête répété à chaque page. */
  const tableau = (colonnes: Colonne[], lignes: string[][], total?: string[]) => {
    const PAD = 4;
    const hLigne = 14;
    const hauteurDe = (cellules: string[], police: PDFFont) =>
      Math.max(...cellules.map((c, i) => couper(c, police, colonnes[i]!.largeur - 2 * PAD).length)) * hLigne + 6;

    const rangee = (cellules: string[], police: PDFFont) => {
      const lignesCellules = cellules.map((c, i) => couper(c, police, colonnes[i]!.largeur - 2 * PAD));
      const haut = y;
      let x = MARGE;
      lignesCellules.forEach((ls, i) => {
        const c = colonnes[i]!;
        ls.forEach((l, k) => {
          y = haut - 3 - (k + 1) * hLigne + 3;
          ecrire(l, c.droite ? x + c.largeur - PAD - largeurDe(l, police) : x + PAD, police);
        });
        x += c.largeur;
      });
      y = haut - hauteurDe(cellules, police);
    };

    const entete = () => {
      filet(0.8);
      rangee(colonnes.map((c) => c.titre), gras);
      filet(0.5);
    };

    assurer(hauteurDe(colonnes.map((c) => c.titre), gras) + hauteurDe(lignes[0] ?? colonnes.map(() => ""), romain) + 4);
    entete();
    lignes.forEach((l, i) => {
      if (assurer(hauteurDe(l, romain) + 2)) entete();
      rangee(l, romain);
      if (i < lignes.length - 1) page.drawLine({ start: { x: MARGE, y }, end: { x: MARGE + LARGEUR, y }, thickness: 0.25, color: rgb(0.6, 0.6, 0.6) });
    });
    if (total) {
      if (assurer(hauteurDe(total, gras) + 2)) entete();
      filet(0.5);
      rangee(total, gras);
    }
    filet(0.8);
    y -= 10;
  };

  const debut = dateLongue(r.bornes.du);
  const fin = dateLongue(r.bornes.au);
  const a = r.actuel;
  const p = r.precedent;
  const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${fmt.format(n)} ${n > 1 ? motPluriel : mot}`;

  // En-tête du document.
  y -= TAILLE;
  ecrire("Institut français du Togo", MARGE, gras);
  const lieuDate = `Lomé, le ${dateLongue(r.genereLe, "Africa/Lome")}`;
  ecrire(lieuDate, MARGE + LARGEUR - largeurDe(lieuDate, romain));
  y -= INTERLIGNE;
  ecrire("Portail des communautés technologiques", MARGE, italique);
  y -= 64;

  paragraphe(r.titre.replace(/^./, (c) => c.toUpperCase()), { police: gras, centre: true, taille: 16, apres: 4 });
  y -= 4;
  paragraphe(r.perimetre, { police: italique, centre: true, apres: 0 });
  paragraphe(`Période du ${debut} au ${fin}`, { centre: true, apres: 14 });
  filet(0.8);
  y -= 10;

  // Introduction et critères.
  paragraphe(
    `Le présent rapport rend compte de l'activité des communautés technologiques partenaires de l'Institut français du Togo pour la période du ${debut} au ${fin}. ` +
      `Il a été établi le ${dateLongue(r.genereLe, "Africa/Lome")} à ${fmtHeure.format(r.genereLe)} (heure de Lomé) par ${r.auteur}, ${r.toutesCommunautes || r.role.startsWith("Institut") ? "pour l'Institut français du Togo" : "responsable de communauté"}, ` +
      `à partir des bilans d'événements enregistrés dans le portail COMMUNAUTÉS+.`,
  );
  const valeurFiltre = (libelle: string) => r.filtres.find((x) => x.libelle === libelle)?.valeur ?? "";
  const criteres: string[][] = [
    ["Périmètre", r.perimetre],
    ["Domaine", valeurFiltre("Domaine")],
    ["Type d'événement", valeurFiltre("Type d'événement")],
    [
      "Événements pris en compte",
      r.inclureAttente
        ? "Événements réalisés, que leur bilan ait été validé par l'Institut ou soit en attente de validation"
        : "Événements réalisés dont le bilan a été validé par l'Institut",
    ],
  ];
  paragraphe("Le rapport repose sur les critères suivants :", { justifie: false, apres: 2 });
  for (const [libelle, valeur] of criteres) {
    // Première ligne après le libellé en gras, lignes suivantes alignées sur le libellé.
    const tete = `${libelle} : `;
    const decalage = largeurDe(tete, gras);
    const mots = valeur!.split(" ");
    let premiere = "";
    while (mots.length && largeurDe(premiere ? `${premiere} ${mots[0]}` : mots[0]!, romain) <= LARGEUR - 20 - decalage) {
      premiere = premiere ? `${premiere} ${mots.shift()}` : mots.shift()!;
    }
    const suite = mots.length ? couper(mots.join(" "), romain, LARGEUR - 20) : [];
    assurer(INTERLIGNE * (1 + suite.length));
    y -= INTERLIGNE;
    ecrire("•", MARGE + 6);
    ecrire(tete, MARGE + 20, gras);
    ecrire(premiere, MARGE + 20 + decalage);
    for (const l of suite) {
      y -= INTERLIGNE;
      ecrire(l, MARGE + 20);
    }
  }
  y -= 8;

  // 1. Synthèse.
  section("Synthèse");
  paragraphe(
    a.evenements === 0
      ? "Aucun événement répondant à ces critères n'a été enregistré sur la période."
      : `Sur la période, ${pluriel(a.evenements, "événement")} ${a.evenements > 1 ? "ont été réalisés" : "a été réalisé"}, pour un total de ${pluriel(a.participants, "participation")}, ` +
          `dont ${pluriel(a.jeunes, "jeune bénéficiaire", "jeunes bénéficiaires")} (${pourcentage(a.jeunes, a.participants)}). ` +
          `Le périmètre compte ${pluriel(r.communautes.actives, "communauté active", "communautés actives")}, dont ${fmt.format(a.communautesActives)} ${a.communautesActives > 1 ? "ont" : "a"} organisé au moins un événement.`,
  );
  const enTetePeriode = (du: Date, au: Date) => `Du ${fmtJourCourt.format(du)} au ${fmtJourCourt.format(au)}`;
  tableau(
    [
      { titre: "Indicateur", largeur: LARGEUR - 220 },
      { titre: enTetePeriode(r.bornes.du, r.bornes.au), largeur: 110, droite: true },
      { titre: enTetePeriode(r.bornes.precedentDu, r.bornes.precedentAu), largeur: 110, droite: true },
    ],
    [
      ["Événements réalisés", fmt.format(a.evenements), fmt.format(p.evenements)],
      ["Participations cumulées", fmt.format(a.participants), fmt.format(p.participants)],
      ["Dont jeunes bénéficiaires", fmt.format(a.jeunes), fmt.format(p.jeunes)],
      ["Communautés ayant organisé au moins un événement", fmt.format(a.communautesActives), fmt.format(p.communautesActives)],
    ],
  );
  paragraphe("La dernière colonne porte sur la période de même durée qui précède immédiatement la période étudiée.", { police: italique });
  if (a.enAttente > 0 && !r.inclureAttente) {
    paragraphe(
      a.enAttente > 1
        ? `Par ailleurs, ${fmt.format(a.enAttente)} événements réalisés sur la période attendent la validation de leur bilan par l'Institut ; ils ne sont pas comptés dans ce rapport.`
        : "Par ailleurs, un événement réalisé sur la période attend la validation de son bilan par l'Institut ; il n'est pas compté dans ce rapport.",
    );
  }
  if (a.sansJeunes > 0) {
    paragraphe(
      `L'effectif des jeunes bénéficiaires n'a pas été renseigné pour ${pluriel(a.sansJeunes, "événement")} : le nombre de jeunes indiqué constitue donc un minimum.`,
    );
  }

  // 2. Évolution.
  section(r.granularite === "mois" ? "Évolution mensuelle" : "Évolution hebdomadaire");
  tableau(
    [
      { titre: r.granularite === "mois" ? "Mois" : "Semaine", largeur: LARGEUR - 220 },
      { titre: "Événements", largeur: 110, droite: true },
      { titre: "Participations", largeur: 110, droite: true },
    ],
    r.serie.map((s) => [
      r.granularite === "mois" ? fmtMoisAn.format(new Date(`${s.debut}T00:00:00Z`)).replace(/^./, (c) => c.toUpperCase()) : libelleTranche(s.debut, "semaine").replace(/^./, (c) => c.toUpperCase()),
      fmt.format(s.evenements),
      fmt.format(s.participants),
    ]),
    ["Total", fmt.format(a.evenements), fmt.format(a.participants)],
  );

  // 3. Domaines.
  section("Répartition par domaine");
  if (r.parDomaine.length === 0) paragraphe("Aucun événement n'est à répartir sur la période.");
  else {
    paragraphe(
      "Une communauté pouvant relever de plusieurs domaines, un même événement est compté pour chacun d'eux. Les lignes de ce tableau ne s'additionnent donc pas.",
    );
    tableau(
      [
        { titre: "Domaine", largeur: LARGEUR - 220 },
        { titre: "Événements", largeur: 110, droite: true },
        { titre: "Participations", largeur: 110, droite: true },
      ],
      r.parDomaine.map((d) => [d.domaine, fmt.format(d.evenements), fmt.format(d.participants)]),
    );
  }

  // 4. Types.
  section("Répartition par type d'événement");
  if (r.parType.length === 0) paragraphe("Aucun événement n'est à répartir sur la période.");
  else
    tableau(
      [
        { titre: "Type d'événement", largeur: LARGEUR - 270 },
        { titre: "Événements", largeur: 90, droite: true },
        { titre: "Part", largeur: 70, droite: true },
        { titre: "Participations", largeur: 110, droite: true },
      ],
      r.parType.map((t) => [LIBELLES_TYPE_EVENEMENT[t.type], fmt.format(t.evenements), pourcentage(t.evenements, a.evenements), fmt.format(t.participants)]),
      ["Total", fmt.format(a.evenements), a.evenements > 0 ? "100 %" : "0 %", fmt.format(a.participants)],
    );

  // 5. Communautés.
  section("Activité par communauté");
  if (r.parCommunaute.length === 0) paragraphe("Aucune communauté n'a organisé d'événement sur la période.");
  else
    tableau(
      [
        { titre: "Communauté", largeur: LARGEUR - 270 },
        { titre: "Événements", largeur: 80, droite: true },
        { titre: "Participations", largeur: 100, droite: true },
        { titre: "Jeunes", largeur: 90, droite: true },
      ],
      r.parCommunaute.map((c) => [c.nom, fmt.format(c.evenements), fmt.format(c.participants), fmt.format(c.jeunes)]),
      ["Total", fmt.format(a.evenements), fmt.format(a.participants), fmt.format(a.jeunes)],
    );

  // 6. Liste.
  section("Liste des événements");
  if (r.evenements.length === 0) paragraphe("Aucun événement n'a été retenu sur la période.");
  else {
    const notes = ["Les événements sont classés par date."];
    if (r.evenements.some((e) => e.jeunes === null)) notes.push("Une case vide dans la colonne « Jeunes » signifie que l'effectif n'a pas été renseigné.");
    if (r.inclureAttente && r.evenements.some((e) => !e.valideLe)) notes.push("Un astérisque signale un événement dont le bilan est en attente de validation.");
    if (r.tronque) notes.push(`La liste est limitée aux ${fmt.format(r.evenements.length)} premiers événements ; les totaux des sections précédentes restent complets.`);
    paragraphe(notes.join(" "));
    tableau(
      [
        { titre: "Date", largeur: 64 },
        { titre: "Communauté", largeur: 118 },
        { titre: "Intitulé", largeur: LARGEUR - 64 - 118 - 80 - 46 },
        { titre: "Participations", largeur: 80, droite: true },
        { titre: "Jeunes", largeur: 46, droite: true },
      ],
      r.evenements.map((e) => [
        fmtJourCourt.format(e.debut),
        e.communaute,
        `${e.titre}${r.inclureAttente && !e.valideLe ? " *" : ""}`,
        e.participants === null ? "" : fmt.format(e.participants),
        e.jeunes === null ? "" : fmt.format(e.jeunes),
      ]),
    );
  }

  // 7. Méthode.
  section("Méthodologie et définitions");
  for (const d of r.definitions) {
    assurer(INTERLIGNE * 3);
    paragraphe(d.terme, { police: gras, justifie: false, apres: 0 });
    paragraphe(d.definition, { apres: 6 });
  }
  paragraphe(
    "Les données proviennent des bilans déclarés par les responsables de communauté et enregistrés dans le portail COMMUNAUTÉS+. " +
      "Elles sont arrêtées à la date d'établissement du présent rapport et limitées au périmètre auquel son auteur a accès.",
  );

  return doc.save();
}
