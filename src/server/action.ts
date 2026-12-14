import "server-only";
import { ZodError } from "zod";
import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { ACTIONS_AUDIT, journaliser } from "./audit";

// Forme commune des réponses d'action serveur, lue par les formulaires côté client.
export type EtatAction<T = undefined> =
  | { ok: true; message?: string; donnees?: T }
  | { ok: false; message: string; champs?: Record<string, string> }
  | null;

/**
 * Exécute une action et traduit les erreurs prévues en message lisible.
 * Les refus d'accès sont journalisés : une tentative sur la ressource d'une autre
 * communauté laisse une trace.
 */
export async function executer<T>(
  contexte: { acteurId: string | null; ressource: string; idRessource?: string | null },
  fn: () => Promise<{ message?: string; donnees?: T } | void>,
): Promise<EtatAction<T>> {
  try {
    const r = await fn();
    return { ok: true, message: r?.message, donnees: r?.donnees };
  } catch (e) {
    if (e instanceof ZodError) {
      const champs: Record<string, string> = {};
      for (const issue of e.issues) {
        const cle = String(issue.path[0] ?? "formulaire");
        champs[cle] ??= issue.message;
      }
      return { ok: false, message: "Certains champs sont à corriger.", champs };
    }
    if (e instanceof ErreurMetier) return { ok: false, message: e.message, champs: e.champs };
    if (e instanceof ErreurAcces) {
      await journaliser(getDb(), {
        acteurId: contexte.acteurId,
        action: ACTIONS_AUDIT.accesRefuse,
        typeRessource: contexte.ressource,
        idRessource: /^[0-9a-f-]{36}$/i.test(contexte.idRessource ?? "") ? contexte.idRessource : null,
        resultat: "refuse",
        metadonnees: { code: e.code },
      }).catch(() => undefined);
      return { ok: false, message: e.message };
    }
    console.error("Action en erreur", { ressource: contexte.ressource, erreur: e instanceof Error ? e.message : "inconnue" });
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayer dans un instant." };
  }
}

/** Lecture prudente d'un champ texte de formulaire. */
export function texte(fd: FormData, nom: string): string {
  const v = fd.get(nom);
  return typeof v === "string" ? v : "";
}
