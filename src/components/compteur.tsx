"use client";

import { useEffect, useRef, useState } from "react";

const fmt = new Intl.NumberFormat("fr-FR");

/**
 * Nombre qui défile jusqu'à sa valeur quand il entre à l'écran. Le serveur rend la valeur
 * finale (lisible sans JavaScript et par les lecteurs d'écran) ; l'animation est sautée si
 * la personne a demandé moins d'animations.
 */
export function Compteur({ valeur, className = "" }: { valeur: number; className?: string }) {
  const [affiche, setAffiche] = useState(valeur);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || valeur <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let image = 0;
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (!entree?.isIntersecting) return;
        observateur.disconnect();
        const debut = performance.now();
        const duree = 1100;
        const pas = (t: number) => {
          const x = Math.min(1, (t - debut) / duree);
          setAffiche(Math.round(valeur * (1 - Math.pow(1 - x, 3))));
          if (x < 1) image = requestAnimationFrame(pas);
        };
        image = requestAnimationFrame(pas);
      },
      { threshold: 0.4 },
    );
    observateur.observe(el);
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(image);
    };
  }, [valeur]);

  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{fmt.format(affiche)}</span>
      <span className="sr-only">{fmt.format(valeur)}</span>
    </span>
  );
}
