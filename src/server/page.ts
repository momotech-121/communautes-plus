import "server-only";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { ErreurAcces } from "@/lib/authz";
import { ACTIONS_AUDIT, journaliser } from "./audit";

/**
 * Pour les pages : un refus d'accès s'affiche comme une page introuvable (404),
 * qu'il s'agisse d'une ressource d'une autre communauté ou d'un espace réservé.
 * Le refus est journalisé.
 */
export async function ouIntrouvable<T>(
  contexte: { acteurId: string; ressource: string; idRessource?: string | null },
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ErreurAcces) {
      await journaliser(getDb(), {
        acteurId: contexte.acteurId,
        action: ACTIONS_AUDIT.accesRefuse,
        typeRessource: contexte.ressource,
        idRessource: /^[0-9a-f-]{36}$/i.test(contexte.idRessource ?? "") ? contexte.idRessource : null,
        resultat: "refuse",
        metadonnees: { code: e.code },
      }).catch(() => undefined);
      notFound();
    }
    throw e;
  }
}
