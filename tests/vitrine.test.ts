import { and, eq, isNotNull, like, not } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { PROGRAMME_DEMO, preparerVitrine } from "@/db/vitrine-demo";
import { agendaPublic } from "@/server/publication";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let reelle: string;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  const ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  // Une vraie communauté, non publiée et sans position : la vitrine ne doit pas y toucher.
  const [c] = await db.insert(communities).values({ name: "Club réel", slug: "club-reel" }).returning();
  reelle = c!.id;
  await db.insert(events).values({ communityId: reelle, title: "Réunion interne", startsAt: new Date(), endsAt: new Date(), status: "planifie", createdBy: ids.utilisateurs.admin! });
  // État de la production : rien de publié, pas de position sur la carte.
  await db.update(communities).set({ publishedAt: null, latitude: null, longitude: null });
  await db.update(events).set({ publishedAt: null });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("remise en vitrine des données de démonstration", () => {
  it("publie, place et complète l'agenda des seules communautés de démonstration", async () => {
    const b = await preparerVitrine(db);
    expect(b.communautesPubliees).toBeGreaterThan(0);
    expect(b.communautesPlacees).toBe(b.communautesPubliees);
    expect(b.evenementsCrees).toBe(PROGRAMME_DEMO.length);

    const [c] = await db.select().from(communities).where(eq(communities.id, reelle));
    expect(c!.publishedAt).toBeNull();
    expect(c!.latitude).toBeNull();
    const publiesHorsDemo = await db
      .select({ id: events.id })
      .from(events)
      .innerJoin(communities, eq(communities.id, events.communityId))
      .where(and(not(like(communities.slug, "%-demo")), isNotNull(events.publishedAt)));
    expect(publiesHorsDemo).toEqual([]);
  });

  it("ne publie jamais un brouillon", async () => {
    const brouillons = await db.select({ id: events.id }).from(events).where(and(eq(events.status, "brouillon"), isNotNull(events.publishedAt)));
    expect(brouillons).toEqual([]);
  });

  it("remplit l'agenda public à venir, avec des inscriptions ouvertes", async () => {
    const r = await agendaPublic(db, "a_venir");
    expect(r.total).toBeGreaterThanOrEqual(PROGRAMME_DEMO.length);
    const tous = [...r.lignes];
    for (let p = 2; p <= r.pages; p++) tous.push(...(await agendaPublic(db, "a_venir", p)).lignes);
    expect(tous.filter((e) => e.inscriptions).length).toBe(PROGRAMME_DEMO.filter((p) => p.places).length);
  });

  it("peut être relancée sans rien créer deux fois", async () => {
    const avant = (await db.select({ id: events.id }).from(events)).length;
    const b = await preparerVitrine(db);
    expect(b).toEqual({ communautesPubliees: 0, communautesPlacees: 0, evenementsPublies: 0, evenementsCrees: 0 });
    expect((await db.select({ id: events.id }).from(events)).length).toBe(avant);
  });
});
