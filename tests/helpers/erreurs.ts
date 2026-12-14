import { expect } from "vitest";

// Drizzle enveloppe l'erreur PostgreSQL dans "cause" : on vérifie le message d'origine.
export async function attendreRefusBase(promesse: PromiseLike<unknown>, motif: RegExp) {
  let erreur: unknown;
  try {
    await promesse;
  } catch (e) {
    erreur = e;
  }
  expect(erreur, "la base aurait dû refuser cette opération").toBeDefined();
  const e = erreur as { message?: string; cause?: { message?: string } };
  expect(`${e.cause?.message ?? ""} ${e.message ?? ""}`).toMatch(motif);
}
