import { AbsoluteFill, Img, staticFile } from "remotion";
import { FondSombre } from "./composants/fond";
import { liensProches, noeudsAleatoires, Reseau } from "./composants/reseau";
import { C, POLICE } from "./theme";

const NOEUDS = noeudsAleatoires(26, "miniature", { x: 60, y: 60, l: 900, h: 960 });
const LIENS = liensProches(NOEUDS, 2);

/** Miniature de la vidéo (image fixe 1920 × 1080). */
export const Miniature: React.FC = () => (
  <FondSombre>
    <AbsoluteFill style={{ opacity: 0.5 }}>
      <Reseau noeuds={NOEUDS} liens={LIENS} debut={-200} impulsions={false} />
    </AbsoluteFill>
    <div style={{ position: "absolute", right: -260, top: 250, width: 1000, height: 562, borderRadius: 22, overflow: "hidden", rotate: "-4deg", boxShadow: "0 50px 120px rgba(0,0,0,0.5)" }}>
      <Img src={staticFile("captures/admin-tableau-de-bord.png")} style={{ width: 1000, height: 562 }} />
    </div>
    <div style={{ position: "absolute", left: 110, top: 250, width: 900, fontFamily: POLICE, color: C.blanc }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
        <div style={{ width: 110, height: 110, borderRadius: 26, background: C.blanc, color: C.bleu, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 50 }}>C+</div>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.12em", color: C.vertLumineux }}>DÉMONSTRATION</div>
      </div>
      <div style={{ marginTop: 40, fontSize: 104, fontWeight: 700, lineHeight: 0.95, letterSpacing: "-0.03em" }}>COMMUNAUTÉS+</div>
      <div style={{ marginTop: 30, fontSize: 40, lineHeight: 1.2, color: "rgba(255,255,255,0.88)" }}>Le portail des communautés tech de Lomé</div>
      <Img src={staticFile("images/logo-ift-blanc.png")} style={{ height: 78, marginTop: 60 }} />
    </div>
  </FondSombre>
);
