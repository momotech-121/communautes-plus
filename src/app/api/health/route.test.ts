import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/health", () => {
  it("répond ok sans rien exposer d'autre", async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ statut: "ok" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
