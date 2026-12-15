import { scene } from "../calage";
import { Ecran } from "../composants/ecran";
import { FondClair } from "../composants/fond";
import { phrase } from "../composants/outils";
import { Badge, CADRE } from "../composants/plans";
import { Mention } from "../composants/texte";
import { C } from "../theme";

const S = scene("tableau");

// Coordonnées relevées sur la capture admin-tableau-de-bord-complet (pixels CSS de la page).
const KPI = { y: 628, h: 232 };
const CARTES = [521, 811, 1102, 1393];

export const Tableau: React.FC = () => {
  const p = (i: number) => phrase(S, i);
  return (
    <FondClair>
      <Ecran
        nom="admin-tableau-de-bord-complet"
        adresse="communautes-plus.vercel.app/tableau-de-bord"
        {...CADRE}
        cles={[
          { f: 0, x: 960, y: 520, z: 1 },
          { f: p(1) - 10, x: 1096, y: 420, z: 1.2 },
          { f: p(1) + 20, x: 1096, y: 744, z: 1.55 },
          { f: p(3) - 10, x: 1096, y: 744, z: 1.6 },
          { f: p(3) + 18, x: 1096, y: 1068, z: 1.5 },
          { f: p(4) - 6, x: 1096, y: 1080, z: 1.5 },
          { f: p(4) + 28, x: 1096, y: 1383, z: 1.3 },
          { f: p(5) - 30, x: 1096, y: 1700, z: 1.3 },
          { f: p(5) + 30, x: 960, y: 1250, z: 0.85 },
        ]}
        curseur={[
          { f: p(1), x: 1250, y: 1000 },
          { f: p(1) + 30, x: 640, y: 720 },
          { f: p(1) + 70, x: 930, y: 720 },
          { f: p(2) + 10, x: 1230, y: 720 },
          { f: p(3) + 25, x: 820, y: 992 },
          { f: p(3) + 50, x: 1400, y: 992 },
          { f: p(4) + 30, x: 900, y: 1340 },
          { f: p(5) - 20, x: 1300, y: 1700 },
        ]}
        surlignages={[
          { de: p(1) + 24, a: p(2) + 10, x: CARTES[0]!, y: KPI.y, l: 278, h: KPI.h },
          { de: p(1) + 50, a: p(2) + 10, x: CARTES[1]!, y: KPI.y, l: 278, h: KPI.h },
          { de: p(2), a: p(3), x: CARTES[2]!, y: KPI.y, l: 278, h: KPI.h },
          { de: p(3) + 20, a: p(4), x: 521, y: 959, l: 568, h: 66, couleur: C.alerte },
          { de: p(3) + 32, a: p(4), x: 1102, y: 959, l: 569, h: 66, couleur: C.alerte },
          { de: p(3) + 44, a: p(4), x: 1102, y: 1035, l: 569, h: 66, couleur: C.terre },
        ]}
      />
      <Badge texte="Calculé depuis la base de données, rien n'est saisi deux fois" icone="✓" de={p(5) + 20} x={360} y={800} />
      <Mention />
    </FondClair>
  );
};
