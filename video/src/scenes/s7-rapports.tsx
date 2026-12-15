import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { scene } from "../calage";
import { Ecran } from "../composants/ecran";
import { FondClair, FondSombre } from "../composants/fond";
import { entree, phrase } from "../composants/outils";
import { Badge, CADRE, Plan } from "../composants/plans";
import { Mention, TitreCinetique } from "../composants/texte";
import { C, POLICE } from "../theme";

const S = scene("rapports");

// Haut du panneau IA sur la capture admin-ia-resume, en pixels CSS.
const IA = { panneau: 1500 };

/** Perspective : annoncée comme telle, jamais montrée comme une fonction existante. */
const Perspective: React.FC<{ de: number }> = ({ de }) => {
  const frame = useCurrentFrame();
  const p = entree(frame, de, 20);
  return (
    <FondSombre halo={C.bleu}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 34, paddingBottom: 120 }}>
        <div style={{ opacity: p, fontFamily: POLICE, fontWeight: 700, fontSize: 26, letterSpacing: "0.14em", color: C.terreClaire, border: `2px solid ${C.terreClaire}`, borderRadius: 999, padding: "10px 26px" }}>
          PERSPECTIVE · PAS ENCORE DISPONIBLE
        </div>
        <TitreCinetique texte="Décrire les tendances de l'activité" debut={de + 10} taille={84} accent={["tendances"]} couleurAccent={C.terreClaire} />
        <div style={{ opacity: entree(frame, de + 40, 20), fontFamily: POLICE, fontSize: 34, color: "rgba(255,255,255,0.75)" }}>
          Une évolution prévue de l'assistant, à partir des mêmes données autorisées.
        </div>
      </AbsoluteFill>
    </FondSombre>
  );
};

export const Rapports: React.FC = () => {
  const { durationInFrames: fin } = useVideoConfig();
  const frame = useCurrentFrame();
  const p = (i: number) => phrase(S, i);
  const milieuIa = Math.round((p(2) + p(3)) / 2);
  return (
    <FondClair>
      {/* 1. Filtres et exports réels. */}
      <Plan de={0} a={p(2) - 8}>
        <Ecran
          nom="admin-rapports-complet"
          adresse="communautes-plus.vercel.app/rapports"
          {...CADRE}
          cles={[
            { f: 0, x: 1096, y: 330, z: 1.45 },
            { f: p(1) - 10, x: 1096, y: 420, z: 1.5 },
            { f: p(1) + 20, x: 1096, y: 700, z: 1.4 },
            { f: p(2), x: 1096, y: 1150, z: 1.3 },
          ]}
          curseur={[
            { f: p(1), x: 1300, y: 900 },
            { f: p(1) + 30, x: 1000, y: 650 },
            { f: p(1) + 70, x: 1000, y: 650 },
            { f: p(1) + 100, x: 1560, y: 650 },
          ]}
          clics={[p(1) + 34, p(1) + 104]}
          surlignages={[
            { de: 20, a: p(1), x: 521, y: 290, l: 1150, h: 240, couleur: C.bleu },
            { de: p(1) + 30, a: p(2), x: 521, y: 590, l: 570, h: 100 },
            { de: p(1) + 100, a: p(2), x: 1100, y: 590, l: 572, h: 100 },
          ]}
        />
      </Plan>

      {/* 2. Vraie génération : résumé d'un compte rendu fictif, puis brouillon de rapport. */}
      <Plan de={p(2) - 8} a={milieuIa}>
        <Ecran
          nom="admin-ia-resume"
          adresse="communautes-plus.vercel.app/evenements"
          {...CADRE}
          cles={[
            { f: p(2) - 8, x: 860, y: 1300, z: 1.45 },
            { f: milieuIa, x: 860, y: 2050, z: 1.45 },
          ]}
        />
      </Plan>
      <Plan de={milieuIa} a={p(3) - 8}>
        <Ecran nom="admin-ia-rapport" adresse="communautes-plus.vercel.app/rapports" {...CADRE} cles={[{ f: milieuIa, x: 1096, y: 4620, z: 1.4 }, { f: p(3), x: 1096, y: 4950, z: 1.4 }]} />
      </Plan>

      {/* 3. Ce qui est envoyé, et l'avertissement : une proposition à relire. */}
      <Plan de={p(3) - 8} a={p(5) - 8}>
        <Ecran
          nom="admin-ia-resume"
          adresse="communautes-plus.vercel.app/evenements"
          {...CADRE}
          cles={[
            { f: p(3) - 8, x: 860, y: IA.panneau + 100, z: 1.5 },
            { f: p(4) - 10, x: 860, y: IA.panneau + 120, z: 1.55 },
            { f: p(4) + 20, x: 860, y: IA.panneau + 230, z: 1.6 },
          ]}
          surlignages={[
            { de: p(3) + 6, a: p(4), x: 545, y: 1575, l: 625, h: 60, couleur: C.bleu },
            { de: p(4) + 6, a: p(5), x: 820, y: 1522, l: 140, h: 30, couleur: C.terre },
            { de: p(4) + 20, a: p(5), x: 545, y: 1708, l: 625, h: 62, couleur: C.terre },
          ]}
        />
        <Badge texte="Jamais de convention, aucun nom de personne" icone="✓" de={p(3) + 20} a={p(4)} x={360} y={780} couleur={C.bleu} />
        <Badge texte="Une proposition, à relire avant usage" icone="!" de={p(4) + 20} x={360} y={780} couleur={C.terre} />
      </Plan>

      <Plan de={p(5) - 8} a={fin} glisse={0}>
        <Perspective de={p(5)} />
      </Plan>
      {frame < p(5) - 8 && <Mention />}
    </FondClair>
  );
};
