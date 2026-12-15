import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { scene } from "../calage";
import { Ecran } from "../composants/ecran";
import { FondClair } from "../composants/fond";
import { borne, douce, entree, phrase } from "../composants/outils";
import { Badge, CADRE, Plan } from "../composants/plans";
import { Mention, Role } from "../composants/texte";
import { C, POLICE } from "../theme";

const S = scene("parcours");

const ESPACES = [
  { role: "Administrateur", detail: "pilote tout le réseau", capture: "admin-tableau-de-bord", couleur: C.bleu, icone: "A", phrase: 1 },
  { role: "Responsable", detail: "sa ou ses communautés", capture: "responsable-tableau-de-bord", couleur: C.vertVif, icone: "R", phrase: 2 },
  { role: "Public", detail: "sans compte", capture: "public-accueil", couleur: C.terre, icone: "P", phrase: 3 },
];

/** Les trois espaces côte à côte ; celui dont parle la voix s'avance. */
const TroisEspaces: React.FC = () => {
  const frame = useCurrentFrame();
  const actif = ESPACES.findLastIndex((e) => frame >= phrase(S, e.phrase) - 6);
  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 46, paddingBottom: 120 }}>
      {ESPACES.map((e, i) => {
        const p = entree(frame, 8 + i * 10, 24);
        const mis = interpolate(actif === i ? 1 : 0, [0, 1], [0, 1], { ...borne, easing: douce });
        const attenue = actif >= 0 && actif !== i ? 0.45 : 1;
        return (
          <div key={e.role} style={{ display: "flex", flexDirection: "column", gap: 22, alignItems: "center", opacity: p * attenue, translate: `0px ${(1 - p) * 60 - mis * 20}px`, scale: String(1 + mis * 0.06) }}>
            <Role libelle={e.role} couleur={e.couleur} icone={e.icone} />
            <div style={{ width: 520, height: 292, borderRadius: 16, overflow: "hidden", boxShadow: `0 30px 70px rgba(8,16,36,${0.18 + mis * 0.2})`, outline: mis ? `4px solid ${e.couleur}` : "none" }}>
              <Img src={staticFile(`captures/${e.capture}.png`)} style={{ width: 520, height: 292, objectFit: "cover", objectPosition: "top" }} />
            </div>
            <div style={{ fontFamily: POLICE, fontSize: 30, color: C.gris, fontWeight: 500 }}>{e.detail}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const Parcours: React.FC = () => {
  const { durationInFrames: fin } = useVideoConfig();
  const p = (i: number) => phrase(S, i);
  const evenement = Math.round(p(5) + (fin - p(5)) * 0.45);
  return (
    <FondClair>
      <Plan de={0} a={p(3) + 40} glisse={0}>
        <TroisEspaces />
      </Plan>

      {/* L'espace public : agenda, lieux, archives et annuaire, ce que les communautés publient. */}
      <Plan de={p(3) + 40} a={p(5) - 8}>
        <Ecran
          nom="public-accueil-complet"
          adresse="communautes-plus.vercel.app/public"
          {...CADRE}
          cles={[
            { f: p(3) + 40, x: 960, y: 520, z: 1 },
            { f: p(4) - 10, x: 960, y: 1300, z: 1.05 },
            { f: p(4) + 40, x: 960, y: 2500, z: 1.05 },
            { f: p(5) - 8, x: 960, y: 3750, z: 1.05 },
          ]}
        />
        <Badge texte="Uniquement ce qui est publié" icone="✓" de={p(4) + 10} x={360} y={780} couleur={C.vertVif} />
      </Plan>

      {/* Inscription à un rendez-vous, puis l'affiche du code QR de présence. */}
      <Plan de={p(5) - 8} a={evenement}>
        <Ecran
          nom="public-evenement"
          adresse="communautes-plus.vercel.app/public/evenements"
          {...CADRE}
          cles={[
            { f: p(5) - 8, x: 960, y: 520, z: 1.2 },
            { f: evenement, x: 960, y: 900, z: 1.35 },
          ]}
        />
      </Plan>
      <Plan de={evenement} a={fin}>
        <Ecran
          nom="affiche-presence"
          adresse="communautes-plus.vercel.app/affiche-presence"
          {...CADRE}
          cles={[
            { f: evenement, x: 960, y: 540, z: 1 },
            { f: fin, x: 960, y: 470, z: 1.7 },
          ]}
        />
      </Plan>
      <Mention />
    </FondClair>
  );
};
