"use client";

import { useId, useRef, useState } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte } from "@/components/formulaire";
import { TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import { actionDeposerMedia, actionSupprimerMedia } from "../../medias-actions";

type Media = { id: string; largeur: number; hauteur: number; legende: string };
type Props = { evenementId: string; titre: string; affiche: Media | null; photos: Media[]; gerer: boolean; publie: boolean; max: number };

const COTE_ENVOI = 2400;

/**
 * Réduit l'image dans le navigateur avant l'envoi : une photo de téléphone dépasse
 * souvent les 4 Mo acceptés. Le serveur la réencode de toute façon.
 */
async function reduire(fichier: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const ratio = Math.min(1, COTE_ENVOI / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    return blob ?? fichier;
  } catch {
    return fichier;
  }
}

function Envoi({ evenementId, type, multiple, libelle }: { evenementId: string; type: "affiche" | "photo"; multiple: boolean; libelle: string }) {
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [legende, setLegende] = useState("");
  const [accord, setAccord] = useState(false);
  const [progression, setProgression] = useState<string | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [succes, setSucces] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const idLegende = useId();
  const photo = type === "photo";

  async function envoyer() {
    setErreurs([]);
    setSucces(null);
    const echecs: string[] = [];
    let reussis = 0;
    for (const [i, f] of fichiers.entries()) {
      setProgression(`Envoi ${i + 1} sur ${fichiers.length}…`);
      const image = await reduire(f);
      if (image.size > TAILLE_MAX_FICHIER) {
        echecs.push(`${f.name} : trop lourde, même réduite.`);
        continue;
      }
      const fd = new FormData();
      fd.set("fichier", image, "image.jpg");
      fd.set("type", type);
      fd.set("legende", legende);
      if (accord) fd.set("consentement", "oui");
      const r = await actionDeposerMedia(evenementId, fd);
      if (r?.ok) reussis++;
      else echecs.push(`${f.name} : ${r?.message ?? "échec"}${r && !r.ok && r.champs ? ` ${Object.values(r.champs).join(" ")}` : ""}`);
    }
    setProgression(null);
    setErreurs(echecs);
    if (reussis > 0) setSucces(photo ? `${reussis} photo(s) ajoutée(s).` : "Affiche enregistrée.");
    setFichiers([]);
    setLegende("");
    if (champ.current) champ.current.value = "";
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed border-trait p-5 text-center hover:border-bleu has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6]">
        <input
          ref={champ}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          className="sr-only"
          onChange={(e) => setFichiers([...(e.target.files ?? [])])}
        />
        <span className="font-semibold text-bleu">
          {fichiers.length === 0 ? libelle : fichiers.length === 1 ? fichiers[0]!.name : `${fichiers.length} images choisies`}
        </span>
        <span className="text-xs text-gris">PNG, JPEG ou WebP · réduites automatiquement avant l&apos;envoi</span>
      </label>
      {fichiers.length > 0 && (
        <>
          {photo && (
            <>
              <div>
                <label htmlFor={idLegende} className="etiquette">
                  Légende <span className="aide">Facultative, appliquée aux photos choisies. Décrit l&apos;image pour les lecteurs d&apos;écran.</span>
                </label>
                <input id={idLegende} className="champ" maxLength={140} value={legende} onChange={(e) => setLegende(e.target.value)} />
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-bleu)]" />
                <span>Les personnes reconnaissables sur ces photos ont accepté d&apos;être photographiées et que les photos soient publiées.</span>
              </label>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondaire self-start"
            disabled={progression !== null || (photo && !accord)}
            aria-busy={progression !== null}
            onClick={envoyer}
          >
            {progression ?? (photo ? "Ajouter les photos" : "Enregistrer l'affiche")}
          </button>
        </>
      )}
      {succes && <Alerte type="succes">{succes}</Alerte>}
      {erreurs.length > 0 && (
        <Alerte type="erreur">
          {erreurs.map((e) => (
            <span key={e} className="block">
              {e}
            </span>
          ))}
        </Alerte>
      )}
    </div>
  );
}

function Retirer({ id, quoi }: { id: string; quoi: string }) {
  return <ActionConfirmee libelle="Retirer" question={`Retirer ${quoi} ?`} confirmer="Retirer" variante="discret" action={() => actionSupprimerMedia(id)} />;
}

export function GestionMedias({ evenementId, titre, affiche, photos, gerer, publie, max }: Props) {
  return (
    <section id="images" className="carte flex flex-col gap-5 p-6" aria-labelledby="titre-images">
      <div>
        <h2 id="titre-images" className="surtitre text-gris">
          Affiche et photos
        </h2>
        <p className="mt-2 text-sm text-gris">
          {publie
            ? "Visibles dans l'espace public, avec l'événement."
            : "Visibles dans l'espace public dès que l'événement sera publié."}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-bold">Affiche (facultative)</h3>
        {affiche ? (
          <div className="flex items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée */}
            <img src={`/api/medias/${affiche.id}?taille=vignette`} alt={`Affiche de ${titre}`} width={affiche.largeur} height={affiche.hauteur} className="h-40 w-auto border border-trait object-contain" />
            {gerer && <Retirer id={affiche.id} quoi="l'affiche" />}
          </div>
        ) : (
          <p className="text-sm text-gris">Pas d&apos;affiche.</p>
        )}
        {gerer && <Envoi evenementId={evenementId} type="affiche" multiple={false} libelle={affiche ? "Remplacer l'affiche" : "Choisir l'affiche"} />}
      </div>

      <div className="flex flex-col gap-3 border-t border-trait pt-5">
        <h3 className="text-sm font-bold">
          Photos de l&apos;événement ({photos.length}/{max})
        </h3>
        {photos.length === 0 ? (
          <p className="text-sm text-gris">Aucune photo. Elles forment l&apos;archive de l&apos;événement.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <li key={p.id} className="flex flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- image servie par la route contrôlée */}
                <img src={`/api/medias/${p.id}?taille=vignette`} alt={p.legende} width={p.largeur} height={p.hauteur} loading="lazy" className="aspect-square w-full bg-fond object-cover" />
                {gerer && <Retirer id={p.id} quoi="cette photo" />}
              </li>
            ))}
          </ul>
        )}
        {gerer && photos.length < max && <Envoi evenementId={evenementId} type="photo" multiple libelle="Choisir des photos" />}
      </div>
    </section>
  );
}
