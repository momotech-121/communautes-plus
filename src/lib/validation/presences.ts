import { z } from "zod";

// Âge en dessous duquel un participant compte parmi les jeunes bénéficiaires.
export const AGE_JEUNE = 25;

/** Clé de comparaison d'un nom : « Kodjo  Amégah » et « kodjo amegah » sont la même personne. */
export function normaliserNom(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Indicatifs proposés, Togo en premier. `chiffres` : longueur du numéro national sans le 0 initial.
 * Pour « Autre pays », la personne saisit son indicatif complet.
 */
export const INDICATIFS = [
  { code: "+228", pays: "Togo", chiffres: [8] },
  { code: "+229", pays: "Bénin", chiffres: [8, 10] },
  { code: "+233", pays: "Ghana", chiffres: [9] },
  { code: "+226", pays: "Burkina Faso", chiffres: [8] },
  { code: "+225", pays: "Côte d'Ivoire", chiffres: [10] },
  { code: "+234", pays: "Nigeria", chiffres: [10] },
  { code: "+227", pays: "Niger", chiffres: [8] },
  { code: "+223", pays: "Mali", chiffres: [8] },
  { code: "+221", pays: "Sénégal", chiffres: [9] },
  { code: "+237", pays: "Cameroun", chiffres: [9] },
  { code: "+33", pays: "France", chiffres: [9] },
  { code: "+32", pays: "Belgique", chiffres: [8, 9] },
  { code: "+41", pays: "Suisse", chiffres: [9] },
  { code: "+1", pays: "Canada, États-Unis", chiffres: [10] },
] as const;
export const INDICATIF_AUTRE = "autre";

/**
 * Numéro au format international (+22890123456), ou un message d'erreur.
 * Accepte espaces, points, tirets et parenthèses ; retire le 0 national (06… en France).
 */
export function normaliserTelephone(indicatif: string, numero: string): { ok: true; valeur: string } | { ok: false; message: string } {
  const chiffres = numero.replace(/[\s.\-()]/g, "");
  if (!/^\+?\d+$/.test(chiffres)) return { ok: false, message: "Le numéro ne doit contenir que des chiffres." };
  // Numéro déjà complet (+228…) : il prime sur la liste.
  if (chiffres.startsWith("+")) {
    return /^\+[1-9]\d{6,14}$/.test(chiffres) ? { ok: true, valeur: chiffres } : { ok: false, message: "Numéro international invalide." };
  }
  if (indicatif === INDICATIF_AUTRE) return { ok: false, message: "Saisir le numéro complet avec l'indicatif, par exemple +49 151 2345 6789." };
  const pays = INDICATIFS.find((i) => i.code === indicatif);
  if (!pays) return { ok: false, message: "Choisir l'indicatif du pays." };
  const national = chiffres.replace(/^0(?=\d)/, "");
  if (!(pays.chiffres as readonly number[]).includes(national.length)) {
    return { ok: false, message: `Pour ${pays.pays} (${pays.code}), le numéro compte ${pays.chiffres.join(" ou ")} chiffres.` };
  }
  return { ok: true, valeur: pays.code + national };
}

/** Affichage lisible : +228 90 12 34 56. */
export function formaterTelephone(e164: string): string {
  const pays = [...INDICATIFS].sort((a, b) => b.code.length - a.code.length).find((i) => e164.startsWith(i.code));
  if (!pays) return e164;
  const reste = e164.slice(pays.code.length);
  return `${pays.code} ${reste.replace(/(\d{2})(?=\d)/g, "$1 ")}`;
}

const vide = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const schemaPresence = z.object({
  evenementId: z.uuid({ error: "Choisir l'événement auquel vous assistez." }),
  nom: z
    .string({ error: "Indiquer votre nom." })
    .trim()
    .min(2, "Indiquer votre nom complet.")
    .max(120, "Nom trop long.")
    .refine((v) => normaliserNom(v).length >= 2, "Indiquer votre nom complet."),
  tranche: z.enum(["jeune", "adulte"], { error: "Indiquer votre tranche d'âge." }),
  email: z.preprocess(
    vide,
    z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Adresse e-mail trop longue.")
      .pipe(z.email({ error: "Adresse e-mail invalide." }))
      .optional(),
  ),
  indicatif: z.string().max(8).default("+228"),
  telephone: z.preprocess(vide, z.string().max(30, "Numéro trop long.").optional()),
  consentement: z.literal(true, { error: "Votre accord est nécessaire pour enregistrer la présence." }),
}).transform((v, ctx) => {
  let telephone: string | undefined;
  if (v.telephone) {
    const t = normaliserTelephone(v.indicatif, v.telephone);
    if (!t.ok) {
      ctx.addIssue({ code: "custom", path: ["telephone"], message: t.message });
      return z.NEVER;
    }
    telephone = t.valeur;
  }
  return { evenementId: v.evenementId, nom: v.nom, tranche: v.tranche, email: v.email, telephone, consentement: v.consentement };
});
