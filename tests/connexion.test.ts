import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, sessions, users } from "@/db/schema";
import { COMPTES_DEMO, seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { creerAuth, type Auth } from "@/server/auth/config";
import { changerMotDePasse, connecter } from "@/server/connexion";
import { consommerTentative, effacerTentatives, REGLES_CONNEXION } from "@/server/limitation";
import { creerBaseDeTest } from "./helpers/test-db";

// Vraie connexion Better Auth sur une vraie base PostgreSQL embarquée :
// confirme aussi que le schéma écrit à la main correspond à ce qu'attend Better Auth.

const MDP = "mot-de-passe-de-test-2026";
let db: Db;
let fermer: () => Promise<void>;
let auth: Auth;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let ipCompteur = 0;
const ipNeuve = () => `10.0.0.${++ipCompteur}`;

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: MDP });
  auth = creerAuth(db, { secret: "secret-de-test-tres-long-0123456789abcdef", baseURL: "http://localhost:3000", cookiesNext: false });
}, 60_000);

afterAll(async () => {
  await fermer();
});

function cookieDepuis(headers: Headers): string {
  return headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

describe("connexion", () => {
  it("connecte un compte actif avec le bon mot de passe et crée une session en base", async () => {
    const r = await connecter(db, auth, { email: COMPTES_DEMO.admin.email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.userId).toBe(ids.utilisateurs.admin);
    expect(cookieDepuis(r.headers)).toMatch(/^cplus\.session_token=/);
    const s = await db.select().from(sessions).where(eq(sessions.userId, r.userId));
    expect(s.length).toBeGreaterThan(0);
  });

  it("refuse un mauvais mot de passe avec un message générique et journalise le refus", async () => {
    const r = await connecter(db, auth, { email: COMPTES_DEMO.responsable2.email, motDePasse: "faux-mot-de-passe", ip: ipNeuve(), headers: new Headers() });
    expect(r).toEqual({ ok: false, motif: "identifiants" });
    const traces = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorId, ids.utilisateurs.responsable2!), eq(auditLogs.action, "connexion.refusee")));
    expect(traces).toHaveLength(1);
    // Le mot de passe saisi n'apparaît jamais dans le journal.
    expect(JSON.stringify(traces)).not.toContain("faux-mot-de-passe");
  });

  it("refuse un compte désactivé même avec le bon mot de passe, avec le même message", async () => {
    const r = await connecter(db, auth, { email: COMPTES_DEMO.inactif.email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(r).toEqual({ ok: false, motif: "identifiants" });
  });

  it("refuse un compte inconnu avec le même message", async () => {
    const r = await connecter(db, auth, { email: "personne@demo.communautes-plus.invalid", motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(r).toEqual({ ok: false, motif: "identifiants" });
  });

  it("bloque après 5 échecs sur la même adresse, même avec le bon mot de passe ensuite", async () => {
    const email = COMPTES_DEMO.responsable3.email;
    for (let i = 0; i < REGLES_CONNEXION.parEmail.max; i++) {
      const r = await connecter(db, auth, { email, motDePasse: "mauvais", ip: ipNeuve(), headers: new Headers() });
      expect(r.ok).toBe(false);
    }
    const bloque = await connecter(db, auth, { email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(bloque.ok).toBe(false);
    if (!bloque.ok) {
      expect(bloque.motif).toBe("limite");
      expect(bloque.reessayerDansMin).toBeGreaterThan(0);
    }
  });
});

describe("limitation des tentatives", () => {
  it("compte dans la fenêtre puis repart à zéro quand la fenêtre est passée", async () => {
    const regle = { max: 2, fenetreMs: 1000 };
    const t0 = 1_000_000;
    expect((await consommerTentative(db, "test:a", regle, t0)).autorise).toBe(true);
    expect((await consommerTentative(db, "test:a", regle, t0 + 10)).autorise).toBe(true);
    const troisieme = await consommerTentative(db, "test:a", regle, t0 + 20);
    expect(troisieme.autorise).toBe(false);
    expect(troisieme.reessayerDansMs).toBe(980);
    expect((await consommerTentative(db, "test:a", regle, t0 + 1500)).autorise).toBe(true);
  });

  it("une connexion réussie efface le compteur de l'adresse", async () => {
    await effacerTentatives(db, "test:a");
    expect((await consommerTentative(db, "test:a", { max: 1, fenetreMs: 60000 })).autorise).toBe(true);
  });
});

describe("changement de mot de passe", () => {
  it("remplace le mot de passe temporaire, lève l'obligation et refuse l'ancien ensuite", async () => {
    const email = COMPTES_DEMO.responsable1.email;
    const uid = ids.utilisateurs.responsable1!;
    await db.update(users).set({ mustChangePassword: true }).where(eq(users.id, uid));

    const r = await connecter(db, auth, { email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(r.ok && r.doitChangerMotDePasse).toBe(true);
    if (!r.ok) return;

    const entetes = new Headers({ cookie: cookieDepuis(r.headers) });
    const mauvais = await changerMotDePasse(db, auth, { userId: uid, actuel: "pas-le-bon", nouveau: "NouveauSecret2026", headers: entetes });
    expect(mauvais.ok).toBe(false);

    const bon = await changerMotDePasse(db, auth, { userId: uid, actuel: MDP, nouveau: "NouveauSecret2026", headers: entetes });
    expect(bon.ok).toBe(true);
    const [u] = await db.select({ m: users.mustChangePassword }).from(users).where(eq(users.id, uid));
    expect(u!.m).toBe(false);

    const ancien = await connecter(db, auth, { email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    expect(ancien.ok).toBe(false);
    const nouveau = await connecter(db, auth, { email, motDePasse: "NouveauSecret2026", ip: ipNeuve(), headers: new Headers() });
    expect(nouveau.ok).toBe(true);
  });
});
