import { Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, POLICE } from "../theme";
import dimensions from "../captures.json";

// Capture réelle du portail, présentée dans une fenêtre de navigateur, avec une caméra
// (centre et zoom en coordonnées de la page), un curseur et des surlignages posés sur la page.

export type Cle = { f: number; x: number; y: number; z: number };
export type PointCurseur = { f: number; x: number; y: number };
export type Surlignage = { de: number; a: number; x: number; y: number; l: number; h: number; couleur?: string };

const DOUX = Easing.bezier(0.65, 0, 0.35, 1);

function camera(cles: Cle[], frame: number) {
  if (frame <= cles[0]!.f) return cles[0]!;
  for (let i = 1; i < cles.length; i++) {
    const a = cles[i - 1]!;
    const b = cles[i]!;
    if (frame <= b.f) {
      const t = DOUX((frame - a.f) / Math.max(1, b.f - a.f));
      // Le zoom s'interpole en échelle logarithmique : le mouvement paraît régulier.
      const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * t);
      return { f: frame, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z };
    }
  }
  return cles[cles.length - 1]!;
}

function position(points: PointCurseur[], frame: number) {
  if (frame <= points[0]!.f) return points[0]!;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (frame <= b.f) {
      const t = Easing.bezier(0.45, 0, 0.2, 1)((frame - a.f) / Math.max(1, b.f - a.f));
      return { f: frame, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  return points[points.length - 1]!;
}

const Fleche: React.FC = () => (
  <svg width={34} height={34} viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.35))" }}>
    <path d="M4 2 L4 19 L8.6 14.8 L11.6 21.6 L14.6 20.3 L11.7 13.6 L18 13.6 Z" fill="#14213D" stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

export const Ecran: React.FC<{
  nom: keyof typeof dimensions;
  largeur: number;
  hauteur: number;
  cles: Cle[];
  curseur?: PointCurseur[];
  clics?: number[];
  surlignages?: Surlignage[];
  adresse?: string;
  style?: React.CSSProperties;
}> = ({ nom, largeur, hauteur, cles, curseur, clics = [], surlignages = [], adresse, style }) => {
  const frame = useCurrentFrame();
  const dim = dimensions[nom];
  const barre = adresse ? 46 : 0;
  const vue = { l: largeur, h: hauteur - barre };
  const cam = camera(cles, frame);
  const s = (vue.l / 1920) * cam.z;
  const gauche = vue.l / 2 - cam.x * s;
  const haut = vue.h / 2 - cam.y * s;
  const pos = curseur ? position(curseur, frame) : null;

  return (
    <div
      style={{
        position: "absolute",
        width: largeur,
        height: hauteur,
        borderRadius: 18,
        overflow: "hidden",
        background: C.fond,
        boxShadow: "0 40px 90px rgba(8,16,36,0.45), 0 0 0 1px rgba(255,255,255,0.08)",
        ...style,
      }}
    >
      {adresse && (
        <div style={{ height: barre, display: "flex", alignItems: "center", gap: 10, padding: "0 18px", background: "#ECEFF5", borderBottom: `1px solid ${C.trait}` }}>
          {["#FF6058", "#FFBD2E", "#28CA41"].map((c) => (
            <span key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />
          ))}
          <span style={{ marginLeft: 18, flex: 1, maxWidth: 620, height: 28, borderRadius: 8, background: "#fff", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: POLICE, fontSize: 16, color: C.gris }}>
            🔒 {adresse}
          </span>
        </div>
      )}
      <div style={{ position: "relative", width: vue.l, height: vue.h, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: gauche, top: haut, width: dim.l, height: dim.h, scale: String(s), transformOrigin: "0 0" }}>
          <Img src={staticFile(`captures/${nom}.png`)} style={{ width: dim.l, height: dim.h, display: "block" }} />
          {surlignages.map((h, i) => {
            const o = interpolate(frame, [h.de, h.de + 10, h.a - 10, h.a], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: h.x - 8,
                  top: h.y - 8,
                  width: h.l + 16,
                  height: h.h + 16,
                  borderRadius: 16,
                  border: `${3 / s}px solid ${h.couleur ?? C.vertVif}`,
                  boxShadow: `0 0 ${30 / s}px ${h.couleur ?? C.vertVif}88`,
                  opacity: o,
                  scale: String(interpolate(o, [0, 1], [1.04, 1])),
                }}
              />
            );
          })}
          {pos && (
            <div style={{ position: "absolute", left: pos.x, top: pos.y, scale: String(1 / s), transformOrigin: "0 0" }}>
              {clics.map((c) => {
                const p = interpolate(frame, [c, c + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                return p > 0 && p < 1 ? (
                  <span
                    key={c}
                    style={{ position: "absolute", left: -26, top: -26, width: 52, height: 52, borderRadius: 26, border: `3px solid ${C.bleu}`, opacity: 1 - p, scale: String(0.4 + p * 1.2) }}
                  />
                ) : null;
              })}
              <div style={{ scale: String(clics.some((c) => frame >= c && frame < c + 5) ? 0.85 : 1) }}>
                <Fleche />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
