import { z } from "zod";
import { ROLES } from "@/lib/constantes";

export const LONGUEUR_MIN_MDP = 12;

const email = z
  .string({ error: "Adresse e-mail requise." })
  .trim()
  .toLowerCase()
  .max(254, "Adresse e-mail trop longue.")
  .pipe(z.email({ error: "Adresse e-mail invalide." }));

export const schemaConnexion = z.object({
  email,
  motDePasse: z.string({ error: "Mot de passe requis." }).min(1, "Mot de passe requis.").max(128, "Mot de passe trop long."),
});

// Bases de mots de passe les plus essayées par les attaquants, et mots propres au projet.
// On compare après avoir retiré chiffres et symboles : « Azerty2026!! » se ramène à « azerty ».
const BASES_TROP_COURANTES = new Set([
  "password", "motdepasse", "azerty", "qwerty", "azertyuiop", "qwertyuiop", "abcdef", "abcdefgh", "abc",
  "bonjour", "soleil", "admin", "administrateur", "welcome", "bienvenue", "letmein", "iloveyou", "jetaime",
  "communaute", "communautes", "communautesplus", "institut", "institutfrancais", "ift", "togo", "lome",
  "responsable", "demo", "demoift", "secret", "changeme", "test", "user", "utilisateur",
]);

function normaliser(v: string) {
  return v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Faiblesse d'un nouveau mot de passe au-delà de la longueur : base trop courante, caractère répété,
 * suite de chiffres, ou partie de l'adresse e-mail. Renvoie le message à afficher, ou null.
 */
export function faiblesseMotDePasse(mdp: string, email?: string): string | null {
  const n = normaliser(mdp);
  const lettres = n.replace(/[^a-z]/g, "");
  if (BASES_TROP_COURANTES.has(lettres) || lettres.length === 0) return "Mot de passe trop courant : choisir une phrase ou une suite de mots moins prévisible.";
  if (/^(.)\1+$/.test(n) || /(.)\1{5,}/.test(n)) return "Évitez de répéter le même caractère.";
  if (/0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321/.test(n) && lettres.length < 6) {
    return "Évitez les suites de chiffres.";
  }
  const local = email ? normaliser(email.split("@")[0] ?? "").replace(/[^a-z0-9]/g, "") : "";
  if (local.length >= 4 && n.replace(/[^a-z0-9]/g, "").includes(local)) return "Le mot de passe ne doit pas contenir votre adresse e-mail.";
  return null;
}

export const schemaNouveauMotDePasse = z
  .object({
    actuel: z.string().min(1, "Saisir le mot de passe actuel.").max(128),
    nouveau: z
      .string()
      .min(LONGUEUR_MIN_MDP, `Au moins ${LONGUEUR_MIN_MDP} caractères.`)
      .max(128, "128 caractères au maximum.")
      .regex(/[a-zA-Z]/, "Au moins une lettre.")
      .regex(/[0-9]/, "Au moins un chiffre."),
    confirmation: z.string(),
  })
  .refine((v) => v.nouveau === v.confirmation, { path: ["confirmation"], message: "Les deux saisies ne correspondent pas." })
  .refine((v) => v.nouveau !== v.actuel, { path: ["nouveau"], message: "Choisir un mot de passe différent de l'actuel." })
  .superRefine((v, ctx) => {
    const faiblesse = faiblesseMotDePasse(v.nouveau);
    if (faiblesse) ctx.addIssue({ code: "custom", path: ["nouveau"], message: faiblesse });
  });

export const schemaNouvelUtilisateur = z
  .object({
    nom: z.string().trim().min(2, "Nom trop court.").max(120, "Nom trop long."),
    email,
    role: z.enum(ROLES, { error: "Rôle inconnu." }),
    communauteIds: z.array(z.uuid({ error: "Communauté invalide." })).max(20).default([]),
  })
  .refine((v) => v.role === "responsable" || v.communauteIds.length === 0, {
    path: ["communauteIds"],
    message: "Seul un responsable est rattaché à des communautés.",
  });

export const schemaUuid = z.uuid({ error: "Identifiant invalide." });
