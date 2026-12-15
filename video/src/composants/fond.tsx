import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../theme";

/**
 * Photo réelle de l'Institut en fond, de `de` à `a` (images de la scène) : lent zoom,
 * fondus d'entrée et de sortie, voile encre pour garder le texte lisible.
 */
export const Photo: React.FC<{ nom: string; de: number; a?: number; opacite?: number; fondu?: number }> = ({ nom, de, a: fin, opacite = 0.3, fondu = 24 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const a = fin ?? durationInFrames;
  if (frame < de || frame > a) return null;
  const o = interpolate(frame, [de, de + fondu, a - fondu, a], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [de, a], [1.12, 1]);
  return (
    <AbsoluteFill style={{ opacity: o * opacite }}>
      <Img src={staticFile(`images/${nom}.jpg`)} style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(zoom), filter: "saturate(0.8)" }} />
    </AbsoluteFill>
  );
};

/** Fond sombre de la marque : dégradé encre, halo bleu qui dérive, trame de points. */
export const FondSombre: React.FC<{ halo?: string; children?: React.ReactNode }> = ({ halo = C.bleu, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const derive = interpolate(frame, [0, durationInFrames], [0, 1]);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 50% 0%, #1B2B52 0%, ${C.encre} 45%, ${C.encreProfonde} 100%)` }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(40% 45% at ${30 + derive * 40}% ${40 + Math.sin(derive * Math.PI) * 15}%, ${halo}55 0%, transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1.2px, transparent 1.2px)",
          backgroundSize: "34px 34px",
          translate: `0px ${-derive * 34}px`,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

/** Fond clair, celui de l'application : fond bleuté et trame discrète. */
export const FondClair: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: `linear-gradient(160deg, #FFFFFF 0%, ${C.fond} 55%, #E9EEF8 100%)` }}>
    <AbsoluteFill
      style={{
        backgroundImage: `radial-gradient(${C.trait} 1.2px, transparent 1.2px)`,
        backgroundSize: "30px 30px",
        opacity: 0.7,
      }}
    />
    {children}
  </AbsoluteFill>
);
