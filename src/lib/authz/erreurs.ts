// Erreurs d'accès, traduites en réponses HTTP par les routes et les actions serveur.
// Choix : une ressource d'une autre communauté est "introuvable" (404) et non "interdite" (403),
// pour ne pas confirmer qu'un identifiant existe à quelqu'un qui n'a pas le droit de le savoir.

export type CodeAcces = "non_authentifie" | "interdit" | "introuvable";

const STATUT_HTTP: Record<CodeAcces, 401 | 403 | 404> = {
  non_authentifie: 401,
  interdit: 403,
  introuvable: 404,
};

export class ErreurAcces extends Error {
  readonly code: CodeAcces;
  readonly statutHttp: 401 | 403 | 404;

  constructor(code: CodeAcces, message: string) {
    super(message);
    this.name = "ErreurAcces";
    this.code = code;
    this.statutHttp = STATUT_HTTP[code];
  }
}

export const nonAuthentifie = () => new ErreurAcces("non_authentifie", "Connexion requise.");
export const interdit = () => new ErreurAcces("interdit", "Vous n'avez pas les droits pour cette action.");
export const introuvable = () => new ErreurAcces("introuvable", "Ressource introuvable.");
