// Squelette léger pendant le chargement d'une page : formes neutres, pas de texte factice.
export default function Chargement() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement…</span>
      <div className="flex flex-col gap-3">
        <div className="h-3 w-32 animate-pulse bg-trait" />
        <div className="h-12 w-72 max-w-full animate-pulse bg-trait" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="carte h-32 animate-pulse" style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
      <div className="carte h-72 animate-pulse" />
    </div>
  );
}
