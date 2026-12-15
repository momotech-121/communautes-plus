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

export const COTE_LOGO = 320;

/**
 * Logo de communauté : centré dans un carré transparent de 320 px, transparence conservée,
 * sans métadonnées. Un logo très allongé reste lisible, avec des marges.
 */
export async function traiterLogo(octets: Uint8Array): Promise<Uint8Array> {
  if (!estImageAcceptee(octets)) throw new ErreurMetier("Format refusé : seules les images PNG, JPEG et WebP sont acceptées.");
  try {
    const sortie = await sharp(octets, { limitInputPixels: PIXELS_MAX, failOn: "error" })
      .rotate()
      .resize({ width: COTE_LOGO, height: COTE_LOGO, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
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
