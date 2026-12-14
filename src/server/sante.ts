// Réponse de la sonde de disponibilité : la base répond ou non, rien de plus. Ni version,
// ni message d'erreur, ni hôte ne sortent, même en cas de panne.

const ENTETES = { "Cache-Control": "no-store" };

export async function etatSante(sonder: () => Promise<unknown>, delaiMs = 3000) {
  try {
    await Promise.race([sonder(), new Promise((_, rejeter) => setTimeout(() => rejeter(new Error("délai")), delaiMs))]);
    return Response.json({ statut: "ok" }, { headers: ENTETES });
  } catch {
    return Response.json({ statut: "indisponible" }, { status: 503, headers: ENTETES });
  }
}