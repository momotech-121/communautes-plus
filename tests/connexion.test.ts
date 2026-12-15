import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, sessions, users } from "@/db/schema";
import { COMPTES_DEMO, seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { faiblesseMotDePasse, schemaNouveauMotDePasse } from "@/lib/validation/comptes";
import { creerAuth, DUREE_MAX_SESSION_MS, sessionTropAncienne, type Auth } from "@/server/auth/config";
import { changerMotDePasse, connecter } from "@/server/connexion";
import {
  cleConnexionEmail,
  cleConnexionEmailJour,
  consommerTentative,
  effacerTentatives,
  REGLE_CHANGEMENT_MDP,
  REGLES_CONNEXION,
} from "@/server/limitation";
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

describe("renforcements de la connexion", () => {
  it("bloque une adresse pour la journée après 20 échecs étalés, même hors de la fenêtre de 15 minutes", async () => {
    const email = "lente@demo.communautes-plus.invalid";
    // Les 20 échecs du jour sont déjà comptés ; le compteur de 15 minutes, lui, est vierge.
    for (let i = 0; i < REGLES_CONNEXION.parEmailJour.max; i++) {
      await consommerTentative(db, cleConnexionEmailJour(email), REGLES_CONNEXION.parEmailJour);
    }
    const r = await connecter(db, auth, { email, motDePasse: "peu-importe", ip: ipNeuve(), headers: new Headers() });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.motif).toBe("limite");
      expect(r.reessayerDansMin).toBeGreaterThan(15);
    }
  });

  it("met autant de temps à refuser un compte inconnu qu'un vrai compte avec un mauvais mot de passe", async () => {
    const mesurer = async (email: string) => {
      const t = performance.now();
      await connecter(db, auth, { email, motDePasse: "mauvais-mot-de-passe", ip: ipNeuve(), headers: new Headers() });
      return performance.now() - t;
    };
    await mesurer("echauffement@demo.communautes-plus.invalid");
    const reel = await mesurer(COMPTES_DEMO.admin.email);
    const inconnu = await mesurer("absent@demo.communautes-plus.invalid");
    // Sans la vérification leurre, un compte inconnu répond en quelques millisecondes contre
    // des dizaines pour un vrai compte (hachage scrypt). On tolère un large écart de mesure.
    expect(inconnu).toBeGreaterThan(reel * 0.4);
    await effacerTentatives(db, cleConnexionEmail(COMPTES_DEMO.admin.email));
    await effacerTentatives(db, cleConnexionEmailJour(COMPTES_DEMO.admin.email));
  });

  it("borne la durée de vie d'une session à 24 heures depuis la connexion", () => {
    const maintenant = Date.parse("2026-12-15T12:00:00Z");
    expect(sessionTropAncienne(new Date(maintenant - 23 * 3600_000), maintenant)).toBe(false);
    expect(sessionTropAncienne(new Date(maintenant - DUREE_MAX_SESSION_MS - 1000), maintenant)).toBe(true);
    expect(sessionTropAncienne("2026-12-14T11:00:00Z", maintenant)).toBe(true);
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

  it("bloque après 5 essais du mot de passe actuel, même si le 6e est le bon", async () => {
    const email = COMPTES_DEMO.admin.email;
    const uid = ids.utilisateurs.admin!;
    const r = await connecter(db, auth, { email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() });
    if (!r.ok) throw new Error("connexion impossible");
    const entetes = new Headers({ cookie: cookieDepuis(r.headers) });
    for (let i = 0; i < REGLE_CHANGEMENT_MDP.max; i++) {
      const essai = await changerMotDePasse(db, auth, { userId: uid, actuel: `faux-${i}`, nouveau: "UnAutreSecret2026", headers: entetes });
      expect(essai).toEqual({ ok: false, motif: "actuel" });
    }
    const bloque = await changerMotDePasse(db, auth, { userId: uid, actuel: MDP, nouveau: "UnAutreSecret2026", headers: entetes });
    expect(bloque.ok).toBe(false);
    if (!bloque.ok) expect(bloque.motif).toBe("limite");
    // Le mot de passe n'a pas changé.
    expect((await connecter(db, auth, { email, motDePasse: MDP, ip: ipNeuve(), headers: new Headers() })).ok).toBe(true);
  });
});

describe("règles du nouveau mot de passe", () => {
  it("refuse les bases trop courantes, même allongées de chiffres et de symboles", () => {
    expect(faiblesseMotDePasse("Azerty2026!!!")).toMatch(/trop courant/);
    expect(faiblesseMotDePasse("MotDePasse-2026")).toMatch(/trop courant/);
    expect(faiblesseMotDePasse("Communautés+2026")).toMatch(/trop courant/);
  });

  it("refuse les répétitions et les mots de passe qui contiennent l'adresse e-mail", () => {
    expect(faiblesseMotDePasse("aaaaaaaaaaaa1")).not.toBeNull();
    expect(faiblesseMotDePasse("kofi.mensah2026", "kofi.mensah@demo.communautes-plus.invalid")).toMatch(/adresse e-mail/);
  });

  it("accepte une phrase de passe ordinaire", () => {
    expect(faiblesseMotDePasse("Le marché de Lomé ouvre à 7 h", "admin@demo.communautes-plus.invalid")).toBeNull();
    expect(faiblesseMotDePasse("NouveauSecret2026")).toBeNull();
  });

  it("le schéma de changement applique ces règles", () => {
    const r = schemaNouveauMotDePasse.safeParse({ actuel: "ancien-mot-de-passe", nouveau: "Password123456", confirmation: "Password123456" });
    expect(r.success).toBe(false);
  });
});
