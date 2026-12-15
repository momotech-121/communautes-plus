import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { scene } from "../calage";
import { FondSombre, Photo } from "../composants/fond";
import { borne, douce, entree, phrase } from "../composants/outils";
import { TitreCinetique } from "../composants/texte";
import { C, POLICE } from "../theme";

const S = scene("solution");

// Les modules réels du portail, rangés autour du noyau COMMUNAUTÉS+.
const MODULES: { nom: string; couleur: string; phrase: number }[] = [
  { nom: "Répertoire des communautés", couleur: C.bleuClair, phrase: 1 },
  { nom: "Responsables", couleur: C.bleuClair, phrase: 1 },
  { nom: "Événements et bilans", couleur: C.vertLumineux, phrase: 1 },
  { nom: "Conventions", couleur: C.terreClaire, phrase: 1 },
  { nom: "Statistiques", couleur: C.vertLumineux, phrase: 2 },
  { nom: "Rapports PDF et Excel", couleur: C.bleuClair, phrase: 2 },
  { nom: "Assistance IA", couleur: C.terreClaire, phrase: 2 },
];

export const Solution: React.FC = () => {
  const frame = useCurrentFrame();
  const coeur = entree(frame, phrase(S, 0) - 4, 26);
  const roles = phrase(S, 3);
  const rangement = interpolate(frame, [roles, roles + 30], [0, 1], { ...borne, easing: douce });
  const cx = 960;
  const cy = 480;
  return (
    <FondSombre halo={C.vert}>
      <Photo nom="communaute" de={0} opacite={0.18} fondu={30} />
      <svg width={1920} height={1080} style={{ position: "absolute" }}>
        {MODULES.map((m, i) => {
          const a = (i / MODULES.length) * Math.PI * 2 - Math.PI / 2;
          const p = entree(frame, phrase(S, m.phrase) + (i % 4) * 10, 22);
          const x = cx + Math.cos(a) * 520;
          const y = cy + Math.sin(a) * 330;
          return <line key={m.nom} x1={cx} y1={cy} x2={cx + (x - cx) * p} y2={cy + (y - cy) * p} stroke={m.couleur} strokeOpacity={0.4 * (1 - rangement * 0.6)} strokeWidth={2} />;
        })}
      </svg>
      {MODULES.map((m, i) => {
        const a = (i / MODULES.length) * Math.PI * 2 - Math.PI / 2;
        const p = entree(frame, phrase(S, m.phrase) + (i % 4) * 10 + 8, 22);
        return (
          <div
            key={m.nom}
            style={{
              position: "absolute",
              left: cx + Math.cos(a) * 520,
              top: cy + Math.sin(a) * 330,
              translate: "-50% -50%",
              padding: "16px 28px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.08)",
              border: `2px solid ${m.couleur}`,
              fontFamily: POLICE,
              fontSize: 30,
              fontWeight: 600,
              color: C.blanc,
              whiteSpace: "nowrap",
              opacity: p * (1 - rangement * 0.5),
              scale: String(interpolate(p, [0, 1], [0.6, 1])),
            }}
          >
            {m.nom}
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: cx,
          top: cy,
          translate: "-50% -50%",
          width: 300,
          height: 300,
          borderRadius: 150,
          background: `radial-gradient(circle, ${C.bleu} 0%, #22396F 100%)`,
          boxShadow: `0 0 ${120 * coeur}px ${C.bleu}`,
          display: "grid",
          placeItems: "center",
          opacity: coeur,
          scale: String(interpolate(coeur, [0, 1], [0.5, 1]) * (1 + Math.sin(frame / 20) * 0.015)),
          fontFamily: POLICE,
          color: C.blanc,
          textAlign: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 90, fontWeight: 700, lineHeight: 1 }}>C+</div>
          <div style={{ fontSize: 24, marginTop: 8, opacity: 0.85 }}>un seul portail</div>
        </div>
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 170 }}>
        <TitreCinetique texte="Chacun ne voit que ce qui le concerne." debut={roles + 10} taille={56} accent={["concerne"]} />
      </AbsoluteFill>
    </FondSombre>
  );
};
