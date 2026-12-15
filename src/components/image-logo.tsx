"use client";

import { useState, type ReactNode } from "react";

/**
 * Image du logo dans un cadre blanc. Si l'image ne se charge pas (logo retiré entre-temps,
 * fiche hors de portée), les initiales passées en enfant prennent sa place.
 */
export function ImageLogo({ src, classe, children }: { src: string; classe: string; children: ReactNode }) {
  const [echec, setEchec] = useState(false);
  if (echec) return children;
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-trait bg-white p-1 ${classe}`}>
      {/* Image déjà réencodée et dimensionnée par le serveur : next/image n'apporterait rien. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-contain" onError={() => setEchec(true)} />
    </span>
  );
}
