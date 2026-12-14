// Nettoyage des métadonnées avant écriture dans le journal d'audit.
// Le cahier des charges interdit d'y consigner mots de passe, jetons, contenu de convention
// ou données personnelles inutiles : on retire par sécurité tout ce qui y ressemble.

const CLES_INTERDITES = /pass|mdp|secret|token|jeton|cookie|authorization|api[_-]?key|storage[_-]?key|notes?|contenu|content|file|fichier/i;
const LONGUEUR_MAX = 200;

export type Metadonnees = Record<string, unknown>;

export function nettoyerMetadonnees(entree: unknown, profondeur = 0): unknown {
  if (entree === null || typeof entree === "number" || typeof entree === "boolean") return entree;
  if (typeof entree === "string") return entree.length > LONGUEUR_MAX ? `${entree.slice(0, LONGUEUR_MAX)}…` : entree;
  if (profondeur >= 3) return "[omis]";
  if (Array.isArray(entree)) return entree.slice(0, 20).map((v) => nettoyerMetadonnees(v, profondeur + 1));
  if (typeof entree === "object") {
    const sortie: Metadonnees = {};
    for (const [cle, valeur] of Object.entries(entree as Metadonnees)) {
      if (CLES_INTERDITES.test(cle)) continue;
      sortie[cle] = nettoyerMetadonnees(valeur, profondeur + 1);
    }
    return sortie;
  }
  return undefined;
}
