import { describe, expect, it } from "vitest";
import { etatSante } from "./sante";

describe("sonde /api/health", () => {
  it("répond ok quand la base répond, sans rien exposer d'autre", async () => {
    const res = await etatSante(async () => [{ "?column?": 1 }]);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ statut: "ok" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("répond 503 sans détail quand la base est injoignable", async () => {
    const res = await etatSante(async () => {
      throw new Error("connect ECONNREFUSED 10.0.0.5:5432 utilisateur secret");
    });
    expect(res.status).toBe(503);
    const texte = await res.text();
    expect(JSON.parse(texte)).toEqual({ statut: "indisponible" });
    expect(texte).not.toMatch(/ECONNREFUSED|10\.0\.0\.5|secret/);
  });

  it("répond 503 quand la base ne répond pas à temps", async () => {
    const res = await etatSante(() => new Promise(() => undefined), 20);
    expect(res.status).toBe(503);
  });
});
