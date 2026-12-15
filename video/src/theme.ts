import { loadFont } from "@remotion/google-fonts/DMSans";

// Identité COMMUNAUTÉS+, reprise du portail (src/app/globals.css de l'application).
export const { fontFamily: POLICE } = loadFont("normal", {
  weights: ["400", "500", "700"],
  subsets: ["latin", "latin-ext"],
});

export const C = {
  encre: "#14213D",
  encreProfonde: "#0B1428",
  bleu: "#3558A2",
  bleuClair: "#6F8FD6",
  bleuVoile: "#E6ECF7",
  vert: "#0F6B56",
  vertVif: "#13856B",
  vertLumineux: "#5FD3B3",
  terre: "#B9501F",
  terreClaire: "#E8895A",
  alerte: "#A51C1C",
  fond: "#F4F6FB",
  trait: "#DCE3F1",
  gris: "#5A6479",
  blanc: "#FFFFFF",
} as const;

export const FPS = 30;
export const LARGEUR = 1920;
export const HAUTEUR = 1080;

/** Courbe de sortie douce, celle du portail (--ease-sortie). */
export const SORTIE: [number, number, number, number] = [0.16, 1, 0.3, 1];
