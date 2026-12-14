import { verifyPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creerPremierAdministrateur, RefusAmorcage } from "@/db/amorcage";
import { accounts, auditLogs, users } from "@/db/schema";
import type { Db } from "@/db/types";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
});
afterAll(async () => fermer());

describe("premier administrateur d'une base neuve", () => {
  it("crée un administrateur actif, mot de passe haché et à changer, création journalisée", async () => {
    const { id, motDePasseTemporaire } = await creerPremierAdministrateur(db, { nom: "Admin Initial", email: " Admin@Exemple.INVALID " });
    const [u] = await db.select().from(users).where(eq(users.id, id));
    expect(u).toMatchObject({ email: "admin@exemple.invalid", role: "admin", status: "actif", mustChangePassword: true });
    const [compte] = await db.select().from(accounts).where(eq(accounts.userId, id));
    expect(compte!.password).not.toContain(motDePasseTemporaire);
    expect(await verifyPassword({ hash: compte!.password!, password: motDePasseTemporaire })).toBe(true);
    const [trace] = await db.select().from(auditLogs).where(eq(auditLogs.resourceId, id));
    expect(trace).toMatchObject({ action: "utilisateur.cree", actorId: null });
    expect(JSON.stringify(trace!.metadata)).not.toContain(motDePasseTemporaire);
  });

  it("refuse un second passage dès qu'un administrateur actif existe", async () => {
    await expect(creerPremierAdministrateur(db, { nom: "Autre Admin", email: "autre@exemple.invalid" })).rejects.toBeInstanceOf(RefusAmorcage);
    const [{ n }] = (await db.$count(users, eq(users.role, "admin")).then((n) => [{ n }])) as [{ n: number }];
    expect(n).toBe(1);
  });

  it("valide l'adresse", async () => {
    await expect(creerPremierAdministrateur(db, { nom: "X Y", email: "pas-une-adresse" })).rejects.toThrow(/invalide/);
  });
});
