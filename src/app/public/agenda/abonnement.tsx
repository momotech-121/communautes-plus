"use client";

import { useState } from "react";

/** S'abonner à l'agenda public : le calendrier de la personne se met à jour seul. */
export function AbonnementAgenda({ webcal, https }: { webcal: string; https: string }) {
  const [copie, setCopie] = useState(false);
  return (
    <div className="rounded-xl flex flex-wrap items-center gap-3 border-l-4 border-bleu bg-white p-4 text-sm">
      <span className="font-semibold">Recevoir l&apos;agenda dans votre calendrier :</span>
      <a href={webcal} className="btn btn-secondaire min-h-9 px-3">
        S&apos;abonner
      </a>
      <button
        type="button"
        className="lien"
        onClick={async () => {
          await navigator.clipboard.writeText(https);
          setCopie(true);
        }}
      >
        {copie ? "Adresse copiée" : "Copier l'adresse (Google Agenda, Outlook)"}
      </button>
      <span role="status" className="sr-only">
        {copie ? "Adresse du flux copiée" : ""}
      </span>
    </div>
  );
}
