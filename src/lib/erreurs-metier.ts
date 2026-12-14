// Erreur prévue par les règles métier (doublon, donnée incohérente...), affichable telle quelle.
// Les champs permettent de placer le message sous le bon champ du formulaire.
export class ErreurMetier extends Error {
  readonly champs: Record<string, string>;

  constructor(message: string, champs: Record<string, string> = {}) {
    super(message);
    this.name = "ErreurMetier";
    this.champs = champs;
  }
}
