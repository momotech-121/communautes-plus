"use client";

import { useState, type ReactNode } from "react";
import type { LogoAffiche } from "@/lib/logos";

/**
 * Logo dans un cadre blanc qui épouse sa forme : hauteur fixe, largeur donnée par les
 * proportions de l'image (le serveur a déjà rogné les marges vides). Quand ses dimensions
 * sont connues, elles sont données à l'image : le navigateur réserve sa place avant de la
 * recevoir et la page ne bouge pas au chargement. Si l'image ne se charge pas (logo retiré
 * entre-temps, fiche hors de portée), les initiales passées en enfant prennent sa place.
 */
export function ImageLogo({ logo, cadre, image, children }: { logo: LogoAffiche; cadre: string; image: string; children: ReactNode }) {
  const [echec, setEchec] = useState(false);
  if (echec) return children;
  return (
    <span aria-hidden className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-trait bg-white ${cadre}`}>
      {/* Image déjà réencodée et dimensionnée par le serveur : next/image n'apporterait rien. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo.src}
        alt=""
        width={logo.largeur ?? undefined}
        height={logo.hauteur ?? undefined}
        decoding="async"
        className={`h-full w-auto object-contain ${image}`}
        onError={() => setEchec(true)}
      />
    </span>
  );
}
