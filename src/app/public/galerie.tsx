"use client";

import { useEffect, useRef, useState } from "react";

type Photo = { id: string; largeur: number; hauteur: number; legende: string };

const url = (id: string, vignette: boolean) => `/api/medias/${id}${vignette ? "?taille=vignette" : ""}`;

/** Grille de photos qui s'ouvre en visionneuse (clavier : flèches, Échap). */
export function Galerie({ photos, titre, colonnes = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" }: { photos: Photo[]; titre: string; colonnes?: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogue = useRef<HTMLDialogElement>(null);
  const courante = index === null ? null : photos[index];

  useEffect(() => {
    const d = dialogue.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);

  const aller = (pas: number) => setIndex((i) => (i === null ? i : (i + pas + photos.length) % photos.length));
  const libelle = (p: Photo, i: number) => p.legende || `${titre}, photo ${i + 1} sur ${photos.length}`;

  return (
    <>
      <ul className={`grid gap-2 ${colonnes}`}>
        {photos.map((p, i) => (
          <li key={p.id}>
            <button type="button" onClick={() => setIndex(i)} className="group block w-full overflow-hidden bg-fond" aria-label={`Agrandir : ${libelle(p, i)}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée */}
              <img
                src={url(p.id, true)}
                alt=""
                width={p.largeur}
                height={p.hauteur}
                loading="lazy"
                className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogue}
        aria-label={`Photos : ${titre}`}
        onClose={() => setIndex(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") aller(1);
          if (e.key === "ArrowLeft") aller(-1);
        }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-encre/90"
      >
        {courante && index !== null && (
          <figure className="flex max-h-[100dvh] w-[min(96vw,1200px)] flex-col items-center gap-3 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée */}
            <img src={url(courante.id, false)} alt={libelle(courante, index)} width={courante.largeur} height={courante.hauteur} className="max-h-[80dvh] w-auto object-contain" />
            <figcaption className="text-center text-sm text-white">
              {courante.legende && <span className="block">{courante.legende}</span>}
              <span className="text-white/70">
                {index + 1} / {photos.length}
              </span>
            </figcaption>
            <div className="flex gap-2">
              {photos.length > 1 && (
                <>
                  <button type="button" className="btn min-h-9 bg-white px-4 text-bleu" onClick={() => aller(-1)}>
                    Précédente
                  </button>
                  <button type="button" className="btn min-h-9 bg-white px-4 text-bleu" onClick={() => aller(1)}>
                    Suivante
                  </button>
                </>
              )}
              <button type="button" className="btn min-h-9 border border-white px-4 text-white" onClick={() => setIndex(null)} autoFocus>
                Fermer
              </button>
            </div>
          </figure>
        )}
      </dialog>
    </>
  );
}
