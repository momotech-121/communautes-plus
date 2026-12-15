// Stockage privé des fichiers (pièces jointes, conventions). Aucune URL publique :
// on ne manipule que des clés, et chaque lecture passe par une route serveur qui
// vérifie l'autorisation avant de renvoyer le contenu.
export interface Stockage {
  deposer(cle: string, octets: Uint8Array, mime: string): Promise<void>;
  lire(cle: string): Promise<Uint8Array>;
  supprimer(cle: string): Promise<void>;
}

/** Clés générées par le serveur uniquement : préfixe, identifiants UUID, aucun « .. ». */
export const MOTIF_CLE = /^(evenements|conventions|communautes)\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

export function verifierCle(cle: string) {
  if (!MOTIF_CLE.test(cle)) throw new Error("Clé de stockage invalide");
}
