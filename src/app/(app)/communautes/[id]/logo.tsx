"use client";

import { useRef, useState, useTransition } from "react";
import { ActionConfirmee } from "@/components/action-confirmee";
import { Alerte } from "@/components/formulaire";
import { Monogramme } from "@/components/monogramme";
import { TAILLE_MAX_FICHIER } from "@/lib/fichiers";
import type { EtatAction } from "@/server/action";
import { actionDeposerLogo, actionRetirerLogo } from "../logo-actions";

const COTE_ENVOI = 1024;

/** Réduit l'image avant l'envoi, en PNG pour garder la transparence. Le serveur la réencode ensuite. */
async function reduire(fichier: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const ratio = Math.min(1, COTE_ENVOI / Math.max(bitmap.width, bitmap.height));
    if (ratio === 1 && fichier.size <= TAILLE_MAX_FICHIER) {
      bitmap.close();
      return fichier;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return (await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"))) ?? fichier;
  } catch {
    return fichier;
  }
}

type Props = { communauteId: string; nom: string; domaine?: string; logo: string | null };

/** Carte « Logo » de la fiche : aperçu, envoi d'un nouveau logo, retrait. */
export function GestionLogo({ communauteId, nom, domaine, logo }: Props) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const champ = useRef<HTMLInputElement>(null);

  function choisir(f: File | null) {
    setEtat(null);
    if (apercu) URL.revokeObjectURL(apercu);
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
  }

  const envoyer = () =>
    demarrer(async () => {
      if (!fichier) return;
      const image = await reduire(fichier);
      if (image.size > TAILLE_MAX_FICHIER) {
        setEtat({ ok: false, message: "Image trop lourde, même réduite : 4 Mo au maximum." });
        return;
      }
      const fd = new FormData();
      fd.set("fichier", image, "logo.png");
      const r = await actionDeposerLogo(communauteId, fd);
      setEtat(r);
      if (r?.ok) {
        choisir(null);
        if (champ.current) champ.current.value = "";
      }
    });

  return (
    <section className="carte flex flex-col gap-4 p-6" aria-labelledby="titre-logo">
      <div>
        <h2 id="titre-logo" className="surtitre text-gris">
          Logo
        </h2>
        <p className="mt-2 text-sm text-gris">
          Affiché partout où la communauté apparaît, dans l&apos;espace de travail et sur le portail public. Sans logo, ses
          initiales sont utilisées.
        </p>
      </div>

      <div className="flex items-center gap-4">
        {apercu ? (
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-bleu bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local avant envoi */}
            <img src={apercu} alt="Aperçu du nouveau logo" className="size-full object-contain" />
          </span>
        ) : (
          <Monogramme nom={nom} domaine={domaine} logo={logo} />
        )}
        <p className="text-sm">{apercu ? "Aperçu du nouveau logo, pas encore enregistré." : logo ? "Logo actuel." : "Pas de logo : initiales affichées."}</p>
      </div>

      <label className="flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed border-trait p-4 text-center hover:border-bleu has-focus-visible:outline-2 has-focus-visible:outline-[#0a76f6]">
        <input
          ref={champ}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => choisir(e.target.files?.[0] ?? null)}
        />
        <span className="font-semibold text-bleu">{fichier ? fichier.name : logo ? "Remplacer le logo" : "Choisir un logo"}</span>
        <span className="text-xs text-gris">PNG, JPEG ou WebP · un PNG à fond transparent rend le mieux</span>
      </label>

      <div className="flex flex-wrap gap-3">
        {fichier && (
          <button type="button" className="btn btn-primaire" disabled={enCours} aria-busy={enCours} onClick={envoyer}>
            {enCours ? "Envoi…" : "Enregistrer le logo"}
          </button>
        )}
        {fichier && (
          <button type="button" className="btn btn-secondaire" disabled={enCours} onClick={() => choisir(null)}>
            Annuler
          </button>
        )}
        {!fichier && logo && (
          <ActionConfirmee
            libelle="Retirer le logo"
            question="Retirer le logo ? Les initiales le remplaceront."
            confirmer="Retirer"
            variante="discret"
            action={() => actionRetirerLogo(communauteId)}
          />
        )}
      </div>

      {etat && <Alerte type={etat.ok ? "succes" : "erreur"}>{etat.message}</Alerte>}
    </section>
  );
}
