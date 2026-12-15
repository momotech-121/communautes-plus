import ExcelJS from "exceljs";
import { formaterTelephone } from "@/lib/validation/presences";
import { LOGO_CPLUS_PNG, LOGO_IFT_PNG, LOGO_IFT_RATIO } from "./export-logos";
import type { LignePresence } from "./presences";

// Classeur Excel des présences, aux couleurs du portail : logos C+ et Institut en tête,
// indicateurs, puis la liste en tableau bordé, filtrable, prête à imprimer.
// Toutes les valeurs sont écrites comme du texte ou des nombres typés : un nom qui
// commencerait par « = » reste un texte, jamais une formule.

const C = {
  bleu: "FF3558A2",
  bleuFonce: "FF26407A",
  bleuVoile: "FFE6ECF7",
  encre: "FF14213D",
  gris: "FF5A6479",
  trait: "FFDCE3F1",
  vert: "FF0F6B56",
  vertVoile: "FFE3F2EC",
  blanc: "FFFFFFFF",
} as const;

const POLICE = "Calibri";
const fond = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const bordure = (argb: string): Partial<ExcelJS.Borders> => {
  const b = { style: "thin" as const, color: { argb } };
  return { top: b, left: b, bottom: b, right: b };
};

const fmtJour = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Africa/Lome" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" });

const COLONNES = [
  { titre: "Communauté", largeur: 22 },
  { titre: "Événement", largeur: 32 },
  { titre: "Date de l'événement", largeur: 14 },
  { titre: "Nom", largeur: 26 },
  { titre: "Tranche d'âge", largeur: 16 },
  { titre: "Adresse e-mail", largeur: 32 },
  { titre: "Téléphone", largeur: 19 },
  { titre: "Présence déclarée le", largeur: 19 },
] as const;
const DERNIERE = COLONNES.length; // colonne H
const LIGNE_ENTETE = 10; // la ligne 9 sépare les indicateurs du tableau

export type ContexteExport = { titre: string; sousTitre: string; maintenant?: Date };

export async function classeurPresences(lignes: LignePresence[], ctx: ContexteExport): Promise<Buffer> {
  const maintenant = ctx.maintenant ?? new Date();
  const wb = new ExcelJS.Workbook();
  wb.creator = "COMMUNAUTÉS+";
  wb.company = "Institut français du Togo";
  wb.title = ctx.titre;
  wb.created = maintenant;

  const ws = wb.addWorksheet("Présences", {
    views: [{ state: "frozen", ySplit: LIGNE_ENTETE, showGridLines: false, zoomScale: 100 }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 },
      printTitlesRow: `${LIGNE_ENTETE}:${LIGNE_ENTETE}`,
    },
    headerFooter: {
      oddFooter: "&L&8COMMUNAUTÉS+ · Institut français du Togo&C&8Données personnelles, usage interne&R&8Page &P / &N",
    },
  });
  ws.columns = COLONNES.map((c) => ({ width: c.largeur }));

  // En-tête : logo C+ à gauche, titre au centre, logo de l'Institut à droite.
  ws.getRow(1).height = 54;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 16;
  const logoC = wb.addImage({ base64: LOGO_CPLUS_PNG, extension: "png" });
  ws.addImage(logoC, { tl: { col: 0.12, row: 0.15 }, ext: { width: 58, height: 58 }, editAs: "oneCell" });
  const logoI = wb.addImage({ base64: LOGO_IFT_PNG, extension: "png" });
  const hautI = 62;
  ws.addImage(logoI, { tl: { col: DERNIERE - 0.86, row: 0.08 }, ext: { width: Math.round(hautI * LOGO_IFT_RATIO), height: hautI }, editAs: "oneCell" });

  ws.mergeCells(1, 2, 1, DERNIERE - 1);
  const titre = ws.getCell(1, 2);
  titre.value = ctx.titre;
  titre.font = { name: POLICE, size: 20, bold: true, color: { argb: C.encre } };
  titre.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  ws.mergeCells(2, 2, 2, DERNIERE - 1);
  const sous = ws.getCell(2, 2);
  sous.value = ctx.sousTitre;
  sous.font = { name: POLICE, size: 11, color: { argb: C.bleu }, bold: true };
  sous.alignment = { vertical: "middle", indent: 1 };

  ws.mergeCells(3, 2, 3, DERNIERE - 1);
  const date = ws.getCell(3, 2);
  date.value = `Exporté le ${fmtHeure.format(maintenant).replace(" ", " à ")}`;
  date.font = { name: POLICE, size: 9, italic: true, color: { argb: C.gris } };
  date.alignment = { vertical: "middle", indent: 1 };

  // Filet bleu sous l'en-tête.
  ws.getRow(4).height = 6;
  for (let c = 1; c <= DERNIERE; c++) ws.getCell(4, c).border = { bottom: { style: "medium", color: { argb: C.bleu } } };

  // Indicateurs : quatre cartes de deux colonnes chacune.
  const total = lignes.length;
  const part = (n: number) => (total === 0 ? "—" : `${Math.round((n / total) * 100)} % des présences`);
  const evenements = new Set(lignes.map((l) => `${l.evenement}|${l.jour.toISOString()}`)).size;
  const indicateurs = [
    { libelle: "Présences", valeur: total, detail: `sur ${evenements} événement(s)` },
    { libelle: "Moins de 25 ans", valeur: lignes.filter((l) => l.jeune).length },
    { libelle: "Avec adresse e-mail", valeur: lignes.filter((l) => l.email).length },
    { libelle: "Avec téléphone", valeur: lignes.filter((l) => l.telephone).length },
  ];
  ws.getRow(5).height = 8;
  ws.getRow(6).height = 18;
  ws.getRow(7).height = 30;
  ws.getRow(8).height = 22;
  indicateurs.forEach((k, i) => {
    const de = i * 2 + 1;
    const a = de + 1;
    for (const [ligne, valeur, police] of [
      [6, k.libelle, { name: POLICE, size: 9, bold: true, color: { argb: C.vert } }],
      [7, k.valeur, { name: POLICE, size: 20, bold: true, color: { argb: C.encre } }],
      [8, k.detail ?? part(k.valeur), { name: POLICE, size: 9, color: { argb: C.gris } }],
    ] as const) {
      ws.mergeCells(ligne, de, ligne, a);
      const cell = ws.getCell(ligne, de);
      cell.value = valeur;
      cell.font = police;
      cell.fill = fond(C.vertVoile);
      cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      if (ligne === 7) cell.numFmt = "# ##0";
    }
    // Liseré vert à gauche de chaque carte.
    for (const l of [6, 7, 8]) ws.getCell(l, de).border = { left: { style: "thick", color: { argb: C.vert } } };
  });

  // Tableau.
  const entete = ws.getRow(LIGNE_ENTETE);
  entete.height = 24;
  COLONNES.forEach((c, i) => {
    const cell = entete.getCell(i + 1);
    cell.value = c.titre;
    cell.font = { name: POLICE, size: 10, bold: true, color: { argb: C.blanc } };
    cell.fill = fond(C.bleu);
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
    cell.border = bordure(C.bleuFonce);
  });
  ws.getRow(LIGNE_ENTETE - 1).height = 12;

  lignes.forEach((p, i) => {
    const r = ws.getRow(LIGNE_ENTETE + 1 + i);
    r.height = 20;
    r.values = [
      p.communaute,
      p.evenement,
      fmtJour.format(p.jour),
      p.nom,
      p.jeune ? "Moins de 25 ans" : "25 ans ou plus",
      p.email ? { text: p.email, hyperlink: `mailto:${p.email}` } : "",
      p.telephone ? formaterTelephone(p.telephone) : "",
      fmtHeure.format(p.date),
    ];
    for (let c = 1; c <= DERNIERE; c++) {
      const cell = r.getCell(c);
      cell.font = { name: POLICE, size: 10, color: { argb: c === 6 && p.email ? C.bleu : C.encre }, underline: c === 6 && !!p.email, bold: c === 4 };
      cell.fill = fond(i % 2 === 0 ? C.blanc : C.bleuVoile);
      cell.border = bordure(C.trait);
      cell.alignment = { vertical: "middle", indent: 1 };
    }
  });

  const fin = LIGNE_ENTETE + Math.max(lignes.length, 1);
  if (lignes.length === 0) {
    ws.mergeCells(LIGNE_ENTETE + 1, 1, LIGNE_ENTETE + 1, DERNIERE);
    const vide = ws.getCell(LIGNE_ENTETE + 1, 1);
    vide.value = "Aucune présence enregistrée.";
    vide.font = { name: POLICE, size: 10, italic: true, color: { argb: C.gris } };
    vide.alignment = { horizontal: "center", vertical: "middle" };
    vide.border = bordure(C.trait);
  } else {
    ws.autoFilter = { from: { row: LIGNE_ENTETE, column: 1 }, to: { row: fin, column: DERNIERE } };
  }

  // Note de confidentialité sous le tableau.
  const note = fin + 2;
  ws.mergeCells(note, 1, note, DERNIERE);
  const n = ws.getCell(note, 1);
  n.value =
    "Données personnelles données avec l'accord des participants, pour le bilan et pour les prévenir des prochains événements. " +
    "À ne pas diffuser hors de la communauté et de l'Institut ; les coordonnées sont effacées du portail un an après l'événement.";
  n.font = { name: POLICE, size: 9, italic: true, color: { argb: C.gris } };
  n.alignment = { wrapText: true, vertical: "top" };
  ws.getRow(note).height = 30;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
