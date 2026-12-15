import jsQR from "jsqr";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CodeQr } from "@/components/code-qr";

// Rasterise le SVG produit (un module = 4 pixels) puis le décode : vérifie que le
// dessin du QR code est lisible et encode exactement l'adresse donnée.
function decoder(svg: string) {
  const taille = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)![1]);
  const echelle = 4;
  const cote = taille * echelle;
  const pixels = new Uint8ClampedArray(cote * cote * 4).fill(255);
  const d = /<path d="([^"]+)"/.exec(svg)![1]!;
  for (const [, xs, ys] of d.matchAll(/M(\d+) (\d+)/g)) {
    const x0 = Number(xs) * echelle;
    const y0 = Number(ys) * echelle;
    for (let y = y0; y < y0 + echelle; y++) {
      for (let x = x0; x < x0 + echelle; x++) {
        const i = (y * cote + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
      }
    }
  }
  return jsQR(pixels, cote, cote)?.data ?? null;
}

describe("QR code de présence", () => {
  it("se décode vers l'adresse encodée, jeton compris", () => {
    const adresse = "https://communautes-plus.example.invalid/presence?code=AbC_123-xyz456DEF789ghij";
    const svg = renderToStaticMarkup(createElement(CodeQr, { texte: adresse, titre: "QR" }));
    expect(svg).toContain('role="img"');
    expect(decoder(svg)).toBe(adresse);
  });
});
