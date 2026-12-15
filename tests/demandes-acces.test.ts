import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { accessRequests, auditLogs, communities, users } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  accepterDemande,
  compterDemandesEnAttente,
  deposerDemande,
  listerDemandes,
  REGLES_DEMANDE,
  refuserDemande,
} from "@/server/demandes-acces";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let ipSuivante = 0;
const ip = () => `198.51.100.${++ipSuivante}`;

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof ZodError) return "validation";
    return "autre";
  }
};

const demande = (email: string, extra: Record<string, unknown> = {}) => ({
  nom: "Akosua Démo",
  email,
  communaute: "Club Robotique Démo",
  role: "Coordinatrice",
  message: "Nous organisons des ateliers mensuels.",
  consentement: true,
  ...extra,
});

const demandeParEmail = async (email: string) => {
  const [d] = await db.select().from(accessRequests).where(eq(accessRequests.email, email));
  return d;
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

describe("dépôt public", () => {
  it("enregistre une demande en attente, adresse normalisée, sans adresse ni IP dans le journal", async () => {
    const r = await deposerDemande(db, demande("  Akosua@Exemple.INVALID "), "203.0.113.7");
    expect(r).toEqual({ statut: "recue" });
    const d = await demandeParEmail("akosua@exemple.invalid");
    expect(d!.status).toBe("en_attente");
    expect(d!.communityName).toBe("Club Robotique Démo");

    const trace = (await db.select().from(auditLogs).where(eq(auditLogs.resourceId, d!.id)))[0]!;
    expect(trace.action).toBe("demande_acces.recue");
    expect(trace.actorId).toBeNull();
    expect(JSON.stringify(trace)).not.toMatch(/akosua|203\.0\.113/i);
  });

  it("répond pareil pour une adresse qui a déjà un compte, sans rien créer", async () => {
    const email = "admin@demo.communautes-plus.invalid";
    expect(await deposerDemande(db, demande(email), ip())).toEqual({ statut: "recue" });
    expect(await demandeParEmail(email)).toBeUndefined();
  });

  it("ne crée qu'une demande en attente par adresse", async () => {
    const email = "doublon@exemple.invalid";
    expect(await deposerDemande(db, demande(email), ip())).toEqual({ statut: "recue" });
    expect(await deposerDemande(db, demande(email, { nom: "Autre Nom" }), ip())).toEqual({ statut: "recue" });
    expect(await db.select().from(accessRequests).where(eq(accessRequests.email, email))).toHaveLength(1);
  });

  it("refuse une saisie incomplète ou démesurée", async () => {
    expect(await codeDe(deposerDemande(db, demande("sans-accord@exemple.invalid", { consentement: false }), ip()))).toBe("validation");
    expect(await codeDe(deposerDemande(db, demande("pas-une-adresse"), ip()))).toBe("validation");
    expect(await codeDe(deposerDemande(db, demande("long@exemple.invalid", { message: "x".repeat(1001) }), ip()))).toBe("validation");
    expect(await codeDe(deposerDemande(db, demande("vide@exemple.invalid", { communaute: " " }), ip()))).toBe("validation");
    expect(await demandeParEmail("long@exemple.invalid")).toBeUndefined();
  });

  it("limite les envois répétés depuis une même adresse IP", async () => {
    const meme = "192.0.2.50";
    for (let i = 0; i < REGLES_DEMANDE.parIp.max; i++) {
      expect((await deposerDemande(db, demande(`rafale${i}@exemple.invalid`), meme)).statut).toBe("recue");
    }
    const bloque = await deposerDemande(db, demande("rafale-de-trop@exemple.invalid"), meme);
    expect(bloque.statut).toBe("limite");
    expect(await demandeParEmail("rafale-de-trop@exemple.invalid")).toBeUndefined();
  });
});

describe("traitement réservé à l'administrateur", () => {
  it("un responsable ne peut ni lister, ni accepter, ni refuser ; la demande reste en attente", async () => {
    await deposerDemande(db, demande("cible-resp@exemple.invalid"), ip());
    const d = (await demandeParEmail("cible-resp@exemple.invalid"))!;
    expect(await codeDe(listerDemandes(db, resp1))).toBe("interdit");
    expect(await codeDe(accepterDemande(db, resp1, d.id, { nom: "X Y", communauteIds: [] }))).toBe("interdit");
    expect(await codeDe(refuserDemande(db, resp1, d.id))).toBe("interdit");
    expect(await compterDemandesEnAttente(db, resp1)).toBe(0);
    expect((await demandeParEmail("cible-resp@exemple.invalid"))!.status).toBe("en_attente");
  });

  it("un administrateur désactivé est refusé", async () => {
    expect(await codeDe(listerDemandes(db, { ...admin, statut: "desactive" }))).toBe("interdit");
  });
});

describe("acceptation et refus", () => {
  it("accepter crée un responsable rattaché, au mot de passe temporaire jamais journalisé", async () => {
    await deposerDemande(db, demande("accepte@exemple.invalid"), ip());
    const d = (await demandeParEmail("accepte@exemple.invalid"))!;
    const communaute = ids.communautes["lome-web-demo"]!;
    const r = await accepterDemande(db, admin, d.id, { nom: " Akosua Démo Corrigée ", communauteIds: [communaute] });

    const [u] = await db.select().from(users).where(eq(users.id, r.id));
    expect(u).toMatchObject({ role: "responsable", status: "actif", mustChangePassword: true, name: "Akosua Démo Corrigée" });
    expect((await chargerActeur(db, r.id))!.communauteIds).toEqual([communaute]);

    const apres = (await demandeParEmail("accepte@exemple.invalid"))!;
    expect(apres).toMatchObject({ status: "acceptee", userId: r.id, decidedBy: admin.id });

    const journal = await db.select().from(auditLogs);
    expect(JSON.stringify(journal)).not.toContain(r.motDePasseTemporaire);
    expect(journal.some((l) => l.action === "demande_acces.acceptee" && l.resourceId === d.id)).toBe(true);
    expect(journal.some((l) => l.action === "utilisateur.cree" && l.resourceId === r.id)).toBe(true);
  });

  it("une demande déjà traitée ne peut être ni acceptée de nouveau ni refusée", async () => {
    const d = (await demandeParEmail("accepte@exemple.invalid"))!;
    expect(await codeDe(accepterDemande(db, admin, d.id, { nom: "Encore", communauteIds: [] }))).toBe("metier");
    expect(await codeDe(refuserDemande(db, admin, d.id))).toBe("metier");
    expect(await db.select().from(users).where(eq(users.email, "accepte@exemple.invalid"))).toHaveLength(1);
  });

  it("si la création échoue, rien n'est gardé : pas de compte, demande toujours en attente", async () => {
    await deposerDemande(db, demande("annulation@exemple.invalid"), ip());
    const d = (await demandeParEmail("annulation@exemple.invalid"))!;
    const [archivee] = await db.select({ id: communities.id }).from(communities).where(eq(communities.slug, "ancien-club-demo"));
    expect(await codeDe(accepterDemande(db, admin, d.id, { nom: "Annulation Démo", communauteIds: [archivee!.id] }))).toBe("metier");
    expect(await db.select().from(users).where(eq(users.email, "annulation@exemple.invalid"))).toHaveLength(0);
    expect((await demandeParEmail("annulation@exemple.invalid"))!.status).toBe("en_attente");
  });

  it("refuser efface le message libre et garde la trace de la décision", async () => {
    await deposerDemande(db, demande("refus@exemple.invalid"), ip());
    const d = (await demandeParEmail("refus@exemple.invalid"))!;
    await refuserDemande(db, admin, d.id);
    const apres = (await demandeParEmail("refus@exemple.invalid"))!;
    expect(apres).toMatchObject({ status: "refusee", message: null, roleInCommunity: null, decidedBy: admin.id });
    expect(await db.select().from(users).where(eq(users.email, "refus@exemple.invalid"))).toHaveLength(0);
  });

  it("une demande refusée ne peut plus être acceptée", async () => {
    const d = (await demandeParEmail("refus@exemple.invalid"))!;
    expect(await codeDe(accepterDemande(db, admin, d.id, { nom: "Refus Démo", communauteIds: [] }))).toBe("metier");
    expect(await db.select().from(users).where(eq(users.email, "refus@exemple.invalid"))).toHaveLength(0);
    expect((await demandeParEmail("refus@exemple.invalid"))!.status).toBe("refusee");
  });

  it("la file ne montre que les demandes en attente, la plus ancienne d'abord", async () => {
    const file = await listerDemandes(db, admin);
    expect(file.every((d) => d.statut === "en_attente")).toBe(true);
    expect(file.map((d) => d.email)).not.toContain("refus@exemple.invalid");
    expect(await compterDemandesEnAttente(db, admin)).toBe(file.length);
    const dates = file.map((d) => d.creeeLe.getTime());
    expect([...dates].sort((a, b) => a - b)).toEqual(dates);
  });

  it("une demande inconnue répond introuvable", async () => {
    expect(await codeDe(refuserDemande(db, admin, "00000000-0000-4000-8000-000000000000"))).toBe("introuvable");
  });
});
