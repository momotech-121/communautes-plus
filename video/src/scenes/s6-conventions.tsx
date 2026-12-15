import { useCurrentFrame, useVideoConfig } from "remotion";
import { scene } from "../calage";
import { Ecran } from "../composants/ecran";
import { FondClair } from "../composants/fond";
import { entree, phrase } from "../composants/outils";
import { Badge, CADRE, Plan } from "../composants/plans";
import { Mention, Role } from "../composants/texte";
import { C, POLICE } from "../theme";

const S = scene("conventions");

/** Cadenas dessiné, posé sur la page refusée au responsable. */
const Cadenas: React.FC<{ de: number }> = ({ de }) => {
  const frame = useCurrentFrame();
  const p = entree(frame, de, 16);
  const ferme = entree(frame, de + 14, 10);
  return (
    <div style={{ position: "absolute", left: 1290, top: 250, opacity: p, scale: String(0.7 + p * 0.3), display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
      <svg width={160} height={190} viewBox="0 0 160 190">
        <path d={`M40 ${92 - (1 - ferme) * 26} V62 a40 40 0 0 1 80 0 V92`} fill="none" stroke={C.alerte} strokeWidth={16} strokeLinecap="round" />
        <rect x={16} y={88} width={128} height={96} rx={20} fill={C.alerte} />
        <circle cx={80} cy={128} r={13} fill={C.blanc} />
        <rect x={74} y={132} width={12} height={28} rx={5} fill={C.blanc} />
      </svg>
      <div style={{ fontFamily: POLICE, fontWeight: 700, fontSize: 32, color: C.alerte, background: C.blanc, padding: "10px 22px", borderRadius: 12, boxShadow: "0 12px 30px rgba(8,16,36,0.2)" }}>
        Accès refusé par le serveur
      </div>
    </div>
  );
};

export const Conventions: React.FC = () => {
  const { durationInFrames: fin } = useVideoConfig();
  const p = (i: number) => phrase(S, i);
  return (
    <FondClair>
      {/* 1. La liste des conventions, espace confidentiel, puis la fiche et les seuils d'alerte. */}
      <Plan de={0} a={p(1) + 70}>
        <Ecran
          nom="admin-conventions-complet"
          adresse="communautes-plus.vercel.app/conventions"
          {...CADRE}
          cles={[
            { f: 0, x: 1096, y: 300, z: 1.5 },
            { f: p(1) - 10, x: 1096, y: 330, z: 1.55 },
            { f: p(1) + 40, x: 1000, y: 850, z: 1.4 },
          ]}
          surlignages={[{ de: 20, a: p(1) - 6, x: 521, y: 100, l: 330, h: 30, couleur: C.vert }]}
        />
      </Plan>
      <Plan de={p(1) + 70} a={p(2) - 8}>
        <Ecran nom="admin-convention-fiche-complete" adresse="communautes-plus.vercel.app/conventions" {...CADRE} cles={[{ f: p(1) + 70, x: 1096, y: 520, z: 1.3 }, { f: p(2), x: 1096, y: 640, z: 1.4 }]} />
      </Plan>
      <Plan de={p(2) - 8} a={p(3) - 8}>
        <Ecran
          nom="admin-conventions-complet"
          adresse="communautes-plus.vercel.app/conventions"
          {...CADRE}
          cles={[
            { f: p(2) - 8, x: 1200, y: 560, z: 1.5 },
            { f: p(3), x: 1350, y: 560, z: 1.75 },
          ]}
          curseur={[
            { f: p(2) - 8, x: 1000, y: 760 },
            { f: p(2) + 30, x: 1440, y: 560 },
            { f: p(2) + 70, x: 1440, y: 620 },
            { f: p(3), x: 1515, y: 665 },
          ]}
          surlignages={[{ de: p(2) + 10, a: p(3), x: 1350, y: 400, l: 322, h: 290, couleur: C.terre }]}
        />
      </Plan>

      {/* 2. Le responsable tente l'adresse exacte d'une convention : page introuvable. */}
      <Plan de={p(3) - 8} a={p(4) + 75}>
        <Ecran
          nom="responsable-convention-refusee"
          adresse="communautes-plus.vercel.app/conventions/6dc9010f-…"
          {...CADRE}
          cles={[
            { f: p(3) - 8, x: 960, y: 540, z: 1 },
            { f: p(3) + 40, x: 960, y: 540, z: 1 },
            { f: p(4) + 10, x: 1150, y: 560, z: 1.35 },
          ]}
          surlignages={[{ de: p(3) + 14, a: p(4), x: 16, y: 205, l: 245, h: 180, couleur: C.bleu }]}
        />
        <Role libelle="Responsable de communauté" couleur={C.vertVif} icone="R" style={{ position: "absolute", left: 250, top: 120 }} />
        <Cadenas de={p(4) + 6} />
      </Plan>

      {/* 3. La tentative apparaît au journal d'audit, côté Institut. */}
      <Plan de={p(4) + 75} a={fin}>
        <Ecran
          nom="admin-journal-apres-refus"
          adresse="communautes-plus.vercel.app/journal"
          {...CADRE}
          cles={[
            { f: p(4) + 75, x: 1096, y: 620, z: 1.25 },
            { f: p(5) - 10, x: 1096, y: 820, z: 1.45 },
          ]}
          surlignages={[
            { de: p(4) + 95, a: fin, x: 521, y: 466, l: 1150, h: 76, couleur: C.alerte },
            { de: p(4) + 110, a: fin, x: 521, y: 966, l: 1150, h: 50, couleur: C.alerte },
          ]}
        />
        <Badge texte="Chaque contrôle se fait sur le serveur" icone="✓" de={p(5) + 10} x={360} y={780} couleur={C.bleu} />
      </Plan>
      <Mention />
    </FondClair>
  );
};
