import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { scene } from "../calage";
import { FondSombre } from "../composants/fond";
import { borne, entree, phrase } from "../composants/outils";
import { liensProches, noeudsAleatoires, Reseau } from "../composants/reseau";
import { C, POLICE } from "../theme";

const S = scene("conclusion");
const NOEUDS = noeudsAleatoires(22, "fin", { x: 100, y: 100, l: 1720, h: 880 });
const LIENS = liensProches(NOEUDS, 2);
const MOTS = ["Centraliser", "Valoriser", "Mesurer"];

export const Conclusion: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const marque = phrase(S, 1);
  const mots = 1 - entree(frame, marque - 8, 14);
  const logo = entree(frame, marque, 26);
  const fondu = interpolate(frame, [durationInFrames - 24, durationInFrames], [1, 0], borne);
  return (
    <FondSombre>
      <AbsoluteFill style={{ opacity: 0.55 * fondu }}>
        <Reseau noeuds={NOEUDS} liens={LIENS} debut={0} cadence={2} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 80, flexDirection: "row", opacity: mots }}>
        {MOTS.map((m, i) => {
          // Les trois verbes tombent au rythme de la voix (une seconde et demie environ chacun).
          const p = entree(frame, phrase(S, 0) + i * 42, 20);
          return (
            <div key={m} style={{ fontFamily: POLICE, fontWeight: 700, fontSize: 96, color: [C.bleuClair, C.vertLumineux, C.terreClaire][i], opacity: p, translate: `0px ${(1 - p) * 50}px` }}>
              {m}.
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 30, opacity: logo * fondu, paddingBottom: 80 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34, scale: String(interpolate(logo, [0, 1], [0.9, 1])) }}>
          <div style={{ width: 130, height: 130, borderRadius: 30, background: C.blanc, color: C.bleu, display: "grid", placeItems: "center", fontFamily: POLICE, fontWeight: 700, fontSize: 58 }}>C+</div>
          <div style={{ fontFamily: POLICE, fontWeight: 700, fontSize: 104, color: C.blanc, letterSpacing: "-0.02em" }}>COMMUNAUTÉS+</div>
        </div>
        <div style={{ fontFamily: POLICE, fontSize: 36, color: "rgba(255,255,255,0.85)", textAlign: "center", maxWidth: 1300 }}>
          Un outil au service de la collaboration et de l'innovation technologique
        </div>
        <div style={{ marginTop: 30, display: "flex", alignItems: "center", gap: 40, opacity: entree(frame, marque + 40, 20) }}>
          <Img src={staticFile("images/logo-ift-blanc.png")} style={{ height: 70 }} />
          <span style={{ width: 1, height: 56, background: "rgba(255,255,255,0.3)" }} />
          <span style={{ fontFamily: POLICE, fontSize: 32, color: C.vertLumineux, fontWeight: 600 }}>communautes-plus.vercel.app</span>
        </div>
      </AbsoluteFill>
      {/* Crédits, conformes aux licences de la voix et de la musique. */}
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: POLICE,
          fontSize: 22,
          letterSpacing: "0.04em",
          color: "rgba(255,255,255,0.6)",
          opacity: entree(frame, marque + 60, 20) * fondu,
        }}
      >
        Voix : ElevenLabs · Musique : Pixabay · Données fictives de démonstration · Réalisé avec Remotion
      </div>
    </FondSombre>
  );
};
