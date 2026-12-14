import { describe, expect, it } from "vitest";
import { nettoyerMetadonnees } from "./audit-metadonnees";

describe("nettoyerMetadonnees", () => {
  it("retire les clés sensibles, quelle que soit la casse", () => {
    const sortie = nettoyerMetadonnees({
      reference: "CONV-1",
      password: "x",
      MotDePasse: "x",
      accessToken: "x",
      authorization: "Bearer x",
      privateStorageKey: "cle",
      internalNotes: "texte confidentiel",
      fileName: "convention.pdf",
    });
    expect(sortie).toEqual({ reference: "CONV-1" });
  });

  it("nettoie aussi les objets imbriqués", () => {
    expect(nettoyerMetadonnees({ avant: { statut: "active", jeton: "x" } })).toEqual({ avant: { statut: "active" } });
  });

  it("tronque les textes trop longs", () => {
    const sortie = nettoyerMetadonnees({ texte: "a".repeat(500) }) as { texte: string };
    expect(sortie.texte.length).toBeLessThanOrEqual(201);
  });

  it("limite la profondeur et la taille des tableaux", () => {
    const sortie = nettoyerMetadonnees({ liste: Array.from({ length: 50 }, (_, i) => i) }) as { liste: number[] };
    expect(sortie.liste).toHaveLength(20);
    expect(nettoyerMetadonnees({ a: { b: { c: { d: 1 } } } })).toEqual({ a: { b: { c: "[omis]" } } });
  });
});
