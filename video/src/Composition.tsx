import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DUREE_TOTALE, SCENES, type SceneCalee } from "./calage";
import { SousTitres } from "./composants/sous-titres";
import { Ouverture } from "./scenes/s1-ouverture";
import { Probleme } from "./scenes/s2-probleme";
import { Solution } from "./scenes/s3-solution";
import { Tableau } from "./scenes/s4-tableau";
import { Gestion } from "./scenes/s5-gestion";
import { Conventions } from "./scenes/s6-conventions";
import { Rapports } from "./scenes/s7-rapports";
import { Parcours } from "./scenes/s8-parcours";
import { Conclusion } from "./scenes/s9-conclusion";
import { C, FPS } from "./theme";
import { phrase } from "./composants/outils";

const VISUELS: Record<string, React.FC> = {
  ouverture: Ouverture,
  probleme: Probleme,
  solution: Solution,
  tableau: Tableau,
  gestion: Gestion,
  conventions: Conventions,
  rapports: Rapports,
  parcours: Parcours,
  conclusion: Conclusion,
};

/** Fondu d'entrée et de sortie de chaque scène, sur fond encre : le passage reste net et calme. */
const Passage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const o = interpolate(frame, [0, 10, durationInFrames - 8, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

// ---------- Son ----------

const MUSIQUE = { fichier: "audio/musique.mp3", duree: 190.04 };
/** Intervalles (en images, sur toute la vidéo) où la voix parle, pour baisser la musique dessous. */
const PAROLE = SCENES.flatMap((s) => s.voix.phrases.map((p) => [s.debut + (s.debutVoix + p.debut) * FPS, s.debut + (s.debutVoix + p.fin) * FPS] as const));

function niveauMusique(f: number) {
  const pres = PAROLE.some(([a, b]) => f >= a - 12 && f <= b + 18);
  const base = pres ? 0.12 : 0.3;
  const entree = interpolate(f, [0, 45], [0, 1], { extrapolateRight: "clamp" });
  const sortie = interpolate(f, [DUREE_TOTALE - 120, DUREE_TOTALE], [1, 0], { extrapolateLeft: "clamp" });
  return base * entree * sortie;
}

/** La piste dure 3 min 10 : elle est rejouée une seconde fois, avec un fondu enchaîné de 4 secondes. */
const Musique: React.FC = () => {
  const longueur = Math.floor(MUSIQUE.duree * FPS);
  const fondu = 4 * FPS;
  const reprise = longueur - fondu;
  return (
    <>
      <Sequence durationInFrames={longueur} name="Musique 1">
        <Audio src={staticFile(MUSIQUE.fichier)} volume={(f) => niveauMusique(f) * interpolate(f, [longueur - fondu, longueur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      </Sequence>
      <Sequence from={reprise} durationInFrames={DUREE_TOTALE - reprise} name="Musique 2">
        <Audio src={staticFile(MUSIQUE.fichier)} trimBefore={8 * FPS} volume={(f) => niveauMusique(f + reprise) * interpolate(f, [0, fondu], [0, 1], { extrapolateRight: "clamp" })} />
      </Sequence>
    </>
  );
};

type Effet = { fichier: string; image: number; volume?: number };

/** Effets sonores discrets, calés sur les moments clés des scènes. */
function effets(): Effet[] {
  const s = (id: string) => SCENES.find((x) => x.id === id)!;
  const a = (sc: SceneCalee, i: number, decalage = 0) => sc.debut + phrase(sc, i) + decalage;
  const liste: Effet[] = SCENES.slice(1).map((sc) => ({ fichier: "souffle", image: sc.debut - 6, volume: 0.35 }));
  const o = s("ouverture");
  liste.push({ fichier: "montee", image: a(o, 2) - 40, volume: 0.4 }, { fichier: "cristal", image: a(o, 2, 30), volume: 0.45 });
  const t = s("tableau");
  liste.push({ fichier: "notification", image: a(t, 3, 20), volume: 0.4 });
  const g = s("gestion");
  liste.push({ fichier: "clic", image: a(g, 0, 26), volume: 0.45 }, { fichier: "clic", image: a(g, 0, 64), volume: 0.45 }, { fichier: "clic", image: a(g, 1, 28), volume: 0.45 });
  const c = s("conventions");
  liste.push({ fichier: "verrou", image: a(c, 4, 20), volume: 0.55 }, { fichier: "notification", image: a(c, 4, 95), volume: 0.35 });
  const r = s("rapports");
  liste.push({ fichier: "clic", image: a(r, 1, 34), volume: 0.5 }, { fichier: "clic", image: a(r, 1, 104), volume: 0.5 });
  const f = s("conclusion");
  liste.push({ fichier: "impact", image: a(f, 1), volume: 0.5 });
  return liste;
}

export const CommunautesPlus: React.FC = () => (
  <AbsoluteFill style={{ background: C.encreProfonde }}>
    {SCENES.map((s) => {
      const Visuel = VISUELS[s.id]!;
      return (
        <Sequence key={s.id} from={s.debut} durationInFrames={s.duree} name={s.titre} premountFor={30}>
          <Passage>
            <Visuel />
          </Passage>
          <SousTitres scene={s} />
          {s.voix.fichier && (
            <Sequence from={Math.round(s.debutVoix * FPS)} name="Voix">
              <Audio src={staticFile(s.voix.fichier)} />
            </Sequence>
          )}
        </Sequence>
      );
    })}
    <Musique />
    {effets().map((e, i) => (
      <Sequence key={i} from={Math.max(0, e.image)} durationInFrames={90} name={`Effet ${e.fichier}`}>
        <Audio src={staticFile(`audio/sfx/${e.fichier}.wav`)} volume={e.volume ?? 0.5} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
