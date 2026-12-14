import { randomInt } from "node:crypto";

// Sans caractères ambigus (0/O, 1/l/I) pour être dicté ou recopié sans erreur.
const LETTRES = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const CHIFFRES = "23456789";
const ALPHABET = LETTRES + CHIFFRES;

/** 16 caractères tirés au hasard cryptographique, au moins une lettre et un chiffre. */
export function genererMotDePasseTemporaire(longueur = 16): string {
  for (;;) {
    let mdp = "";
    for (let i = 0; i < longueur; i++) mdp += ALPHABET[randomInt(ALPHABET.length)];
    if (/[0-9]/.test(mdp) && /[a-zA-Z]/.test(mdp)) return mdp;
  }
}
