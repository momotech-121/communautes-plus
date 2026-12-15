import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { auditLogs, communities } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { positionnerCommunaute } from "@/server/communautes";
import { communautesPubliques } from "@/server/publication";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let admin: Acteur;
let resp1: Acteur;
let resp2: Acteur;
const id: Record<string, string> = {};

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof ZodError) return "validation";
    return `autre ${e instanceof Error ? e.message : ""}`;
  }
};

const position = async (slug: string) => {
  const [c] = await db.select({ lat: communities.latitude, lng: communities.longitude }).from(communities).where(eq(communities.slug, slug));
  return c!;
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  const ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  for (const c of await db.select({ id: communities.id, slug: communities.slug }).from(communities)) id[c.slug] = c.id;
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("position des communautés", () => {
  it("le seed place les communautés au quartier", async () => {
    expect(await position("lome-web-demo")).toEqual({ lat: 6.145, lng: 1.219 });
  });

  it("le responsable place sa communauté ; la valeur est arrondie et journalisée sans coordonnées", async () => {
    await positionnerCommunaute(db, resp1, id["lome-web-demo"]!, {
      latitude: "6.1412345",
      longitude: 1.2234567,
    });
    expect(await position("lome-web-demo")).toEqual({
      lat: 6.1412,
      lng: 1.2235,
    });
    const traces = await db.select().from(auditLogs).where(eq(auditLogs.resourceId, id["lome-web-demo"]!));
    expect(traces.some((t) => t.action === "communaute.modifiee" && JSON.stringify(t.metadata) === JSON.stringify({ champs: ["position"] }))).toBe(true);
    for (const t of traces) expect(JSON.stringify(t.metadata)).not.toContain("6.14");
  });

  it("un responsable ne touche pas à la communauté d'un autre", async () => {
    expect(
      await codeDe(
        positionnerCommunaute(db, resp2, id["lome-web-demo"]!, {
          latitude: 6.2,
          longitude: 1.2,
        }),
      ),
    ).toBe("introuvable");
    expect(await position("lome-web-demo")).toEqual({
      lat: 6.1412,
      lng: 1.2235,
    });
  });

  it("refuse une position hors du Togo ou incomplète", async () => {
    expect(
      await codeDe(
        positionnerCommunaute(db, admin, id["lome-web-demo"]!, {
          latitude: 48.85,
          longitude: 2.35,
        }),
      ),
    ).toBe("validation");
    expect(
      await codeDe(
        positionnerCommunaute(db, admin, id["lome-web-demo"]!, {
          latitude: 12.5,
          longitude: 1.0,
        }),
      ),
    ).toBe("validation"); // Burkina Faso
    expect(
      await codeDe(
        positionnerCommunaute(db, admin, id["lome-web-demo"]!, {
          latitude: 6.2,
          longitude: 2.4,
        }),
      ),
    ).toBe("validation"); // Bénin
    expect(
      await codeDe(
        positionnerCommunaute(db, admin, id["lome-web-demo"]!, {
          latitude: 6.2,
        }),
      ),
    ).toBe("validation");
    expect(await codeDe(positionnerCommunaute(db, admin, id["lome-web-demo"]!, "n'importe quoi"))).toBe("validation");
  });

  it("refuse sur une communauté archivée, et null retire de la carte", async () => {
    expect(
      await codeDe(
        positionnerCommunaute(db, admin, id["ancien-club-demo"]!, {
          latitude: 6.2,
          longitude: 1.2,
        }),
      ),
    ).toBe("metier");
    await positionnerCommunaute(db, admin, id["reseaux-cloud-demo"]!, null);
    expect(await position("reseaux-cloud-demo")).toEqual({
      lat: null,
      lng: null,
    });
  });

  it("la carte publique ne montre que les communautés publiées", async () => {
    const publiques = await communautesPubliques(db);
    const slugs = publiques.map((c) => c.slug);
    expect(slugs).toContain("lome-web-demo");
    expect(slugs).not.toContain("makers-lome-demo");
    expect(publiques.find((c) => c.slug === "lome-web-demo")).toMatchObject({
      latitude: 6.1412,
      longitude: 1.2235,
    });
  });
});
