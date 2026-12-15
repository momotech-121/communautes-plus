import { describe, expect, it } from "vitest";
import { autorisationValide, CLE_REVEIL, reveiller } from "@/server/reveil";
import { MOTIF_CLE, type Stockage } from "@/server/stockage/types";

const SECRET = "s".repeat(40);

function stockageFactice(echoue = false) {
  const depots: string[] = [];
  const s: Stockage = {
    async deposer(cle) {
      if (echoue) throw new Error("stockage indisponible");
      depots.push(cle);
    },
    async lire() {
      return new Uint8Array();
    },
    async supprimer() {},
  };
  return { s, depots };
}

describe("autorisation de la tâche de réveil", () => {
  it("n'accepte que le bon secret, au format Bearer", () => {
    expect(autorisationValide(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(autorisationValide(SECRET, SECRET)).toBe(false);
    expect(autorisationValide(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(autorisationValide("Bearer ", SECRET)).toBe(false);
    expect(autorisationValide(null, SECRET)).toBe(false);
  });
});

describe("réveil des services", () => {
  it("utilise une clé de stockage valide et réservée", () => {
    expect(MOTIF_CLE.test(CLE_REVEIL)).toBe(true);
  });

  it("sonde la base et dépose le fichier de réveil", async () => {
    const { s, depots } = stockageFactice();
    let sondee = false;
    const r = await reveiller(async () => {
      sondee = true;
    }, s);
    expect(r).toEqual({ base: "ok", stockage: "ok" });
    expect(sondee).toBe(true);
    expect(depots).toEqual([CLE_REVEIL]);
  });

  it("signale chaque service en panne sans masquer l'autre", async () => {
    const r1 = await reveiller(async () => {
      throw new Error("base endormie");
    }, stockageFactice().s);
    expect(r1).toEqual({ base: "erreur", stockage: "ok" });
    const r2 = await reveiller(async () => undefined, stockageFactice(true).s);
    expect(r2).toEqual({ base: "ok", stockage: "erreur" });
  });
});
