import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { communities, communityMemberships, events, users } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import {
  chargerActeur,
  chargerCommunauteAutorisee,
  conditionPortee,
  type Acteur,
} from "@/lib/authz";
import { creerBaseDeTest } from "./helpers/test-db";

// Ces tests tournent sur une vraie base PostgreSQL avec les données de démonstration.

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let resp2: Acteur;
let inactif: Acteur;

const actifs = () => sql`${communities.archivedAt} is null`;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  inactif = (await chargerActeur(db, ids.utilisateurs.inactif!))!;
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("chargerActeur", () => {
  it("relit le rôle, le statut et les communautés depuis la base", () => {
    expect(admin.role).toBe("admin");
    expect(resp1.communauteIds).toHaveLength(2);
    expect(resp2.communauteIds).toEqual([ids.communautes["cybersecurite-lome-demo"]]);
    expect(inactif.statut).toBe("desactive");
  });

  it("renvoie null pour un utilisateur inconnu", async () => {
    expect(await chargerActeur(db, "00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("ignore les communautés archivées dans le rattachement", async () => {
    const archivee = (await db.select().from(communities).where(eq(communities.slug, "ancien-club-demo")))[0]!;
    await db.insert(communityMemberships).values({ userId: ids.utilisateurs.responsable3!, communityId: archivee.id });
    const acteur = (await chargerActeur(db, ids.utilisateurs.responsable3!))!;
    expect(acteur.communauteIds).not.toContain(archivee.id);
  });

  it("prend en compte un compte désactivé tout de suite", async () => {
    await db.update(users).set({ status: "desactive" }).where(eq(users.id, ids.utilisateurs.responsable3!));
    const acteur = (await chargerActeur(db, ids.utilisateurs.responsable3!))!;
    expect(acteur.statut).toBe("desactive");
    const visibles = await db.select().from(events).where(conditionPortee(acteur, events.communityId));
    expect(visibles).toHaveLength(0);
  });
});

describe("conditionPortee sur les communautés", () => {
  it("l'administrateur voit toutes les communautés", async () => {
    const toutes = await db.select().from(communities);
    const vues = await db.select().from(communities).where(conditionPortee(admin, communities.id));
    expect(vues).toHaveLength(toutes.length);
  });

  it("chaque responsable ne voit que ses communautés", async () => {
    const v1 = await db.select().from(communities).where(conditionPortee(resp1, communities.id));
    const v2 = await db.select().from(communities).where(conditionPortee(resp2, communities.id));
    expect(v1.map((c) => c.slug).sort()).toEqual(["donnees-ia-togo-demo", "lome-web-demo"]);
    expect(v2.map((c) => c.slug)).toEqual(["cybersecurite-lome-demo"]);
  });

  it("un compte désactivé ne voit aucune communauté", async () => {
    const vues = await db.select().from(communities).where(conditionPortee(inactif, communities.id));
    expect(vues).toHaveLength(0);
  });
});

describe("conditionPortee sur les événements", () => {
  it("un responsable ne reçoit que des événements de ses communautés, et tous", async () => {
    const vus = await db.select().from(events).where(conditionPortee(resp2, events.communityId));
    const attendus = await db
      .select()
      .from(events)
      .where(eq(events.communityId, ids.communautes["cybersecurite-lome-demo"]!));
    expect(vus.length).toBeGreaterThan(0);
    expect(vus.map((e) => e.id).sort()).toEqual(attendus.map((e) => e.id).sort());
    expect(vus.every((e) => resp2.communauteIds.includes(e.communityId))).toBe(true);
  });

  it("deux responsables n'ont aucun événement en commun", async () => {
    const v1 = await db.select({ id: events.id }).from(events).where(conditionPortee(resp1, events.communityId));
    const v2 = await db.select({ id: events.id }).from(events).where(conditionPortee(resp2, events.communityId));
    const communs = v1.filter((a) => v2.some((b) => b.id === a.id));
    expect(communs).toHaveLength(0);
  });

  it("l'administrateur voit tous les événements", async () => {
    const [{ n }] = (await db.select({ n: sql<number>`count(*)::int` }).from(events)) as [{ n: number }];
    const vus = await db.select().from(events).where(conditionPortee(admin, events.communityId));
    expect(vus).toHaveLength(n);
  });
});

describe("accès direct par identifiant (IDOR)", () => {
  it("un responsable charge sa communauté", async () => {
    const c = await chargerCommunauteAutorisee(db, resp2, ids.communautes["cybersecurite-lome-demo"]!);
    expect(c.slug).toBe("cybersecurite-lome-demo");
  });

  it("un responsable qui devine l'identifiant d'une autre communauté reçoit un 404, pas un 403", async () => {
    await expect(
      chargerCommunauteAutorisee(db, resp2, ids.communautes["lome-web-demo"]!),
    ).rejects.toMatchObject({ code: "introuvable", statutHttp: 404 });
  });

  it("une communauté qui n'existe pas donne exactement la même réponse", async () => {
    await expect(
      chargerCommunauteAutorisee(db, resp2, "00000000-0000-4000-8000-000000000000"),
    ).rejects.toMatchObject({ code: "introuvable", statutHttp: 404 });
  });

  it("un compte désactivé obtient un 404 même sur son ancienne communauté", async () => {
    await expect(
      chargerCommunauteAutorisee(db, inactif, ids.communautes["lome-web-demo"]!),
    ).rejects.toMatchObject({ code: "introuvable" });
  });

  it("l'administrateur charge n'importe quelle communauté active", async () => {
    const actives = await db.select().from(communities).where(actifs());
    for (const c of actives) {
      await expect(chargerCommunauteAutorisee(db, admin, c.id)).resolves.toMatchObject({ id: c.id });
    }
  });
});
