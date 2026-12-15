import sharp from "sharp";
import { ErreurMetier } from "@/lib/erreurs-metier";

// Toute image publiée est réencodée ici : on ne sert jamais l'octet reçu.
// Le réencodage retire les métadonnées (EXIF, position GPS, appareil), neutralise un
// éventuel fichier piégé et ramène les dimensions à une taille raisonnable.

export const COTE_GRANDE = 1920;
export const COTE_VIGNETTE = 640;
const PIXELS_MAX = 50_000_000; // refuse les « bombes » de décompression

const SIGNATURES: [number[], number][] = [
  [[0x89, 0x50, 0x4e, 0x47], 0], // PNG
  [[0xff, 0xd8, 0xff], 0], // JPEG
  [[0x57, 0x45, 0x42, 0x50], 8], // WebP (après « RIFF....»)
];

export function estImageAcceptee(octets: Uint8Array) {
  return SIGNATURES.some(([sig, dec]) => sig.every((b, i) => octets[dec + i] === b));
}

/** Un coin est vide s'il est transparent ou presque blanc. */
const estVide = ([r, g, b, a]: number[]) => a! < 16 || (r! > 240 && g! > 240 && b! > 240);

/**
 * Retire les marges vides autour du dessin, seulement si les quatre coins sont vides :
 * un logo plein cadre (badge sur fond de couleur) est gardé tel quel, sans être entamé.
 * Un rognage qui ne laisse presque rien (image quasi vide) est ignoré.
 */
async function rognerMarges(png: Buffer): Promise<Buffer> {
  const { width: l = 0, height: h = 0 } = await sharp(png).metadata();
  if (l < 3 || h < 3) return png;
  const coins = await Promise.all(
    [[0, 0], [l - 1, 0], [0, h - 1], [l - 1, h - 1]].map(async ([left, top]) => [
      ...(await sharp(png).extract({ left: left!, top: top!, width: 1, height: 1 }).ensureAlpha().raw().toBuffer()),
    ]),
  );
  if (!coins.every(estVide)) return png;
  try {
    const { data, info } = await sharp(png).trim({ threshold: 12 }).png().toBuffer({ resolveWithObject: true });
    return info.width >= 8 && info.height >= 8 ? data : png;
  } catch {
    return png;
  }
}

/** Hauteur maximale d'un logo ; la largeur va jusqu'au double, pour les logos allongés. */
export const COTE_LOGO = 320;

/**
 * Logo de communauté : marges vides rognées (fond transparent ou uni autour du dessin),
 * proportions d'origine conservées, 640 x 320 px au plus, transparence gardée, sans
 * métadonnées. Le cadre d'affichage suit ensuite la forme réelle du logo.
 * Rejouer le traitement sur un logo déjà traité ne change pas ses dimensions.
 */
export async function traiterLogo(octets: Uint8Array): Promise<Uint8Array> {
  if (!estImageAcceptee(octets)) throw new ErreurMetier("Format refusé : seules les images PNG, JPEG et WebP sont acceptées.");
  try {
    const droite = await sharp(octets, { limitInputPixels: PIXELS_MAX, failOn: "error" }).rotate().png().toBuffer();
    const sortie = await sharp(await rognerMarges(droite))
      .resize({ width: COTE_LOGO * 2, height: COTE_LOGO, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 100 })
      .toBuffer();
    return new Uint8Array(sortie);
  } catch {
    throw new ErreurMetier("Image illisible ou trop grande. Essayez avec une autre image.");
  }
}

export type ImageTraitee = { grande: Uint8Array; vignette: Uint8Array; largeur: number; hauteur: number };

export async function traiterImage(octets: Uint8Array): Promise<ImageTraitee> {
  if (!estImageAcceptee(octets)) throw new ErreurMetier("Format refusé : seules les images PNG, JPEG et WebP sont acceptées.");
  try {
    // rotate() applique l'orientation EXIF avant que les métadonnées ne disparaissent.
    const base = sharp(octets, { limitInputPixels: PIXELS_MAX, failOn: "error" }).rotate();
    const { data: grande, info } = await base
      .clone()
      .resize({ width: COTE_GRANDE, height: COTE_GRANDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const vignette = await base
      .clone()
      .resize({ width: COTE_VIGNETTE, height: COTE_VIGNETTE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return { grande: new Uint8Array(grande), vignette: new Uint8Array(vignette), largeur: info.width, hauteur: info.height };
  } catch {
    throw new ErreurMetier("Image illisible ou trop grande. Essayez avec une autre image.");
  }
}
