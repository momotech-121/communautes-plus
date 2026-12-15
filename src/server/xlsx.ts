// Écriture d'un classeur Excel (.xlsx) sans dépendance. Un .xlsx est une archive zip de
// fichiers XML (format Office Open XML) : on écrit les XML nécessaires, avec une feuille de
// styles fixe, puis on les range dans un zip non compressé, que tous les tableurs acceptent.
//
// Les textes sont écrits en chaînes en ligne (inlineStr) : une cellule qui commence par « = »
// reste du texte et n'est jamais évaluée comme une formule.

export type TypeCellule = "titre" | "sousTitre" | "section" | "note" | "entete" | "texte" | "libelle" | "nombre" | "pourcent" | "date" | "totalTexte" | "totalNombre" | "totalPourcent";
export type Cellule = { v: string | number | Date | null; t: TypeCellule; zebre?: boolean } | null;
export type Ligne = { cellules: Cellule[]; hauteur?: number };
export type Feuille = {
  nom: string;
  largeurs: number[];
  lignes: Ligne[];
  fusions?: string[];
  /** Nombre de lignes figées en haut (en-tête du tableau toujours visible). */
  figer?: number;
  /** Plage du filtre automatique, par exemple « A4:I40 ». */
  filtre?: string;
  paysage?: boolean;
};

// Indices des styles (cellXfs) définis dans STYLES plus bas.
const STYLE: Record<TypeCellule, number> = {
  titre: 1,
  sousTitre: 2,
  entete: 3,
  texte: 4,
  nombre: 5,
  pourcent: 6,
  date: 7,
  totalTexte: 8,
  totalNombre: 9,
  totalPourcent: 10,
  section: 11,
  libelle: 12,
  note: 2,
};
const ZEBRE: Partial<Record<TypeCellule, number>> = { texte: 13, nombre: 14, date: 15, pourcent: 16 };

const BLEU = "FF3558A2";
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="6">
<font><sz val="11"/><color rgb="FF14213D"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF14213D"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="16"/><color rgb="${BLEU}"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="10"/><color rgb="FF5A6479"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="12"/><color rgb="${BLEU}"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="${BLEU}"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE6ECF7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF4F6FB"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFC9D3E8"/></left><right style="thin"><color rgb="FFC9D3E8"/></right><top style="thin"><color rgb="FFC9D3E8"/></top><bottom style="thin"><color rgb="FFC9D3E8"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="17">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="9" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="3" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="9" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="3" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
<xf numFmtId="9" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Échappe le texte pour XML et retire les caractères de contrôle interdits. */
export function xmlTexte(s: string) {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** « A », « B », … « AA » pour l'indice de colonne (0 = A). */
export function lettreColonne(i: number) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Numéro de série Excel d'une date (jours depuis le 30/12/1899), en UTC, qui est l'heure de Lomé. */
const serieExcel = (d: Date) => d.getTime() / 86_400_000 + 25569;

function xmlCellule(c: NonNullable<Cellule>, ref: string) {
  const s = (c.zebre && ZEBRE[c.t]) || STYLE[c.t];
  if (c.v === null || c.v === "") return `<c r="${ref}" s="${s}"/>`;
  if (c.v instanceof Date) return `<c r="${ref}" s="${s}"><v>${serieExcel(c.v)}</v></c>`;
  if (typeof c.v === "number") return Number.isFinite(c.v) ? `<c r="${ref}" s="${s}"><v>${c.v}</v></c>` : `<c r="${ref}" s="${s}"/>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlTexte(c.v)}</t></is></c>`;
}

function xmlFeuille(f: Feuille) {
  const lignes = f.lignes
    .map((l, i) => {
      const r = i + 1;
      const cellules = l.cellules.map((c, j) => (c ? xmlCellule(c, `${lettreColonne(j)}${r}`) : "")).join("");
      const hauteur = l.hauteur ? ` ht="${l.hauteur}" customHeight="1"` : "";
      return `<row r="${r}"${hauteur}>${cellules}</row>`;
    })
    .join("");
  const vue = f.figer
    ? `<sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${f.figer}" topLeftCell="A${f.figer + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${f.figer + 1}" sqref="A${f.figer + 1}"/></sheetView>`
    : `<sheetView workbookViewId="0" showGridLines="0"/>`;
  const colonnes = f.largeurs.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const fusions = f.fusions?.length ? `<mergeCells count="${f.fusions.length}">${f.fusions.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<sheetViews>${vue}</sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${colonnes}</cols>` +
    `<sheetData>${lignes}</sheetData>` +
    (f.filtre ? `<autoFilter ref="${f.filtre}"/>` : "") +
    fusions +
    `<pageMargins left="0.6" right="0.6" top="0.7" bottom="0.7" header="0.3" footer="0.3"/>` +
    `<pageSetup paperSize="9" orientation="${f.paysage ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  );
}

/** Nom de feuille valide : 31 caractères au plus, sans []:*?/\ ni apostrophe en bord. */
const nomFeuille = (n: string) => n.replace(/[[\]:*?/\\]/g, " ").replace(/^'+|'+$/g, "").slice(0, 31) || "Feuille";

export function classeurXlsx(feuilles: Feuille[], meta: { titre: string; auteur: string; cree: Date }): Uint8Array {
  const noms = feuilles.map((f) => nomFeuille(f.nom));
  const filtres = feuilles
    .map((f, i) => (f.filtre ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xmlTexte(noms[i]!)}'!${f.filtre.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : ""))
    .join("");
  const iso = meta.cree.toISOString().replace(/\.\d{3}Z$/, "Z");

  const fichiers: [string, string][] = [
    [
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
        feuilles.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        `</Types>`,
    ],
    [
      "_rels/.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
        `</Relationships>`,
    ],
    [
      "docProps/core.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
        `<dc:title>${xmlTexte(meta.titre)}</dc:title><dc:creator>${xmlTexte(meta.auteur)}</dc:creator><dc:language>fr-FR</dc:language>` +
        `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>` +
        `</cp:coreProperties>`,
    ],
    [
      "xl/workbook.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<bookViews><workbookView activeTab="0"/></bookViews><sheets>` +
        noms.map((n, i) => `<sheet name="${xmlTexte(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets>${filtres ? `<definedNames>${filtres}</definedNames>` : ""}</workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        feuilles.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${feuilles.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    ],
    ["xl/styles.xml", STYLES],
    ...feuilles.map((f, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, xmlFeuille(f)]),
  ];
  return zipSansCompression(fichiers.map(([nom, contenu]) => ({ nom, octets: new TextEncoder().encode(contenu) })), meta.cree);
}

// Archive zip en mode « stocké » (sans compression), avec CRC-32 : format le plus simple,
// lu par Excel, LibreOffice et Google Sheets.

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(octets: Uint8Array) {
  let c = 0xffffffff;
  for (const o of octets) c = TABLE_CRC[(c ^ o) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipSansCompression(fichiers: { nom: string; octets: Uint8Array }[], date: Date): Uint8Array {
  const heureDos = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2);
  const dateDos = ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  const morceaux: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let decalage = 0;

  for (const f of fichiers) {
    const nom = new TextEncoder().encode(f.nom);
    const crc = crc32(f.octets);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // noms en UTF-8
    local.setUint16(8, 0, true); // stocké
    local.setUint16(10, heureDos, true);
    local.setUint16(12, dateDos, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.octets.length, true);
    local.setUint32(22, f.octets.length, true);
    local.setUint16(26, nom.length, true);
    local.setUint16(28, 0, true);
    morceaux.push(new Uint8Array(local.buffer), nom, f.octets);

    const entree = new DataView(new ArrayBuffer(46));
    entree.setUint32(0, 0x02014b50, true);
    entree.setUint16(4, 20, true);
    entree.setUint16(6, 20, true);
    entree.setUint16(8, 0x0800, true);
    entree.setUint16(10, 0, true);
    entree.setUint16(12, heureDos, true);
    entree.setUint16(14, dateDos, true);
    entree.setUint32(16, crc, true);
    entree.setUint32(20, f.octets.length, true);
    entree.setUint32(24, f.octets.length, true);
    entree.setUint16(28, nom.length, true);
    entree.setUint32(42, decalage, true);
    central.push(new Uint8Array(entree.buffer), nom);
    decalage += 30 + nom.length + f.octets.length;
  }

  const tailleCentral = central.reduce((s, m) => s + m.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, fichiers.length, true);
  fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true);
  fin.setUint32(16, decalage, true);

  const tout = [...morceaux, ...central, new Uint8Array(fin.buffer)];
  const sortie = new Uint8Array(tout.reduce((s, m) => s + m.length, 0));
  let p = 0;
  for (const m of tout) {
    sortie.set(m, p);
    p += m.length;
  }
  return sortie;
}
