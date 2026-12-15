"use client";

export function BoutonImprimer() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primaire print:hidden">
      Imprimer
    </button>
  );
}
