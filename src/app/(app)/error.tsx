"use client";

export default function Erreur({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="carte apparition mx-auto mt-10 max-w-xl border-l-4 border-l-rouge p-8">
      <p className="surtitre text-rouge">Incident</p>
      <h1 className="titre-affiche mt-2 text-4xl">Quelque chose a coincé</h1>
      <p className="mt-3 text-gris">
        La page n&apos;a pas pu être chargée. Vos données ne sont pas perdues. Réessayez ; si le problème continue,
        signalez l&apos;heure à l&apos;équipe technique.
      </p>
      <button type="button" onClick={reset} className="btn btn-primaire mt-6">
        Réessayer
      </button>
    </div>
  );
}
