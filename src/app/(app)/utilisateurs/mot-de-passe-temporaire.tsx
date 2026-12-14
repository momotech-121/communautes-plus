"use client";

import { useState } from "react";

// Affiché une seule fois : le mot de passe n'est conservé nulle part en clair.
export function MotDePasseTemporaire({ email, motDePasse }: { email?: string; motDePasse: string }) {
  const [copie, setCopie] = useState(false);
  async function copier() {
    try {
      await navigator.clipboard.writeText(motDePasse);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      setCopie(false);
    }
  }
  return (
    <div className="apparition border-2 border-bleu bg-bleu-voile p-5">
      <p className="surtitre text-bleu">Identifiants à transmettre</p>
      {email && (
        <p className="mt-3 text-sm">
          Identifiant : <span className="font-semibold">{email}</span>
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="bg-papier px-3 py-2 font-mono text-lg tracking-wider select-all">{motDePasse}</code>
        <button type="button" onClick={copier} className="btn btn-secondaire min-h-10">
          {copie ? "Copié" : "Copier"}
        </button>
      </div>
      <p className="mt-3 text-sm text-encre/80">
        Ce mot de passe ne sera plus affiché. Transmettez-le par un canal sûr : la personne devra le remplacer à sa
        première connexion.
      </p>
    </div>
  );
}
