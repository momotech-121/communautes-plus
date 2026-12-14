// Contrôle des fichiers déposés : on ne croit ni l'extension ni le type annoncé par le
// navigateur, on lit les premiers octets (signature) du contenu réel.

export const TAILLE_MAX_FICHIER = 4 * 1024 * 1024; // 4 Mo : limite de corps de requête sur Vercel
export const PIECES_MAX_PAR_EVENEMENT = 10;

export type TypeDetecte = { mime: string; extension: string; libelle: string };

const commencePar = (o: Uint8Array, sig: number[], decalage = 0) => sig.every((b, i) => o[decalage + i] === b);
const contientAscii = (o: Uint8Array, texte: string, limite = 65536) =>
  new TextDecoder("latin1").decode(o.subarray(0, Math.min(o.length, limite))).includes(texte);

const OFFICE: Record<string, { dossier: string; mime: string; libelle: string }> = {
  docx: { dossier: "word/", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", libelle: "Word" },
  xlsx: { dossier: "xl/", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", libelle: "Excel" },
  pptx: { dossier: "ppt/", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", libelle: "PowerPoint" },
};

export const EXTENSIONS_ACCEPTEES = ["pdf", "png", "jpg", "jpeg", "webp", "docx", "xlsx", "pptx"] as const;

export function extensionDe(nom: string) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(nom);
  return m ? m[1]!.toLowerCase() : "";
}

/** Renvoie le type réel du fichier, ou null s'il n'est pas dans la liste acceptée. */
export function detecterType(octets: Uint8Array, nom: string): TypeDetecte | null {
  const ext = extensionDe(nom);
  if (commencePar(octets, [0x25, 0x50, 0x44, 0x46, 0x2d])) return ext === "pdf" ? { mime: "application/pdf", extension: "pdf", libelle: "PDF" } : null;
  if (commencePar(octets, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return ext === "png" ? { mime: "image/png", extension: "png", libelle: "Image PNG" } : null;
  if (commencePar(octets, [0xff, 0xd8, 0xff])) return ext === "jpg" || ext === "jpeg" ? { mime: "image/jpeg", extension: "jpg", libelle: "Image JPEG" } : null;
  if (commencePar(octets, [0x52, 0x49, 0x46, 0x46]) && commencePar(octets, [0x57, 0x45, 0x42, 0x50], 8)) {
    return ext === "webp" ? { mime: "image/webp", extension: "webp", libelle: "Image WebP" } : null;
  }
  // Documents Office : archive ZIP contenant le dossier attendu.
  if (commencePar(octets, [0x50, 0x4b, 0x03, 0x04])) {
    const office = OFFICE[ext];
    if (office && contientAscii(octets, "[Content_Types].xml") && contientAscii(octets, office.dossier)) {
      return { mime: office.mime, extension: ext, libelle: office.libelle };
    }
  }
  return null;
}

/** Nom affichable et téléchargeable : sans chemin, sans caractères de contrôle, longueur bornée. */
export function nettoyerNomFichier(nom: string, extension: string): string {
  const base = nom.split(/[\\/]/).pop() ?? "fichier";
  const propre = base
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.[a-z0-9]{1,8}$/i, "")
    .slice(0, 100);
  return `${propre || "fichier"}.${extension}`;
}

export function tailleLisible(octets: number) {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}
