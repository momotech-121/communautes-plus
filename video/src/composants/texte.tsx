import { Easing, interpolate, useCurrentFrame } from "remotion";
import { C, POLICE } from "../theme";

const SORTIE_DOUCE = Easing.bezier(0.16, 1, 0.3, 1);
const borne = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Titre dont les mots montent un à un, avec un léger flou qui se dissipe. */
export const TitreCinetique: React.FC<{
  texte: string;
  debut?: number;
  ecart?: number;
  taille?: number;
  couleur?: string;
  accent?: string[];
  couleurAccent?: string;
  fin?: number;
  style?: React.CSSProperties;
}> = ({ texte, debut = 0, ecart = 4, taille = 96, couleur = C.blanc, accent = [], couleurAccent = C.vertLumineux, fin, style }) => {
  const frame = useCurrentFrame();
  const sortie = fin === undefined ? 1 : interpolate(frame, [fin, fin + 14], [1, 0], borne);
  return (
    <div style={{ fontFamily: POLICE, fontWeight: 700, fontSize: taille, lineHeight: 1.08, letterSpacing: "-0.02em", color: couleur, opacity: sortie, ...style }}>
      {texte.split(" ").map((mot, i) => {
        const p = interpolate(frame, [debut + i * ecart, debut + i * ecart + 22], [0, 1], { ...borne, easing: SORTIE_DOUCE });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              marginRight: "0.26em",
              opacity: p,
              translate: `0px ${(1 - p) * 0.45 * taille}px`,
              filter: `blur(${(1 - p) * 10}px)`,
              color: accent.includes(mot.replace(/[.,:;]/g, "")) ? couleurAccent : undefined,
            }}
          >
            {mot}
          </span>
        );
      })}
    </div>
  );
};

/** Petite étiquette en capitales espacées, au-dessus d'un titre. */
export const Surtitre: React.FC<{ texte: string; debut?: number; couleur?: string; style?: React.CSSProperties }> = ({ texte, debut = 0, couleur = C.vertLumineux, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [debut, debut + 18], [0, 1], { ...borne, easing: SORTIE_DOUCE });
  return (
    <div
      style={{
        fontFamily: POLICE,
        fontWeight: 700,
        fontSize: 26,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: couleur,
        opacity: p,
        translate: `${(1 - p) * -30}px 0px`,
        display: "flex",
        alignItems: "center",
        gap: 16,
        ...style,
      }}
    >
      <span style={{ width: 44 * p, height: 3, background: couleur, borderRadius: 2 }} />
      {texte}
    </div>
  );
};

/** Nombre qui défile jusqu'à sa valeur, sur la durée donnée. */
export const Compteur: React.FC<{ valeur: number; debut: number; duree?: number; style?: React.CSSProperties }> = ({ valeur, debut, duree = 40, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [debut, debut + duree], [0, 1], { ...borne, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  return <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>{Math.round(valeur * p).toLocaleString("fr-FR")}</span>;
};

/** Mention réglementaire discrète, en bas à gauche. */
export const Mention: React.FC<{ texte?: string; sombre?: boolean }> = ({ texte = "Données fictives de démonstration", sombre = false }) => (
  <div
    style={{
      position: "absolute",
      right: 60,
      top: 8,
      fontFamily: POLICE,
      fontSize: 20,
      fontWeight: 500,
      padding: "8px 16px",
      borderRadius: 999,
      color: sombre ? "rgba(255,255,255,0.8)" : C.gris,
      background: sombre ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.85)",
      border: `1px solid ${sombre ? "rgba(255,255,255,0.15)" : C.trait}`,
    }}
  >
    {texte}
  </div>
);

/** Pastille de rôle (Institut, Responsable, Public). */
export const Role: React.FC<{ libelle: string; couleur: string; icone: string; style?: React.CSSProperties }> = ({ libelle, couleur, icone, style }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 12,
      padding: "12px 24px 12px 14px",
      borderRadius: 999,
      background: C.blanc,
      boxShadow: "0 10px 30px rgba(8,16,36,0.18)",
      fontFamily: POLICE,
      fontWeight: 700,
      fontSize: 28,
      color: C.encre,
      ...style,
    }}
  >
    <span style={{ width: 44, height: 44, borderRadius: 22, background: couleur, color: C.blanc, display: "grid", placeItems: "center", fontSize: 22 }}>{icone}</span>
    {libelle}
  </div>
);
