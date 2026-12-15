import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { scene } from "../calage";
import { FondSombre, Photo } from "../composants/fond";
import { borne, douce, entree, enOut, phrase } from "../composants/outils";
import { liensProches, noeudsAleatoires, Reseau } from "../composants/reseau";
import { C, POLICE } from "../theme";

const S = scene("ouverture");
const NOEUDS = noeudsAleatoires(30, "lome", { x: 160, y: 150, l: 1600, h: 780 });
const LIENS = liensProches(NOEUDS, 2);
const ACTIVITES = ["ateliers", "meetups", "hackathons", "formations"];

export const Ouverture: React.FC = () => {
  const frame = useCurrentFrame();
  const voici = phrase(S, 2);
  // Le réseau se resserre vers le centre au moment de « voici COMMUNAUTÉS+ ».
  const contraction = interpolate(frame, [voici, voici + 40], [0, 1], { ...borne, easing: enOut });
  const recul = interpolate(frame, [0, voici], [1.18, 1], { ...borne, easing: douce });
  const noeuds = NOEUDS.map((n) => ({ ...n, x: n.x + (960 - n.x) * contraction * 0.92, y: n.y + (470 - n.y) * contraction * 0.92 }));
  const logo = entree(frame, voici + 30, 26);
  const titre = entree(frame, voici + 44, 24);
  const institut = entree(frame, voici + 80, 24);

  return (
    <FondSombre>
      {/* Photos réelles des activités de l'Institut, puis le bâtiment, sous le réseau. */}
      {(() => {
        const p0 = phrase(S, 0);
        const p1 = phrase(S, 1);
        const pas = Math.round((p1 - p0) / 3);
        return (
          <>
            <Photo nom="conference" de={p0 - 20} a={p0 + pas + 12} opacite={0.32} />
            <Photo nom="communaute" de={p0 + pas - 12} a={p0 + 2 * pas + 12} opacite={0.32} />
            <Photo nom="jeunesse" de={p0 + 2 * pas - 12} a={p1 + 12} opacite={0.32} />
            <Photo nom="batiment" de={p1 - 12} a={voici + 30} opacite={0.42} />
          </>
        );
      })()}
      <AbsoluteFill style={{ scale: String(recul), opacity: 1 - contraction * 0.85 }}>
        <Reseau noeuds={noeuds} liens={LIENS} debut={6} cadence={4} />
      </AbsoluteFill>

      {/* Les activités du réseau, posées près des nœuds pendant la première phrase. */}
      {ACTIVITES.map((a, i) => {
        const n = NOEUDS[[4, 11, 19, 25][i]!]!;
        const de = phrase(S, 0) + 50 + i * 22;
        const o = entree(frame, de) * (1 - entree(frame, voici - 10, 16));
        return (
          <div
            key={a}
            style={{
              position: "absolute",
              left: n.x + 18,
              top: n.y - 22,
              fontFamily: POLICE,
              fontWeight: 600,
              fontSize: 30,
              color: C.blanc,
              padding: "6px 16px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              opacity: o,
              translate: `0px ${(1 - o) * 16}px`,
            }}
          >
            {a}
          </div>
        );
      })}

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 34, paddingBottom: 90 }}>
        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: 40,
            background: C.blanc,
            color: C.bleu,
            display: "grid",
            placeItems: "center",
            fontFamily: POLICE,
            fontWeight: 700,
            fontSize: 74,
            opacity: logo,
            scale: String(interpolate(logo, [0, 1], [0.6, 1])),
            boxShadow: `0 0 ${80 * logo}px ${C.bleu}AA`,
          }}
        >
          C+
        </div>
        <div style={{ textAlign: "center", opacity: titre, translate: `0px ${(1 - titre) * 30}px` }}>
          <div style={{ fontFamily: POLICE, fontWeight: 700, fontSize: 110, letterSpacing: "-0.02em", color: C.blanc, lineHeight: 1 }}>COMMUNAUTÉS+</div>
          <div style={{ marginTop: 22, fontFamily: POLICE, fontSize: 38, color: "rgba(255,255,255,0.82)" }}>
            Le portail numérique de gestion des communautés technologiques de Lomé
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: institut, translate: `0px ${(1 - institut) * 20}px` }}>
          <span style={{ width: 60, height: 1, background: "rgba(255,255,255,0.35)" }} />
          <Img src={staticFile("images/logo-ift-blanc.png")} style={{ height: 74 }} />
          <span style={{ width: 60, height: 1, background: "rgba(255,255,255,0.35)" }} />
        </div>
      </AbsoluteFill>
    </FondSombre>
  );
};
