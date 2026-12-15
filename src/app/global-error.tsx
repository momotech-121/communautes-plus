"use client";

// Dernier recours, quand la mise en page racine elle-même a échoué. Cette page remplace
// tout le document et ne reçoit pas la feuille de style globale : styles en ligne, sobres.
export default function ErreurGlobale({ error, retry }: { error: unknown; retry: () => void }) {
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#14213d", background: "#f4f6fb" }}>
        <title>Incident | COMMUNAUTÉS+</title>
        <main style={{ maxWidth: 560, margin: "15vh auto 0", padding: "0 24px" }}>
          <p style={{ color: "#a51c1c", fontWeight: 700, fontSize: 14 }}>Incident</p>
          <h1 style={{ fontSize: 32, margin: "8px 0 12px" }}>Le portail ne répond pas correctement</h1>
          <p style={{ color: "#5a6479", lineHeight: 1.5 }}>
            Aucune donnée n&apos;est perdue. Réessayez dans un instant ; si le problème continue, transmettez l&apos;heure
            {reference ? ` et la référence ${reference}` : ""} à l&apos;équipe technique.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 16, padding: "10px 20px", border: 0, borderRadius: 8, background: "#3558a2", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}