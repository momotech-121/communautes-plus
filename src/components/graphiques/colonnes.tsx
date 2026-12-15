// Histogramme en colonnes, une seule série : rendu serveur, sans bibliothèque ni JavaScript.
// Repères : colonnes de 24 px au plus, extrémité arrondie de 4 px, base carrée, grille en
// filet clair, valeur écrite seulement sur le maximum et la dernière colonne. Le détail
// passe par une infobulle (survol ou clavier) et par le tableau de données, toujours présent.

export type PointColonne = { cle: string; court: string; long: string; valeur: number };

const fmt = new Intl.NumberFormat("fr-FR");

/**
 * Haut de l'axe : 2, 4, 6, 8 ou 10 fois une puissance de dix, strictement au-dessus du
 * maximum pour laisser la place à son étiquette. Pair, donc la mi-hauteur reste entière.
 */
function maximumRond(v: number) {
  if (v < 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const k of [2, 4, 6, 8, 10]) if (k * p > v) return k * p;
  return 20 * p;
}

export function Colonnes({ titre, sousTitre, points, unite }: { titre: string; sousTitre?: string; points: PointColonne[]; unite: [string, string] }) {
  const max = Math.max(0, ...points.map((p) => p.valeur));
  const haut = maximumRond(max);
  const graduations = [haut, haut / 2, 0];
  const iMax = points.findIndex((p) => p.valeur === max && max > 0);
  const total = points.reduce((s, p) => s + p.valeur, 0);
  // Une étiquette d'abscisse sur deux (ou trois) quand les colonnes sont nombreuses.
  const pas = points.length > 16 ? 3 : points.length > 8 ? 2 : 1;
  const nom = (v: number) => `${fmt.format(v)} ${v > 1 ? unite[1] : unite[0]}`;

  return (
    <figure className="flex flex-col gap-4">
      <figcaption>
        <span className="block font-bold">{titre}</span>
        <span className="text-sm text-gris">{sousTitre ?? `${nom(total)} au total`}</span>
      </figcaption>

      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="relative h-44 w-8 text-right font-mono text-[11px] tabular-nums text-gris" aria-hidden>
          {graduations.map((g, i) => (
            <span key={g} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (graduations.length - 1)) * 100}%` }}>
              {fmt.format(g)}
            </span>
          ))}
        </div>
        <div className="relative h-44">
          {graduations.map((g, i) => (
            <span key={g} aria-hidden className="absolute inset-x-0 h-px bg-trait" style={{ top: `${(i / (graduations.length - 1)) * 100}%` }} />
          ))}
          <ol className="absolute inset-0 flex items-end gap-0.5" aria-label={titre}>
            {points.map((p, i) => {
              const h = haut ? (p.valeur / haut) * 100 : 0;
              const etiquette = p.valeur > 0 && (i === iMax || i === points.length - 1);
              return (
                <li key={p.cle} className="group relative flex h-full flex-1 items-end justify-center outline-none" tabIndex={0} aria-label={`${p.long} : ${nom(p.valeur)}`}>
                  {etiquette && (
                    <span aria-hidden className="absolute z-[1] -translate-y-full pb-1 text-xs font-semibold tabular-nums text-encre" style={{ bottom: `${h}%` }}>
                      {fmt.format(p.valeur)}
                    </span>
                  )}
                  <span
                    aria-hidden
                    className="block w-full max-w-6 rounded-t-[4px] bg-bleu transition-colors group-hover:bg-terre group-focus-visible:bg-terre"
                    style={{ height: p.valeur > 0 ? `max(2px, ${h}%)` : "0" }}
                  />
                  {/* Zone de survol pleine hauteur, plus large que la colonne elle-même. */}
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap bg-encre px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block group-focus-visible:block"
                  >
                    <span className="block first-letter:uppercase">{p.long}</span>
                    <span className="font-bold tabular-nums">{nom(p.valeur)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <span />
        <div className="mt-1.5 flex gap-0.5" aria-hidden>
          {points.map((p, i) => (
            <span key={p.cle} className="flex-1 truncate text-center text-[11px] text-gris">
              {i % pas === 0 ? p.court : ""}
            </span>
          ))}
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-bleu underline-offset-2 hover:underline">Voir les données</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="border-b border-trait text-gris">
              <th scope="col" className="py-1 font-medium">Période</th>
              <th scope="col" className="py-1 text-right font-medium">{unite[1].replace(/^./, (c) => c.toUpperCase())}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.cle} className="border-b border-trait/60">
                <td className="py-1 first-letter:uppercase">{p.long}</td>
                <td className="py-1 text-right tabular-nums">{fmt.format(p.valeur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
