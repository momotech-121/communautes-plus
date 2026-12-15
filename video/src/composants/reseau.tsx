import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import { C } from "../theme";

export type Noeud = { x: number; y: number; r?: number; couleur?: string; libelle?: string };

/** Réseau de nœuds générés de façon stable (même graine, même réseau). */
export function noeudsAleatoires(n: number, graine: string, zone = { x: 120, y: 120, l: 1680, h: 840 }): Noeud[] {
  return Array.from({ length: n }, (_, i) => ({
    x: zone.x + random(`${graine}-x-${i}`) * zone.l,
    y: zone.y + random(`${graine}-y-${i}`) * zone.h,
    r: 3 + random(`${graine}-r-${i}`) * 5,
    couleur: [C.bleuClair, C.vertLumineux, C.terreClaire][Math.floor(random(`${graine}-c-${i}`) * 3)],
  }));
}

/** Relie chaque nœud à ses deux plus proches voisins. */
export function liensProches(noeuds: Noeud[], k = 2): [number, number][] {
  const liens = new Set<string>();
  noeuds.forEach((a, i) => {
    noeuds
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 }))
      .filter((v) => v.j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, k)
      .forEach(({ j }) => liens.add([Math.min(i, j), Math.max(i, j)].join("-")));
  });
  return [...liens].map((s) => s.split("-").map(Number) as [number, number]);
}

/**
 * Réseau animé : les nœuds s'allument l'un après l'autre à partir de `debut`,
 * puis les liens se tracent ; des impulsions lumineuses circulent ensuite.
 */
export const Reseau: React.FC<{
  noeuds: Noeud[];
  liens: [number, number][];
  debut?: number;
  cadence?: number;
  opacite?: number;
  impulsions?: boolean;
}> = ({ noeuds, liens, debut = 0, cadence = 3, opacite = 1, impulsions = true }) => {
  const frame = useCurrentFrame();
  const apparition = (i: number) =>
    interpolate(frame, [debut + i * cadence, debut + i * cadence + 18], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: opacite }}>
      <defs>
        <filter id="lueur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      {liens.map(([a, b], i) => {
        const p = apparition(Math.max(a, b) + 4);
        const A = noeuds[a]!;
        const B = noeuds[b]!;
        const longueur = Math.hypot(B.x - A.x, B.y - A.y);
        const t = ((frame - debut) / 70 + random(`imp-${i}`)) % 1;
        return (
          <g key={i}>
            <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="rgba(150,180,240,0.28)" strokeWidth={1.4} strokeDasharray={longueur} strokeDashoffset={longueur * (1 - p)} />
            {impulsions && p >= 1 && random(`actif-${i}`) > 0.45 && (
              <circle cx={A.x + (B.x - A.x) * t} cy={A.y + (B.y - A.y) * t} r={2.6} fill={C.vertLumineux} opacity={Math.sin(t * Math.PI) * 0.9} />
            )}
          </g>
        );
      })}
      {noeuds.map((n, i) => {
        const p = apparition(i);
        const pulse = 1 + Math.sin((frame - debut) / 12 + i) * 0.15;
        return (
          <g key={i} opacity={p}>
            <circle cx={n.x} cy={n.y} r={(n.r ?? 4) * 3 * pulse} fill={n.couleur ?? C.bleuClair} opacity={0.25} filter="url(#lueur)" />
            <circle cx={n.x} cy={n.y} r={(n.r ?? 4) * p} fill={n.couleur ?? C.bleuClair} />
          </g>
        );
      })}
    </svg>
  );
};
