import Image, { type StaticImageData } from "next/image";
import logoBlanc from "@/assets/ift/logo-ift-blanc.png";
import batiment from "@/assets/ift/batiment.jpg";
import conference from "@/assets/ift/conference.jpg";
import entree from "@/assets/ift/entree.jpg";
import mediatheque from "@/assets/ift/mediatheque.jpg";
import scene from "@/assets/ift/scene.jpg";

// Logo et photos de l'Institut français du Togo, fournis par l'équipe pour ce prototype.
// Les fichiers sont servis par le site lui-même (optimisés par next/image) : aucune requête externe.

/** Logo de l'Institut. « clair » : lettres blanches, pour un fond sombre ; « sombre » : lettres noires. */
export function LogoInstitut({ ton = "sombre", className = "h-9" }: { ton?: "clair" | "sombre"; className?: string }) {
  return (
    <Image
      src={logoBlanc}
      alt="Institut français du Togo"
      className={`w-auto ${ton === "sombre" ? "brightness-0" : ""} ${className}`}
      sizes="160px"
      priority
    />
  );
}

export type Photo = { src: StaticImageData; alt: string };

export const PHOTOS = {
  batiment: { src: batiment, alt: "Le bâtiment de l'Institut français du Togo, briques et jardin, à Lomé" },
  entree: { src: entree, alt: "L'entrée de l'Institut français du Togo et ses bornes peintes" },
  mediatheque: { src: mediatheque, alt: "La médiathèque de l'Institut français du Togo" },
  scene: { src: scene, alt: "La scène extérieure de l'Institut français du Togo" },
  conference: { src: conference, alt: "Une salle comble pendant une conférence" },
} satisfies Record<string, Photo>;

/** Photo de l'Institut en plein cadre de son conteneur (qui fixe la taille et l'arrondi). */
export function PhotoInstitut({
  photo,
  className = "",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  decorative = false,
}: {
  photo: Photo;
  className?: string;
  sizes?: string;
  priority?: boolean;
  decorative?: boolean;
}) {
  return (
    <Image
      src={photo.src}
      alt={decorative ? "" : photo.alt}
      placeholder="blur"
      sizes={sizes}
      priority={priority}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
