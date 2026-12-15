import calageVoix from "./voix-calage.json";
import { FPS } from "./theme";
import { NARRATION, type SceneNarration } from "./narration";

// Calage de la vidéo sur la voix. scripts/voix.mjs mesure chaque clip et chaque phrase
// (horodatage renvoyé par le moteur) et écrit voix-calage.json. Tant que la voix n'existe
// pas, les temps sont estimés à 130 mots par minute pour prévisualiser les scènes.

/** Un mot prononcé : texte, début et fin en secondes depuis le début de la piste. */
export type Mot = { m: string; d: number; f: number };
type CalageScene = { fichier: string | null; duree: number; phrases: { debut: number; fin: number; mots?: Mot[] }[] };
type Calage = { genere: boolean; scenes: Record<string, CalageScene> };

const MOTS_PAR_SECONDE = 130 / 60;
const PAUSE_ENTRE_PHRASES = 0.45;

function estimer(s: SceneNarration): CalageScene {
  let t = 0;
  const phrases = s.phrases.map((p) => {
    const d = p.voix!.split(/\s+/).length / MOTS_PAR_SECONDE;
    const r = { debut: t, fin: t + d };
    t += d + PAUSE_ENTRE_PHRASES;
    return r;
  });
  return { fichier: null, duree: t, phrases };
}

const donnees = calageVoix as Calage;

export type SceneCalee = SceneNarration & {
  debut: number; // en images
  duree: number; // en images
  voix: CalageScene;
};

/** Marge après la dernière phrase avant la scène suivante, en secondes. */
const MARGE_FIN = 1.2;

let curseur = 0;
export const SCENES: SceneCalee[] = NARRATION.map((s) => {
  const voix = donnees.scenes[s.id] ?? estimer(s);
  const secondes = Math.max(s.duree, s.debutVoix + voix.duree + MARGE_FIN);
  const duree = Math.round(secondes * FPS);
  const r = { ...s, debut: curseur, duree, voix };
  curseur += duree;
  return r;
});

export const DUREE_TOTALE = curseur;
export const VOIX_GENEREE = donnees.genere;

export const scene = (id: string) => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error(`Scène inconnue : ${id}`);
  return s;
};
