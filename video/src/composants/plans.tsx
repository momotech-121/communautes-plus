import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, POLICE } from "../theme";
import { borne, douce, entree } from "./outils";

/** Emplacement standard d'une capture : grande fenêtre centrée, au-dessus de la zone des sous-titres. */
export const CADRE = { largeur: 1500, hauteur: 843, style: { left: 210, top: 52 } as React.CSSProperties };

/** Un plan visible de `de` à `a` (images de la scène), avec fondu et léger glissement d'entrée. */
export const Plan: React.FC<{ de: number; a: number; children: React.ReactNode; glisse?: number }> = ({ de, a, children, glisse = 40 }) => {
  const frame = useCurrentFrame();
  if (frame < de - 1 || frame > a + 16) return null;
  const e = interpolate(frame, [de, de + 16], [0, 1], { ...borne, easing: douce });
  const s = interpolate(frame, [a, a + 14], [1, 0], borne);
  return <AbsoluteFill style={{ opacity: Math.min(e, s), translate: `${(1 - e) * glisse}px 0px` }}>{children}</AbsoluteFill>;
};

/** Pastille d'information posée sur l'image, pour souligner ce que dit la voix. */
export const Badge: React.FC<{ texte: string; de: number; a?: number; x: number; y: number; couleur?: string; icone?: string }> = ({ texte, de, a, x, y, couleur = C.vertVif, icone }) => {
  const frame = useCurrentFrame();
  const p = entree(frame, de, 18) * (a === undefined ? 1 : 1 - entree(frame, a, 12));
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "16px 26px",
        borderRadius: 16,
        background: C.blanc,
        borderLeft: `6px solid ${couleur}`,
        boxShadow: "0 20px 50px rgba(8,16,36,0.28)",
        fontFamily: POLICE,
        fontWeight: 700,
        fontSize: 30,
        color: C.encre,
        opacity: p,
        translate: `0px ${(1 - p) * 24}px`,
        scale: String(interpolate(p, [0, 1], [0.92, 1])),
        whiteSpace: "nowrap",
      }}
    >
      {icone && (
        <span style={{ width: 40, height: 40, borderRadius: 20, background: couleur, color: C.blanc, display: "grid", placeItems: "center", fontSize: 22 }}>{icone}</span>
      )}
      {texte}
    </div>
  );
};
