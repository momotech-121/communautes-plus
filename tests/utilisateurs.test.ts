import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accounts, auditLogs, communities, sessions, users } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  attribuerResponsable,
  changerStatutUtilisateur,
  chargerUtilisateur,
  creerUtilisateur,
  listerUtilisateurs,
  reinitialiserMotDePasse,
  retirerResponsable,
} from "@/server/utilisateurs";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    return "autre";
  }
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("accès réservé à l'administrateur", () => {
  it("un responsable ne peut ni lister, ni lire, ni créer, ni modifier des comptes", async () => {
    const cible = ids.utilisateurs.responsable2!;
    const communaute = ids.communautes["reseaux-cloud-demo"]!;
    expect(await codeDe(listerUtilisateurs(db, resp1))).toBe("interdit");
    expect(await codeDe(chargerUtilisateur(db, resp1, cible))).toBe("interdit");
    expect(await codeDe(creerUtilisateur(db, resp1, { nom: "X Y", email: "x@exemple.invalid", role: "admin" }))).toBe("interdit");
    expect(await codeDe(changerStatutUtilisateur(db, resp1, cible, "desactive"))).toBe("interdit");
    expect(await codeDe(reinitialiserMotDePasse(db, resp1, cible))).toBe("interdit");
    // Un responsable ne peut pas s'attribuer lui-même une communauté supplémentaire.
    expect(await codeDe(attribuerResponsable(db, resp1, resp1.id, communaute))).toBe("interdit");
    const apres = await chargerActeur(db, resp1.id);
    expect(apres!.communauteIds).not.toContain(communaute);
  });

  it("un compte désactivé, même administrateur, perd tout accès", async () => {
    const adminDesactive: Acteur = { ...admin, statut: "desactive" };
    expect(await codeDe(listerUtilisateurs(db, adminDesactive))).toBe("interdit");
  });
});

describe("création de compte", () => {
  it("crée un responsable rattaché, avec mot de passe temporaire haché et sans trace du mot de passe dans l'audit", async () => {
    const r = await creerUtilisateur(db, admin, {
      nom: "Nouvelle Responsable Démo",
      email: "  Nouvelle@Demo.Communautes-Plus.invalid ",
      role: "responsable",
      communauteIds: [ids.communautes["reseaux-cloud-demo"]!],
    });
    expect(r.motDePasseTemporaire).toMatch(/^[a-zA-Z2-9]{16}$/);

    const [u] = await db.select().from(users).where(eq(users.id, r.id));
    expect(u!.email).toBe("nouvelle@demo.communautes-plus.invalid");
    expect(u!.mustChangePassword).toBe(true);

    const [compte] = await db.select().from(accounts).where(eq(accounts.userId, r.id));
    expect(compte!.password).not.toContain(r.motDePasseTemporaire);

    const acteur = await chargerActeur(db, r.id);
    expect(acteur!.communauteIds).toEqual([ids.communautes["reseaux-cloud-demo"]]);

    const journal = await db.select().from(auditLogs);
    expect(JSON.stringify(journal)).not.toContain(r.motDePasseTemporaire);
    expect(journal.some((l) => l.action === "utilisateur.cree" && l.resourceId === r.id)).toBe(true);
  });

  it("refuse une adresse déjà utilisée, quelle que soit la casse", async () => {
    expect(
      await codeDe(creerUtilisateur(db, admin, { nom: "Doublon", email: "ADMIN@demo.communautes-plus.invalid", role: "admin" })),
    ).toBe("metier");
  });

  it("refuse de rattacher une communauté archivée ou d'attribuer des communautés à un administrateur", async () => {
    const [archivee] = await db.select({ id: communities.id }).from(communities).where(eq(communities.slug, "ancien-club-demo"));
    expect(
      await codeDe(creerUtilisateur(db, admin, { nom: "Test Archive", email: "archive@exemple.invalid", role: "responsable", communauteIds: [archivee!.id] })),
    ).toBe("metier");
    expect(
      await codeDe(
        creerUtilisateur(db, admin, {
          nom: "Test Admin",
          email: "admin2@exemple.invalid",
          role: "admin",
          communauteIds: [ids.communautes["lome-web-demo"]!],
        }),
      ),
    ).toBe("autre"); // erreur de validation Zod
  });
});

describe("attribution d'un responsable", () => {
  it("l'attribution et le retrait changent la portée immédiatement", async () => {
    const resp2 = ids.utilisateurs.responsable2!;
    const cible = ids.communautes["filles-et-tech-demo"]!;
    await attribuerResponsable(db, admin, resp2, cible);
    expect((await chargerActeur(db, resp2))!.communauteIds).toContain(cible);

    expect(await codeDe(attribuerResponsable(db, admin, resp2, cible))).toBe("metier");

    await retirerResponsable(db, admin, resp2, cible);
    expect((await chargerActeur(db, resp2))!.communauteIds).not.toContain(cible);
  });

  it("refuse de rattacher un compte administrateur", async () => {
    expect(await codeDe(attribuerResponsable(db, admin, admin.id, ids.communautes["lome-web-demo"]!))).toBe("metier");
  });
});

describe("activation, désactivation et réinitialisation", () => {
  it("désactiver ferme les sessions ouvertes ; l'administrateur ne peut pas se désactiver lui-même", async () => {
    const cible = ids.utilisateurs.responsable3!;
    await db.insert(sessions).values({ userId: cible, token: "jeton-test-unique", expiresAt: new Date(Date.now() + 3600_000) });
    await changerStatutUtilisateur(db, admin, cible, "desactive");
    expect(await db.select().from(sessions).where(eq(sessions.userId, cible))).toHaveLength(0);
    expect((await chargerActeur(db, cible))!.statut).toBe("desactive");

    await changerStatutUtilisateur(db, admin, cible, "actif");
    expect((await chargerActeur(db, cible))!.statut).toBe("actif");

    expect(await codeDe(changerStatutUtilisateur(db, admin, admin.id, "desactive"))).toBe("metier");
  });

  it("réinitialiser impose un changement au prochain accès et ferme les sessions", async () => {
    const cible = ids.utilisateurs.responsable2!;
    await db.insert(sessions).values({ userId: cible, token: "jeton-test-2", expiresAt: new Date(Date.now() + 3600_000) });
    const r = await reinitialiserMotDePasse(db, admin, cible);
    expect(r.motDePasseTemporaire).toHaveLength(16);
    const [u] = await db.select({ m: users.mustChangePassword }).from(users).where(eq(users.id, cible));
    expect(u!.m).toBe(true);
    expect(await db.select().from(sessions).where(eq(sessions.userId, cible))).toHaveLength(0);
  });

  it("une ressource inconnue répond introuvable", async () => {
    expect(await codeDe(chargerUtilisateur(db, admin, "00000000-0000-4000-8000-000000000000"))).toBe("introuvable");
  });
});
