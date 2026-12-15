// Barres horizontales classées, une seule série et une seule couleur : la longueur porte la
// valeur, la couleur ne sert pas à distinguer les catégories. Valeur en bout de barre,
// détail secondaire (participants, part) en infobulle, et en texte masqué pour les lecteurs d'écran.

export type LigneBarre = { cle: string; libelle: string; valeur: number; detail?: string; href?: string };

const fmt = new Intl.NumberFormat("fr-FR");

export function BarresClassees({ titre, sousTitre, lignes, vide = "Aucune donnée sur la période." }: { titre: string; sousTitre?: string; lignes: LigneBarre[]; vide?: string }) {
  const max = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <figure className="flex flex-col gap-4">
      <figcaption>
        <span className="block font-bold">{titre}</span>
        {sousTitre && <span className="text-sm text-gris">{sousTitre}</span>}
      </figcaption>
      {lignes.length === 0 ? (
        <p className="py-6 text-sm text-gris">{vide}</p>
      ) : (
        <ol className="flex flex-col gap-2.5">
          {lignes.map((l) => {
            const contenu = (
              <>
                <span className="truncate text-sm">
                  {l.libelle}
                  <span className="sr-only"> : </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3.5 rounded-r-[4px] bg-bleu transition-colors group-hover:bg-terre group-focus-visible:bg-terre" style={{ width: `max(2px, ${(l.valeur / max) * 100}%)` }} aria-hidden />
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt.format(l.valeur)}</span>
                </span>
                {l.detail && <span className="sr-only">, {l.detail}</span>}
                {l.detail && (
                  <span aria-hidden className="pointer-events-none absolute left-1/3 top-full z-10 mt-1 hidden whitespace-nowrap bg-encre px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block group-focus-visible:block">
                    {l.detail}
                  </span>
                )}
              </>
            );
            const classes = "group relative grid grid-cols-[minmax(6rem,38%)_1fr] items-center gap-3 py-0.5 outline-none";
            return (
              <li key={l.cle}>
                {l.href ? (
                  <a href={l.href} className={`${classes} hover:text-bleu`}>
                    {contenu}
                  </a>
                ) : (
                  <div className={classes} tabIndex={l.detail ? 0 : undefined}>
                    {contenu}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </figure>
  );
}
