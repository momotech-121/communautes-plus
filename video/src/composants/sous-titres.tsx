import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Mot, SceneCalee } from "../calage";
import { C, POLICE } from "../theme";

// Sous-titres au mot près. Chaque phrase est coupée en segments courts (une ligne, huit mots
// au plus, coupure de préférence après une ponctuation). Le mot prononcé s'allume, ceux à venir
// restent atténués. Les temps viennent de l'alignement forcé de la voix (voix-calage.json).

const MAX_MOTS = 8;
const CP = "COMMUNAUTÉS+";

type Segment = { mots: Mot[]; debut: number; fin: number };

/**
 * Met les mots affichés en face des temps de la voix. Le texte affiché ne diffère de la voix
 * que pour « COMMUNAUTÉS+ » (dit « Communautés plus », deux mots) et pour les nombres écrits
 * en lettres, qui gardent le même nombre de mots.
 */
function motsAffiches(texte: string, voix: Mot[]): Mot[] {
  const r: Mot[] = [];
  let j = 0;
  for (const m of texte.split(/\s+/).filter(Boolean)) {
    const pas = m.includes(CP) ? 2 : 1;
    const a = voix[Math.min(j, voix.length - 1)]!;
    const b = voix[Math.min(j + pas - 1, voix.length - 1)]!;
    r.push({ m, d: a.d, f: b.f });
    j += pas;
  }
  return r;
}

function decouper(mots: Mot[]): Segment[] {
  const segments: Segment[] = [];
  let courant: Mot[] = [];
  mots.forEach((m, i) => {
    courant.push(m);
    const reste = mots.length - i - 1;
    const ponctuation = /[,.:;!?]$/.test(m.m) && courant.length >= 3;
    // Coupure sur la ponctuation ou à huit mots, sans laisser un dernier segment de un ou deux mots.
    if (reste >= 3 && (courant.length >= MAX_MOTS || ponctuation)) {
      segments.push({ mots: courant, debut: courant[0]!.d, fin: m.f });
      courant = [];
    }
  });
  if (courant.length) segments.push({ mots: courant, debut: courant[0]!.d, fin: courant[courant.length - 1]!.f });
  return segments;
}

export const SousTitres: React.FC<{ scene: SceneCalee }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - scene.debutVoix;

  const tous = scene.voix.phrases.flatMap((p, i) => (p.mots?.length ? decouper(motsAffiches(scene.phrases[i]!.texte, p.mots)) : []));
  // Un segment reste affiché jusqu'au suivant, ou 0,6 s après son dernier mot s'il y a une pause.
  const fin = (i: number) => Math.min(tous[i + 1]?.debut ?? Infinity, tous[i]!.fin + 0.6);
  const k = tous.findIndex((s, i) => t >= s.debut - 0.1 && t < fin(i));
  if (k < 0) return null;
  const s = tous[k]!;
  // Fondu seulement à l'entrée après un silence et à la sortie avant un silence ; entre deux segments
  // qui s'enchaînent, seul le texte change.
  const apresSilence = k === 0 || fin(k - 1) < s.debut - 0.1;
  const avantSilence = fin(k) < (tous[k + 1]?.debut ?? Infinity);
  const entree = apresSilence ? interpolate(t, [s.debut - 0.1, s.debut + 0.05], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const sortie = avantSilence ? interpolate(t, [fin(k) - 0.15, fin(k)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;

  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", pointerEvents: "none", opacity: Math.min(entree, sortie) }}>
      <div
        style={{
          padding: "10px 26px 12px",
          borderRadius: 12,
          background: "rgba(11,20,40,0.74)",
          fontFamily: POLICE,
          fontWeight: 600,
          fontSize: 40,
          lineHeight: 1.25,
          whiteSpace: "nowrap",
        }}
      >
        {s.mots.map((m, i) => {
          const dit = t >= m.d - 0.03;
          const actif = dit && t < m.f + 0.05;
          return (
            <span key={i} style={{ color: actif ? C.vertLumineux : C.blanc, opacity: dit ? 1 : 0.5 }}>
              {m.m}
              {i < s.mots.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};
