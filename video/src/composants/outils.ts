import { Easing, interpolate } from "remotion";
import type { SceneCalee } from "../calage";
import { FPS } from "../theme";

export const borne = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const douce = Easing.bezier(0.16, 1, 0.3, 1);
export const enOut = Easing.bezier(0.65, 0, 0.35, 1);

/** Image (relative à la scène) où commence la phrase i de la narration. */
export const phrase = (s: SceneCalee, i: number) => Math.round((s.debutVoix + (s.voix.phrases[i]?.debut ?? 0)) * FPS);
/** Image (relative à la scène) où se termine la phrase i. */
export const finPhrase = (s: SceneCalee, i: number) => Math.round((s.debutVoix + (s.voix.phrases[i]?.fin ?? 0)) * FPS);

/** Apparition 0 → 1 à partir de `de`, sur `duree` images, courbe douce. */
export const entree = (frame: number, de: number, duree = 20) => interpolate(frame, [de, de + duree], [0, 1], { ...borne, easing: douce });
/** Disparition 1 → 0 à partir de `de`. */
export const sortie = (frame: number, de: number, duree = 14) => interpolate(frame, [de, de + duree], [1, 0], { ...borne, easing: enOut });
