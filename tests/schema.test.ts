import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, communities, communityMemberships, conventions, events, users } from "@/db/schema";
import { COMPTES_DEMO, DOMAINE_DEMO, MARQUE_DEMO, seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { attendreRefusBase } from "./helpers/erreurs";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("seed de démonstration", () => {
  it("crée les cinq comptes de test, dont un administrateur et un compte désactivé", async () => {
    const rows = await db.select().from(users);
    expect(rows).toHaveLength(Object.keys(COMPTES_DEMO).length);
    expect(rows.filter((u) => u.role === "admin")).toHaveLength(1);
    expect(rows.filter((u) => u.status === "desactive")).toHaveLength(1);
  });

  it("n'utilise que des adresses du domaine réservé .invalid et des données marquées démo", async () => {
    const rows = await db.select().from(users);
    expect(rows.every((u) => u.email.endsWith(`@${DOMAINE_DEMO}`))).toBe(true);
    const comms = await db.select().from(communities);
    expect(comms.every((c) => c.description.includes(MARQUE_DEMO))).toBe(true);
  });

  it("répartit les conventions pour couvrir chaque niveau d'alerte", async () => {
    const rows = await db.select().from(conventions);
    expect(rows.length).toBeGreaterThanOrEqual(7);
    expect(new Set(rows.map((c) => c.status))).toEqual(new Set(["active", "en_preparation", "resiliee"]));
  });

  it("laisse deux communautés sans responsable pour la démonstration d'attribution", async () => {
    const liees = await db.select({ id: communityMemberships.communityId }).from(communityMemberships);
    const actives = await db.select().from(communities).where(sql`${communities.archivedAt} is null`);
    expect(actives.length - new Set(liees.map((l) => l.id)).size).toBe(2);
  });
});

describe("contraintes du schéma", () => {
  it("refuse deux communautés actives de même nom, sans tenir compte de la casse", async () => {
    await attendreRefusBase(
      db.insert(communities).values({ name: "LOMÉ WEB DÉMO", slug: "autre-slug" }),
      /communities_name_actif_uniq/,
    );
  });

  it("autorise de réutiliser le nom d'une communauté archivée", async () => {
    await db.insert(communities).values({ name: "Ancien Club Démo", slug: "ancien-club-demo-2" });
    const rows = await db.select().from(communities).where(eq(communities.slug, "ancien-club-demo-2"));
    expect(rows).toHaveLength(1);
  });

  it("refuse un slug déjà pris", async () => {
    await attendreRefusBase(
      db.insert(communities).values({ name: "Nom différent", slug: "lome-web-demo" }),
      /communities_slug_unique/,
    );
  });

  it("refuse un rattachement en double d'un responsable à une même communauté", async () => {
    await attendreRefusBase(
      db.insert(communityMemberships).values({
        userId: ids.utilisateurs.responsable1!,
        communityId: ids.communautes["lome-web-demo"]!,
      }),
      /memberships_user_community_uniq/,
    );
  });

  it("refuse un événement qui se termine avant son début", async () => {
    await attendreRefusBase(
      db.insert(events).values({
        communityId: ids.communautes["lome-web-demo"]!,
        title: "Incohérent",
        startsAt: new Date("2026-05-02T10:00:00Z"),
        endsAt: new Date("2026-05-02T08:00:00Z"),
        createdBy: ids.utilisateurs.admin!,
      }),
      /events_dates_coherentes/,
    );
  });

  it("refuse plus de jeunes bénéficiaires que de participants", async () => {
    await attendreRefusBase(
      db.insert(events).values({
        communityId: ids.communautes["lome-web-demo"]!,
        title: "Chiffres incohérents",
        startsAt: new Date("2026-05-02T08:00:00Z"),
        endsAt: new Date("2026-05-02T10:00:00Z"),
        attendanceCount: 10,
        youthCount: 11,
        createdBy: ids.utilisateurs.admin!,
      }),
      /events_jeunes_coherents/,
    );
  });

  it("refuse une convention qui expire avant de commencer", async () => {
    await attendreRefusBase(
      db.insert(conventions).values({
        communityId: ids.communautes["lome-web-demo"]!,
        reference: "CONV-TEST-X",
        purpose: "Test",
        startsAt: "2026-06-01",
        expiresAt: "2026-05-01",
        createdBy: ids.utilisateurs.admin!,
      }),
      /conventions_dates_coherentes/,
    );
  });

  it("refuse deux conventions de même référence", async () => {
    await attendreRefusBase(
      db.insert(conventions).values({
        communityId: ids.communautes["lome-web-demo"]!,
        reference: "CONV-DEMO-001",
        purpose: "Doublon",
        startsAt: "2026-01-01",
        expiresAt: "2026-12-31",
        createdBy: ids.utilisateurs.admin!,
      }),
      /conventions_reference_unique/,
    );
  });
});

describe("journal d'audit en ajout seul", () => {
  it("accepte l'ajout d'une ligne", async () => {
    const [ligne] = await db
      .insert(auditLogs)
      .values({ actorId: ids.utilisateurs.admin!, action: "test.ajout", resourceType: "test" })
      .returning();
    expect(ligne?.result).toBe("succes");
  });

  it("refuse toute modification", async () => {
    await attendreRefusBase(db.update(auditLogs).set({ action: "falsifie" }), /ajout seul/);
  });

  it("refuse toute suppression", async () => {
    await attendreRefusBase(db.delete(auditLogs), /ajout seul/);
  });
});
