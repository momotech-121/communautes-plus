"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Bande horizontale défilante (au doigt, à la molette ou avec les flèches), pour une
 * série de cartes. Les flèches se désactivent aux extrémités.
 */
export function Carrousel({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  const piste = useRef<HTMLUListElement>(null);
  const [bords, setBords] = useState({ debut: true, fin: false });

  const mesurer = () => {
    const p = piste.current;
    if (!p) return;
    setBords({ debut: p.scrollLeft <= 4, fin: p.scrollLeft + p.clientWidth >= p.scrollWidth - 4 });
  };
  // Mesure aussi au premier affichage et à chaque redimensionnement : avec peu de cartes,
  // rien ne déborde et les deux flèches restent désactivées.
  useEffect(() => {
    const p = piste.current;
    if (!p) return;
    const obs = new ResizeObserver(() => mesurer());
    obs.observe(p);
    return () => obs.disconnect();
  }, []);
  const defiler = (sens: 1 | -1) => {
    const p = piste.current;
    if (!p) return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    p.scrollBy({ left: sens * p.clientWidth * 0.85, behavior: reduit ? "auto" : "smooth" });
  };

  return (
    <div className="relative">
      <ul
        ref={piste}
        onScroll={mesurer}
        aria-label={libelle}
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto scroll-smooth px-5 pb-4 [scrollbar-width:none] [&>li]:w-[78%] [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-[45%] lg:[&>li]:w-[31%]"
      >
        {children}
      </ul>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={() => defiler(-1)} disabled={bords.debut} className="btn btn-secondaire size-11 p-0 disabled:opacity-40" aria-label="Voir les précédents">
          <span aria-hidden>←</span>
        </button>
        <button type="button" onClick={() => defiler(1)} disabled={bords.fin} className="btn btn-secondaire size-11 p-0 disabled:opacity-40" aria-label="Voir les suivants">
          <span aria-hidden>→</span>
        </button>
      </div>
    </div>
  );
}
