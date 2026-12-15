import { createHash, timingSafeEqual } from "node:crypto";
import type { Stockage } from "./stockage/types";

// Réveil quotidien des services gratuits. Supabase met un projet en pause après une semaine
// sans activité, et Neon endort sa base au bout de quelques minutes. Une tâche planifiée
// Vercel appelle /api/reveil une fois par jour : une requête SQL et un petit dépôt de fichier
// suffisent à garder les deux actifs.

/** Clé réservée au réveil : UUID nul, jamais attribué à un vrai fichier. */
export const CLE_REVEIL = "evenements/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000";

const empreinte = (s: string) => createHash("sha256").update(s).digest();

/** Compare l'en-tête Authorization au secret attendu, en temps constant. */
export function autorisationValide(entete: string | null, secret: string) {
  if (!entete) return false;
  return timingSafeEqual(empreinte(entete), empreinte(`Bearer ${secret}`));
}

export type ResultatReveil = { base: "ok" | "erreur"; stockage: "ok" | "erreur" };

export async function reveiller(sonderBase: () => Promise<unknown>, stockage: Stockage, maintenant = new Date()): Promise<ResultatReveil> {
  const [base, fichier] = await Promise.allSettled([
    sonderBase(),
    stockage.deposer(CLE_REVEIL, new TextEncoder().encode(`Réveil du ${maintenant.toISOString()}\n`), "text/plain"),
  ]);
  return { base: base.status === "fulfilled" ? "ok" : "erreur", stockage: fichier.status === "fulfilled" ? "ok" : "erreur" };
}
