import { z } from "zod";
import { DOMAINES, STATUTS_COMMUNAUTE } from "@/lib/constantes";

export const RESEAUX = ["site", "facebook", "linkedin", "x", "github", "instagram"] as const;
export type Reseau = (typeof RESEAUX)[number];
export const LIBELLES_RESEAU: Record<Reseau, string> = {
  site: "Site web",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  x: "X",
  github: "GitHub",
  instagram: "Instagram",
};

const lienHttps = z
  .url({ error: "Adresse web invalide.", protocol: /^https$/ })
  .max(300, "Adresse trop longue.");

const facultatif = <T extends z.ZodType>(s: T) => s.nullable().optional();

export const champsCommunaute = {
  name: z.string().trim().min(2, "Nom trop court.").max(120, "120 caractères au maximum."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Identifiant trop court.")
    .max(60, "60 caractères au maximum.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lettres minuscules, chiffres et traits d'union uniquement."),
  description: z.string().trim().max(2000, "2000 caractères au maximum.").default(""),
  domains: z
    .array(z.enum(DOMAINES, { error: "Domaine inconnu." }))
    .min(1, "Choisir au moins un domaine.")
    .max(5, "Cinq domaines au maximum."),
  foundedOn: facultatif(
    z.iso
      .date({ error: "Date invalide." })
      .refine((d) => d <= new Date().toISOString().slice(0, 10), "La date ne peut pas être dans le futur."),
  ),
  location: facultatif(z.string().trim().max(120, "120 caractères au maximum.")),
  contactEmail: facultatif(z.string().trim().toLowerCase().pipe(z.email({ error: "Adresse e-mail invalide." }))),
  contactPhone: facultatif(
    z
      .string()
      .trim()
      .regex(/^\+?[0-9 ().]{6,20}$/, "Numéro invalide (chiffres, espaces, + en tête)."),
  ),
  socialLinks: z.partialRecord(z.enum(RESEAUX), lienHttps).default({}),
  status: z.enum(STATUTS_COMMUNAUTE, { error: "Statut inconnu." }),
  estimatedMembers: facultatif(
    z.coerce.number({ error: "Nombre invalide." }).int("Nombre entier attendu.").min(0, "Pas de valeur négative.").max(100000, "Valeur trop grande."),
  ),
};

export const schemaNouvelleCommunaute = z.object(champsCommunaute);
export type NouvelleCommunaute = z.infer<typeof schemaNouvelleCommunaute>;

/** Modification partielle : seuls les champs présents sont validés puis enregistrés. */
export const schemaModificationCommunaute = z.object(champsCommunaute).partial();
export type ModificationCommunaute = z.infer<typeof schemaModificationCommunaute>;

export const TAILLE_PAGE_COMMUNAUTES = 12;

/** Identifiant public dérivé du nom : « Données & IA Togo » donne « donnees-ia-togo ». */
export function slugDepuisNom(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

// Position sur la carte. Limitée au Togo (avec une petite marge) pour écarter une erreur de clic,
// arrondie à 4 décimales (une dizaine de mètres) : on situe un quartier, pas une adresse.
export const LIMITES_TOGO = {
  sud: 5.8,
  nord: 11.3,
  ouest: -0.3,
  est: 1.9,
} as const;
const arrondi = (v: number) => Math.round(v * 1e4) / 1e4;
export const schemaPosition = z.union([
  z.null(),
  z.object({
    latitude: z.coerce
      .number({ error: "Latitude invalide." })
      .min(LIMITES_TOGO.sud, "La position doit se trouver au Togo.")
      .max(LIMITES_TOGO.nord, "La position doit se trouver au Togo.")
      .transform(arrondi),
    longitude: z.coerce
      .number({ error: "Longitude invalide." })
      .min(LIMITES_TOGO.ouest, "La position doit se trouver au Togo.")
      .max(LIMITES_TOGO.est, "La position doit se trouver au Togo.")
      .transform(arrondi),
  }),
]);
