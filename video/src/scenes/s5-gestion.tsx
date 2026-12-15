import { useVideoConfig } from "remotion";
import { scene } from "../calage";
import { Ecran } from "../composants/ecran";
import { FondClair } from "../composants/fond";
import { phrase } from "../composants/outils";
import { Badge, CADRE, Plan } from "../composants/plans";
import { Mention } from "../composants/texte";
import { C } from "../theme";

const S = scene("gestion");

export const Gestion: React.FC = () => {
  const { durationInFrames: fin } = useVideoConfig();
  const p = (i: number) => phrase(S, i);
  return (
    <FondClair>
      {/* 1. Création d'une communauté : formulaire rempli pour l'image, jamais envoyé. */}
      <Plan de={0} a={p(1) - 8}>
        <Ecran
          nom="admin-communaute-nouvelle-remplie"
          adresse="communautes-plus.vercel.app/communautes/nouvelle"
          {...CADRE}
          cles={[
            { f: 0, x: 960, y: 520, z: 1 },
            { f: p(0) + 20, x: 1098, y: 470, z: 1.55 },
            { f: p(0) + 90, x: 1098, y: 760, z: 1.55 },
            { f: p(1), x: 1098, y: 1250, z: 1.45 },
          ]}
          curseur={[
            { f: 0, x: 1300, y: 700 },
            { f: p(0) + 20, x: 930, y: 378 },
            { f: p(0) + 58, x: 1005, y: 602 },
            { f: p(0) + 95, x: 1050, y: 850 },
          ]}
          clics={[p(0) + 26, p(0) + 64]}
          surlignages={[
            { de: p(0) + 24, a: p(0) + 80, x: 744, y: 352, l: 708, h: 48 },
            { de: p(0) + 60, a: p(1), x: 744, y: 580, l: 708, h: 120 },
          ]}
        />
      </Plan>

      {/* 2. Attribution d'un responsable, puis la fiche complète de la communauté. */}
      <Plan de={p(1) - 8} a={p(3) - 8}>
        <Ecran
          nom="admin-communaute-fiche-complete"
          adresse="communautes-plus.vercel.app/communautes"
          {...CADRE}
          cles={[
            { f: p(1) - 8, x: 1460, y: 1560, z: 2 },
            { f: p(2) - 14, x: 1460, y: 1560, z: 2 },
            { f: p(2) + 16, x: 1095, y: 330, z: 1.4 },
            { f: p(2) + 70, x: 1095, y: 380, z: 1.45 },
            { f: p(3), x: 1095, y: 950, z: 1.3 },
          ]}
          curseur={[
            { f: p(1) - 8, x: 1330, y: 1520 },
            { f: p(1) + 22, x: 1592, y: 1616 },
            { f: p(2) + 20, x: 1592, y: 1616 },
            { f: p(2) + 60, x: 900, y: 380 },
            { f: p(3), x: 760, y: 900 },
          ]}
          clics={[p(1) + 28]}
          surlignages={[
            { de: p(1) + 10, a: p(2) - 10, x: 1245, y: 1420, l: 425, h: 240 },
            { de: p(2) + 30, a: p(3) - 10, x: 521, y: 307, l: 1150, h: 118 },
          ]}
        />
      </Plan>

      {/* 3. Le responsable déclare un événement, puis le bilan apparaît sur la fiche. */}
      <Plan de={p(3) - 8} a={p(4) - 8}>
        <Ecran
          nom="responsable-evenement-nouveau"
          adresse="communautes-plus.vercel.app/evenements/nouveau"
          {...CADRE}
          cles={[
            { f: p(3) - 8, x: 1096, y: 460, z: 1.35 },
            { f: p(4), x: 1096, y: 900, z: 1.35 },
          ]}
        />
      </Plan>
      <Plan de={p(4) - 8} a={fin}>
        <Ecran
          nom="admin-evenement-fiche-complete"
          adresse="communautes-plus.vercel.app/evenements"
          {...CADRE}
          cles={[
            { f: p(4) - 8, x: 1096, y: 540, z: 1.5 },
            { f: p(4) + 60, x: 1096, y: 900, z: 1.45 },
            { f: p(5) - 14, x: 1096, y: 1200, z: 1.4 },
            { f: p(5) + 14, x: 1096, y: 420, z: 1.5 },
          ]}
          curseur={[
            { f: p(4) - 8, x: 900, y: 700 },
            { f: p(4) + 30, x: 600, y: 540 },
            { f: p(4) + 80, x: 800, y: 1040 },
            { f: p(5) + 14, x: 800, y: 1040 },
            { f: p(5) + 40, x: 700, y: 160 },
          ]}
          surlignages={[
            { de: p(4) + 4, a: p(4) + 70, x: 520, y: 456, l: 760, h: 153 },
            { de: p(4) + 50, a: p(5) - 10, x: 520, y: 969, l: 676, h: 134 },
            { de: p(4) + 70, a: p(5) - 10, x: 520, y: 1130, l: 676, h: 343 },
            { de: p(5) + 20, a: fin, x: 659, y: 145, l: 64, h: 25, couleur: C.bleu },
            { de: p(5) + 26, a: fin, x: 1297, y: 456, l: 375, h: 153, couleur: C.bleu },
          ]}
        />
      </Plan>
      <Badge texte="Bilan validé : il rejoint les statistiques" icone="✓" de={p(5) + 40} x={340} y={790} couleur={C.bleu} />
      <Mention />
    </FondClair>
  );
};
