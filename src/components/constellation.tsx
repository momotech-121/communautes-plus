// Motif décoratif : des points reliés, comme des communautés qui se répondent.
// Généré de façon déterministe, sans script côté client.

function generateur(graine: number) {
  let a = graine;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

export function Constellation({ graine = 7, points = 46, className = "" }: { graine?: number; points?: number; className?: string }) {
  const hasard = generateur(graine);
  const pts = Array.from({ length: points }, () => ({
    x: 20 + hasard() * 560,
    y: 20 + hasard() * 560,
    r: 1.5 + hasard() * 3.5,
    d: (hasard() * 4).toFixed(2),
  }));
  const liens: [number, number][] = [];
  pts.forEach((p, i) => {
    pts.forEach((q, j) => {
      if (j <= i) return;
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      if (dist < 95) liens.push([i, j]);
    });
  });
  return (
    <svg viewBox="0 0 600 600" aria-hidden className={className}>
      <g stroke="currentColor" strokeOpacity="0.22" strokeWidth="1">
        {liens.map(([i, j]) => (
          <line key={`${i}-${j}`} x1={pts[i]!.x} y1={pts[i]!.y} x2={pts[j]!.x} y2={pts[j]!.y} />
        ))}
      </g>
      <g fill="currentColor">
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={p.r}
            style={{ animation: `pulsation 4s ease-in-out ${p.d}s infinite` }}
          />
        ))}
      </g>
      <circle cx={pts[3]!.x} cy={pts[3]!.y} r="7" fill="var(--color-rouge)" />
    </svg>
  );
}
