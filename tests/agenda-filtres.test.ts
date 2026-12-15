import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { lireFiltresAgenda } from "@/lib/validation/agenda";
import { agendaPublic } from "@/server/publication";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;

// Tout l'agenda d'une période, toutes pages confondues.
async function tout(quand: "a_venir" | "passes", filtres: Parameters<typeof agendaPublic>[4] = {}) {
  const premiere = await agendaPublic(db, quand, 1, new Date(), filtres);
  const lignes = [...premiere.lignes];
  for (let p = 2; p <= premiere.pages; p++) lignes.push(...(await agendaPublic(db, quand, p, new Date(), filtres)).lignes);
  return { total: premiere.total, lignes };
}

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("lecture des filtres dans l'adresse", () => {
  it("garde les valeurs valides et nettoie la recherche", () => {
    expect(lireFiltresAgenda({ type: "atelier", communaute: "lome-web-demo", q: "  next   js " })).toEqual({
      type: "atelier",
      communaute: "lome-web-demo",
      q: "next js",
    });
  });

  it("ignore une valeur invalide au lieu d'échouer", () => {
    expect(lireFiltresAgenda({ type: "concert", communaute: "Lomé Web!", q: "x".repeat(81) })).toEqual({
      type: undefined,
      communaute: undefined,
      q: undefined,
    });
    expect(lireFiltresAgenda({ type: ["meetup", "atelier"], q: "   " })).toEqual({ type: "meetup", communaute: undefined, q: undefined });
  });
});

describe("agenda public filtré", () => {
  it("par type : seulement ce type, et jamais plus que sans filtre", async () => {
    const sans = await tout("passes");
    const ateliers = await tout("passes", { type: "atelier" });
    expect(ateliers.total).toBeGreaterThan(0);
    expect(ateliers.total).toBeLessThanOrEqual(sans.total);
    expect(ateliers.lignes.every((e) => e.type === "atelier")).toBe(true);
    expect(ateliers.lignes).toHaveLength(ateliers.total);
  });

  it("par communauté publiée, et rien pour une fiche dépubliée", async () => {
    const lomeWeb = await tout("passes", { communaute: "lome-web-demo" });
    expect(lomeWeb.total).toBeGreaterThan(0);
    expect(lomeWeb.lignes.every((e) => e.communauteSlug === "lome-web-demo")).toBe(true);

    await db.update(communities).set({ publishedAt: null }).where(eq(communities.slug, "lome-web-demo"));
    expect((await tout("passes", { communaute: "lome-web-demo" })).total).toBe(0);
    await db.update(communities).set({ publishedAt: new Date() }).where(eq(communities.slug, "lome-web-demo"));
  });

  it("recherche sans tenir compte de la casse, sur le titre et la communauté", async () => {
    const [cible] = (await tout("passes")).lignes;
    const morceau = cible!.titre.slice(0, 6).toUpperCase();
    const r = await tout("passes", { q: morceau });
    expect(r.lignes.map((e) => e.id)).toContain(cible!.id);

    const parCommunaute = await tout("passes", { q: "cyber" });
    expect(parCommunaute.lignes.length).toBeGreaterThan(0);
  });

  it("les jokers % et _ sont cherchés tels quels", async () => {
    expect((await tout("passes", { q: "%" })).total).toBe(0);
    expect((await tout("passes", { q: "_" })).total).toBe(0);
  });

  it("une recherche ne fait jamais remonter un événement non publié", async () => {
    const [e] = (await tout("passes")).lignes;
    const titre = "Rencontre confidentielle zzq démo";
    await db.update(events).set({ title: titre, publishedAt: null }).where(eq(events.id, e!.id));
    expect((await tout("passes", { q: "zzq" })).total).toBe(0);
    expect((await tout("a_venir", { q: "zzq" })).total).toBe(0);
  });
});
