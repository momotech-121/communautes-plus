import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { LIBELLES_TYPE_EVENEMENT } from "@/lib/constantes";
import type { Rapport } from "./rapports";
import { libelleGeneration, libelleTranche } from "./rapports";

// Mise en page du rapport PDF, générée côté serveur avec les polices standard (aucun fichier
// de police à charger, donc aucun accès disque : compatible avec une fonction serverless).
// Les polices standard couvrent le jeu Windows-1252, suffisant pour le français ; tout
// caractère hors de ce jeu est remplacé avant d'être écrit.

const A4: [number, number] = [595.28, 841.89];
const MARGE = 48;
const LARGEUR = A4[0] - 2 * MARGE;
const BAS = 56; // réserve pour le pied de page

const BLEU = rgb(0, 0, 0x91 / 255);
const ROUGE = rgb(0xe1 / 255, 0, 0x0f / 255);
const ENCRE = rgb(0x16 / 255, 0x16 / 255, 0x16 / 255);
const GRIS = rgb(0x66 / 255, 0x66 / 255, 0x66 / 255);
const TRAIT = rgb(0xdd / 255, 0xdd / 255, 0xdd / 255);
const VOILE = rgb(0xec / 255, 0xec / 255, 0xfe / 255);
const OCRE = rgb(0xb3 / 255, 0x40 / 255, 0);

const fmt = new Intl.NumberFormat("fr-FR");
const fmtJour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Africa/Lome" });

type Colonne = { titre: string; largeur: number; droite?: boolean };
type Cellule = string | { barre: number };

export async function genererPdfRapport(r: Rapport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${r.titre} | ${r.perimetre}`);
  doc.setAuthor(r.auteur);
  doc.setSubject(r.filtres[0]?.valeur ?? "");
  doc.setCreator("COMMUNAUTÉS+");
  doc.setProducer("COMMUNAUTÉS+ (pdf-lib)");
  doc.setLanguage("fr-FR");
  doc.setCreationDate(r.genereLe);

  const normale = await doc.embedFont(StandardFonts.Helvetica);
  const grasse = await doc.embedFont(StandardFonts.HelveticaBold);
  const permis = new Set(normale.getCharacterSet());

  /** Ramène le texte au jeu de caractères de la police : espaces fines en espaces, le reste en « ? ». */
  const propre = (t: string) =>
    [...t.replace(/[   ]/g, " ").replace(/[‐-‒]/g, "-").replace(/…/g, "...")]
      .map((c) => (permis.has(c.codePointAt(0)!) || c === "\n" ? c : "?"))
      .join("");

  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - MARGE;

  const nouvellePage = () => {
    page = doc.addPage(A4);
    y = A4[1] - MARGE;
  };
  const assurer = (hauteur: number) => {
    if (y - hauteur < BAS) {
      nouvellePage();
      return true;
    }
    return false;
  };

  const texte = (t: string, x: number, yy: number, taille: number, police: PDFFont = normale, couleur = ENCRE) =>
    page.drawText(propre(t), { x, y: yy, size: taille, font: police, color: couleur });

  const largeurDe = (t: string, taille: number, police: PDFFont) => police.widthOfTextAtSize(propre(t), taille);

  const tronquer = (t: string, taille: number, police: PDFFont, largeur: number) => {
    if (largeurDe(t, taille, police) <= largeur) return t;
    let s = t;
    while (s.length > 1 && largeurDe(`${s}...`, taille, police) > largeur) s = s.slice(0, -1);
    return `${s.trimEnd()}...`;
  };

  const couper = (t: string, taille: number, police: PDFFont, largeur: number) => {
    const lignes: string[] = [];
    for (const paragraphe of t.split("\n")) {
      let courante = "";
      for (const mot of paragraphe.split(/\s+/).filter(Boolean)) {
        const essai = courante ? `${courante} ${mot}` : mot;
        if (largeurDe(essai, taille, police) <= largeur) courante = essai;
        else {
          if (courante) lignes.push(courante);
          courante = tronquer(mot, taille, police, largeur);
        }
      }
      lignes.push(courante);
    }
    return lignes;
  };

  const paragraphe = (t: string, taille = 9, police: PDFFont = normale, couleur = ENCRE, x = MARGE, largeur = LARGEUR) => {
    const interligne = taille * 1.4;
    for (const l of couper(t, taille, police, largeur)) {
      assurer(interligne);
      y -= interligne;
      texte(l, x, y + taille * 0.3, taille, police, couleur);
    }
  };

  const titreSection = (t: string, sousTitre?: string) => {
    assurer(sousTitre ? 70 : 56);
    y -= 26;
    page.drawRectangle({ x: MARGE, y: y - 2, width: 3, height: 14, color: ROUGE });
    texte(t, MARGE + 10, y, 13, grasse);
    if (sousTitre) {
      y -= 14;
      texte(sousTitre, MARGE + 10, y, 8.5, normale, GRIS);
    }
    y -= 8;
  };

  const tableau = (colonnes: Colonne[], lignes: Cellule[][], vide = "Aucune donnée sur la période.", taille = 8.5) => {
    const hLigne = 17;
    const entete = () => {
      y -= hLigne;
      let x = MARGE;
      for (const c of colonnes) {
        const t = tronquer(c.titre, 7.5, grasse, c.largeur - 6);
        texte(t, c.droite ? x + c.largeur - 4 - largeurDe(t, 7.5, grasse) : x + 4, y + 5, 7.5, grasse, GRIS);
        x += c.largeur;
      }
      page.drawLine({ start: { x: MARGE, y }, end: { x: MARGE + LARGEUR, y }, thickness: 0.8, color: ENCRE });
    };
    assurer(hLigne * 2);
    entete();
    if (lignes.length === 0) {
      y -= hLigne;
      texte(vide, MARGE + 4, y + 5, 8.5, normale, GRIS);
      return;
    }
    for (const l of lignes) {
      if (assurer(hLigne)) entete();
      y -= hLigne;
      let x = MARGE;
      l.forEach((cellule, i) => {
        const c = colonnes[i]!;
        if (typeof cellule === "string") {
          const t = tronquer(cellule, taille, normale, c.largeur - 8);
          texte(t, c.droite ? x + c.largeur - 4 - largeurDe(t, taille, normale) : x + 4, y + 5, taille);
        } else if (cellule.barre > 0) {
          // Barre proportionnelle, pleine à 100 % de la valeur maximale du tableau.
          page.drawRectangle({ x: x + 4, y: y + 4, width: Math.max(1.5, (c.largeur - 8) * cellule.barre), height: 7, color: BLEU });
        }
        x += c.largeur;
      });
      page.drawLine({ start: { x: MARGE, y }, end: { x: MARGE + LARGEUR, y }, thickness: 0.4, color: TRAIT });
    }
  };

  // En-tête : bandeau tricolore, marque, titre et périmètre.
  page.drawRectangle({ x: 0, y: A4[1] - 6, width: A4[0] / 3, height: 6, color: BLEU });
  page.drawRectangle({ x: (A4[0] * 2) / 3, y: A4[1] - 6, width: A4[0] / 3, height: 6, color: ROUGE });
  y -= 6;
  page.drawRectangle({ x: MARGE, y: y - 16, width: 22, height: 22, color: ROUGE });
  texte("C+", MARGE + 3.5, y - 9, 11, grasse, rgb(1, 1, 1));
  texte("COMMUNAUTÉS+", MARGE + 30, y - 3, 10, grasse, BLEU);
  texte("Institut français du Togo", MARGE + 30, y - 14, 8, normale, GRIS);
  const mention = "Document interne";
  texte(mention, MARGE + LARGEUR - largeurDe(mention, 8, grasse), y - 3, 8, grasse, ROUGE);
  y -= 52;
  for (const l of couper(r.titre.toUpperCase(), 22, grasse, LARGEUR)) {
    texte(l, MARGE, y, 22, grasse);
    y -= 26;
  }
  paragraphe(r.perimetre, 12, normale, BLEU);
  y -= 8;

  // Cartouche : génération et filtres, comme l'exige le cahier des charges.
  const meta = [{ libelle: "Généré le", valeur: libelleGeneration(r) }, ...r.filtres];
  const hMeta = meta.reduce((h, m) => h + couper(m.valeur, 8.5, normale, LARGEUR - 130).length * 12, 0) + 16;
  page.drawRectangle({ x: MARGE, y: y - hMeta, width: LARGEUR, height: hMeta, color: VOILE });
  y -= 8;
  for (const m of meta) {
    const lignes = couper(m.valeur, 8.5, normale, LARGEUR - 130);
    texte(m.libelle, MARGE + 10, y - 9, 8.5, grasse, BLEU);
    lignes.forEach((l, i) => texte(l, MARGE + 120, y - 9 - i * 12, 8.5));
    y -= lignes.length * 12;
  }
  y -= 18;

  // Indicateurs clés : quatre cartouches.
  const cartes = [
    { libelle: "Événements comptés", valeur: r.actuel.evenements, avant: r.precedent.evenements },
    { libelle: "Participations cumulées", valeur: r.actuel.participants, avant: r.precedent.participants },
    { libelle: "Jeunes bénéficiaires", valeur: r.actuel.jeunes, avant: r.precedent.jeunes },
    { libelle: "Communautés actives", valeur: r.communautes.actives, avant: null as number | null, detail: `${fmt.format(r.actuel.communautesActives)} avec un événement` },
  ];
  const lCarte = (LARGEUR - 3 * 8) / 4;
  assurer(70);
  cartes.forEach((c, i) => {
    const x = MARGE + i * (lCarte + 8);
    page.drawRectangle({ x, y: y - 62, width: lCarte, height: 62, borderColor: TRAIT, borderWidth: 0.8 });
    page.drawRectangle({ x, y: y - 62, width: 2.5, height: 62, color: BLEU });
    texte(tronquer(c.libelle.toUpperCase(), 6.8, grasse, lCarte - 14), x + 9, y - 14, 6.8, grasse, GRIS);
    texte(fmt.format(c.valeur), x + 9, y - 38, 20, grasse, BLEU);
    const detail = c.detail ?? (c.avant === null ? "" : c.avant === 0 ? "Période préc. : aucune donnée" : `Période préc. : ${fmt.format(c.avant)}`);
    texte(tronquer(detail, 6.8, normale, lCarte - 14), x + 9, y - 53, 6.8, normale, GRIS);
  });
  y -= 70;
  if (r.actuel.enAttente > 0 && !r.filtres.some((f) => f.libelle === "Bilans retenus" && f.valeur.startsWith("Validés et"))) {
    paragraphe(
      `${fmt.format(r.actuel.enAttente)} bilan${r.actuel.enAttente > 1 ? "s" : ""} réalisé${r.actuel.enAttente > 1 ? "s" : ""} sur la période ${r.actuel.enAttente > 1 ? "attendent" : "attend"} encore la validation de l'Institut et n'${r.actuel.enAttente > 1 ? "entrent" : "entre"} pas dans ces chiffres.`,
      8.5,
      normale,
      OCRE,
    );
  }
  if (r.actuel.sansJeunes > 0) {
    paragraphe(`${fmt.format(r.actuel.sansJeunes)} événement(s) compté(s) sans effectif « jeunes » renseigné : ce total est un minimum.`, 8.5, normale, GRIS);
  }

  // Évolution temporelle.
  const maxSerie = Math.max(1, ...r.serie.map((s) => s.participants));
  titreSection(`Évolution par ${r.granularite}`, "Barre : participations de la tranche, rapportées au maximum de la période.");
  tableau(
    [
      { titre: r.granularite === "mois" ? "Mois" : "Semaine", largeur: 150 },
      { titre: "Événements", largeur: 70, droite: true },
      { titre: "Participations", largeur: 80, droite: true },
      { titre: "", largeur: LARGEUR - 300 },
    ],
    r.serie.map((s) => [libelleTranche(s.debut, r.granularite), fmt.format(s.evenements), fmt.format(s.participants), { barre: s.participants / maxSerie }]),
  );

  const repartition = (titre: string, sousTitre: string, lignes: { nom: string; evenements: number; participants: number }[]) => {
    const max = Math.max(1, ...lignes.map((l) => l.evenements));
    titreSection(titre, sousTitre);
    tableau(
      [
        { titre: "Libellé", largeur: 170 },
        { titre: "Événements", largeur: 70, droite: true },
        { titre: "Participations", largeur: 80, droite: true },
        { titre: "", largeur: LARGEUR - 320 },
      ],
      lignes.map((l) => [l.nom, fmt.format(l.evenements), fmt.format(l.participants), { barre: l.evenements / max }]),
    );
  };
  repartition(
    "Répartition par domaine",
    "Un événement compte pour chacun des domaines de sa communauté.",
    r.parDomaine.map((d) => ({ nom: d.domaine, evenements: d.evenements, participants: d.participants })),
  );
  repartition(
    "Types d'événements",
    "Nombre d'événements comptés par type.",
    r.parType.map((t) => ({ nom: LIBELLES_TYPE_EVENEMENT[t.type], evenements: t.evenements, participants: t.participants })),
  );

  titreSection("Par communauté");
  tableau(
    [
      { titre: "Communauté", largeur: LARGEUR - 230 },
      { titre: "Événements", largeur: 70, droite: true },
      { titre: "Participations", largeur: 80, droite: true },
      { titre: "Jeunes", largeur: 80, droite: true },
    ],
    r.parCommunaute.map((c) => [c.nom, fmt.format(c.evenements), fmt.format(c.participants), fmt.format(c.jeunes)]),
  );

  titreSection("Événements comptés", r.tronque ? `Liste limitée aux ${fmt.format(r.evenements.length)} premiers événements ; les totaux restent complets.` : undefined);
  tableau(
    [
      { titre: "Date", largeur: 50 },
      { titre: "Communauté", largeur: 120 },
      { titre: "Événement", largeur: LARGEUR - 50 - 120 - 56 - 44 - 36 - 48 },
      { titre: "Type", largeur: 56 },
      { titre: "Particip.", largeur: 44, droite: true },
      { titre: "Jeunes", largeur: 36, droite: true },
      { titre: "Bilan", largeur: 48 },
    ],
    r.evenements.map((e) => [
      fmtJour.format(e.debut),
      e.communaute,
      e.titre,
      LIBELLES_TYPE_EVENEMENT[e.type],
      e.participants === null ? "" : fmt.format(e.participants),
      e.jeunes === null ? "n. r." : fmt.format(e.jeunes),
      e.valideLe ? "Validé" : "En attente",
    ]),
    "Aucun événement compté sur la période.",
    7.6,
  );

  titreSection("Définitions et limites");
  for (const d of r.definitions) {
    assurer(30);
    y -= 6;
    paragraphe(d.terme, 9, grasse);
    paragraphe(d.definition, 8.5, normale, GRIS);
  }
  y -= 6;
  paragraphe(
    "Les chiffres sont calculés au moment de la génération à partir des bilans enregistrés dans COMMUNAUTÉS+, dans la limite des droits de la personne qui génère le rapport. Ils reposent sur les déclarations des responsables de communauté. « n. r. » : non renseigné.",
    8.5,
    normale,
    GRIS,
  );

  // Pied de page, une fois le nombre de pages connu.
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: MARGE, y: 36 }, end: { x: A4[0] - MARGE, y: 36 }, thickness: 0.5, color: TRAIT });
    p.drawText(propre("COMMUNAUTÉS+ · Institut français du Togo · document interne, ne pas diffuser"), { x: MARGE, y: 24, size: 7, font: normale, color: GRIS });
    const n = `Page ${i + 1} / ${pages.length}`;
    p.drawText(n, { x: A4[0] - MARGE - normale.widthOfTextAtSize(n, 7), y: 24, size: 7, font: normale, color: GRIS });
  });

  return doc.save();
}
