import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { scene } from "../calage";
import { FondSombre, Photo } from "../composants/fond";
import { borne, douce, entree, phrase } from "../composants/outils";
import { TitreCinetique } from "../composants/texte";
import { C, POLICE } from "../theme";

const S = scene("probleme");

// Les supports dispersés du suivi actuel. Chaque fragment apparaît avec la phrase qui le nomme.
type Fragment = { titre: string; detail: string; couleur: string; x: number; y: number; r: number; phrase: number };
const FRAGMENTS: Fragment[] = [
  { titre: "Carnet de contacts", detail: "numéros notés à la main", couleur: C.bleuClair, x: 230, y: 250, r: -6, phrase: 1 },
  { titre: "Messagerie", detail: "groupes et messages perdus", couleur: C.vertLumineux, x: 1330, y: 210, r: 5, phrase: 1 },
  { titre: "compte-rendu_v3.pdf", detail: "pièce jointe d'un courriel", couleur: C.terreClaire, x: 300, y: 600, r: 4, phrase: 2 },
  { titre: "Historique", detail: "événements 2024 : ?", couleur: C.bleuClair, x: 820, y: 690, r: -3, phrase: 2 },
  { titre: "Convention papier", detail: "échéance : à retrouver", couleur: C.terreClaire, x: 1360, y: 560, r: -5, phrase: 3 },
];

const Carte: React.FC<{ f: Fragment; frame: number }> = ({ f, frame }) => {
  const de = phrase(S, f.phrase) + FRAGMENTS.filter((g) => g.phrase === f.phrase).indexOf(f) * 12;
  const p = entree(frame, de, 24);
  const flotte = Math.sin((frame + random(f.titre) * 200) / 40) * 8;
  // Au moment du bilan, tout se resserre en une pile désordonnée au centre.
  const bilan = phrase(S, 4);
  const pile = interpolate(frame, [bilan, bilan + 36], [0, 1], { ...borne, easing: douce });
  const x = f.x + (760 - f.x) * pile + (random(`${f.titre}dx`) - 0.5) * 120 * pile;
  const y = f.y + (420 - f.y) * pile + (random(`${f.titre}dy`) - 0.5) * 90 * pile + flotte * (1 - pile);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 400,
        padding: "26px 30px",
        borderRadius: 20,
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.16)",
        borderLeft: `6px solid ${f.couleur}`,
        backdropFilter: "blur(6px)",
        fontFamily: POLICE,
        color: C.blanc,
        opacity: p,
        rotate: `${f.r * (1 + pile * 2)}deg`,
        scale: String(interpolate(p, [0, 1], [0.85, 1])),
      }}
    >
      <div style={{ fontSize: 34, fontWeight: 700 }}>{f.titre}</div>
      <div style={{ fontSize: 26, marginTop: 6, color: "rgba(255,255,255,0.7)" }}>{f.detail}</div>
    </div>
  );
};

export const Probleme: React.FC = () => {
  const frame = useCurrentFrame();
  const bilan = phrase(S, 4);
  const titre = 1 - entree(frame, phrase(S, 1) - 6, 16);
  return (
    <FondSombre halo={C.terre}>
      <Photo nom="mediatheque" de={0} opacite={0.16} fondu={30} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: titre }}>
        <TitreCinetique texte="Un suivi éparpillé" debut={phrase(S, 0)} taille={120} accent={["éparpillé"]} couleurAccent={C.terreClaire} />
      </AbsoluteFill>
      {FRAGMENTS.map((f) => (
        <Carte key={f.titre} f={f} frame={frame} />
      ))}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 190 }}>
        <div style={{ opacity: entree(frame, bilan + 30, 20), fontFamily: POLICE, fontSize: 48, fontWeight: 700, color: C.terreClaire }}>
          Bilan annuel : tout reconstituer à la main
        </div>
      </AbsoluteFill>
    </FondSombre>
  );
};
