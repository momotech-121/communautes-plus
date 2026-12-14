import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, communities } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { slugDepuisNom } from "@/lib/validation/communautes";
import {
  archiverCommunaute,
  chargerFicheCommunaute,
  creerCommunaute,
  listerCommunautes,
  listerResponsablesAttribuables,
  modifierCommunaute,
  restaurerCommunaute,
} from "@/server/communautes";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let resp2: Acteur;

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof Error && e.name === "ZodError") return "validation";
    throw e;
  }
};

const base = {
  description: "[DÉMO] Communauté fictive de test.",
  domains: ["Logiciel libre"],
  status: "active",
};

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("isolation du répertoire", () => {
  it("un responsable ne liste que ses communautés, même en cherchant le nom d'une autre", async () => {
    const tout = await listerCommunautes(db, resp2);
    expect(tout.lignes.map((l) => l.id)).toEqual([ids.communautes["cybersecurite-lome-demo"]]);
    const recherche = await listerCommunautes(db, resp2, { recherche: "Lomé Web" });
    expect(recherche.total).toBe(0);
  });

  it("un responsable ne voit pas les archives, même en demandant le filtre", async () => {
    const r = await listerCommunautes(db, resp1, { archivees: true });
    expect(r.lignes.every((l) => l.archiveeLe === null)).toBe(true);
  });

  it("la fiche d'une autre communauté répond introuvable ; la sienne s'ouvre sans historique d'audit", async () => {
    expect(await code(chargerFicheCommunaute(db, resp2, ids.communautes["lome-web-demo"]!))).toBe("introuvable");
    const fiche = await chargerFicheCommunaute(db, resp2, ids.communautes["cybersecurite-lome-demo"]!);
    expect(fiche.historique).toEqual([]);
    expect(fiche.champsModifiables).not.toContain("name");
  });

  it("l'administrateur voit tout, archives comprises", async () => {
    const actives = await listerCommunautes(db, admin);
    expect(actives.total).toBe(6);
    const archives = await listerCommunautes(db, admin, { archivees: true });
    expect(archives.lignes.map((l) => l.slug)).toEqual(["ancien-club-demo"]);
  });

  it("filtre par domaine et pagine", async () => {
    const cyber = await listerCommunautes(db, admin, { domaine: "Cybersécurité" });
    expect(cyber.lignes.map((l) => l.slug)).toEqual(["cybersecurite-lome-demo"]);
    const page9 = await listerCommunautes(db, admin, { page: 9 });
    expect(page9.page).toBe(1); // ramené à la dernière page existante
  });
});

describe("modification selon le rôle", () => {
  it("un responsable modifie la présentation de sa communauté", async () => {
    const id = ids.communautes["cybersecurite-lome-demo"]!;
    await modifierCommunaute(db, resp2, id, { description: "[DÉMO] Nouvelle présentation.", estimatedMembers: 70 });
    const [c] = await db.select().from(communities).where(eq(communities.id, id));
    expect(c!.description).toBe("[DÉMO] Nouvelle présentation.");
    expect(c!.estimatedMembers).toBe(70);
  });

  it("un responsable ne peut changer ni le nom, ni le statut, ni les domaines", async () => {
    const id = ids.communautes["cybersecurite-lome-demo"]!;
    expect(await code(modifierCommunaute(db, resp2, id, { name: "Piratage" }))).toBe("interdit");
    expect(await code(modifierCommunaute(db, resp2, id, { status: "inactive" }))).toBe("interdit");
    expect(await code(modifierCommunaute(db, resp2, id, { domains: ["Données et IA"] }))).toBe("interdit");
    const [c] = await db.select().from(communities).where(eq(communities.id, id));
    expect(c!.name).toBe("Cyber Sécurité Lomé Démo");
    expect(c!.status).toBe("active");
  });

  it("un responsable ne peut pas modifier la communauté d'un autre (introuvable)", async () => {
    expect(await code(modifierCommunaute(db, resp2, ids.communautes["lome-web-demo"]!, { description: "x" }))).toBe("introuvable");
  });

  it("un responsable ne peut ni créer, ni archiver, ni restaurer, ni voir les comptes attribuables", async () => {
    expect(await code(creerCommunaute(db, resp1, { ...base, name: "Pirate Démo" }))).toBe("interdit");
    expect(await code(archiverCommunaute(db, resp1, ids.communautes["lome-web-demo"]!))).toBe("interdit");
    expect(await code(restaurerCommunaute(db, resp1, ids.communautes["lome-web-demo"]!))).toBe("interdit");
    expect(await code(listerResponsablesAttribuables(db, resp1, ids.communautes["lome-web-demo"]!))).toBe("interdit");
  });

  it("la modification est journalisée sans les valeurs saisies", async () => {
    const lignes = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "communaute.modifiee"), eq(auditLogs.resourceId, ids.communautes["cybersecurite-lome-demo"]!)));
    expect(lignes.length).toBeGreaterThan(0);
    expect(JSON.stringify(lignes)).not.toContain("Nouvelle présentation");
    const refus = await db.select().from(auditLogs).where(eq(auditLogs.action, "acces.refuse"));
    expect(refus).toHaveLength(0); // les refus sont journalisés par la couche action, pas par le service
  });
});

describe("création, doublons et archivage", () => {
  it("crée une communauté avec un identifiant public déduit du nom", async () => {
    const r = await creerCommunaute(db, admin, { ...base, name: "Développeurs Kara Démo" });
    const [c] = await db.select().from(communities).where(eq(communities.id, r.id));
    expect(c!.slug).toBe("developpeurs-kara-demo");
    expect(slugDepuisNom("  Données & IA — Togo ")).toBe("donnees-ia-togo");
  });

  it("refuse un nom déjà pris parmi les actives, sans tenir compte de la casse, et un identifiant déjà pris", async () => {
    expect(await code(creerCommunaute(db, admin, { ...base, name: "LOMÉ WEB DÉMO" }))).toBe("metier");
    expect(await code(creerCommunaute(db, admin, { ...base, name: "Autre Nom", slug: "lome-web-demo" }))).toBe("metier");
  });

  it("refuse les entrées invalides", async () => {
    expect(await code(creerCommunaute(db, admin, { ...base, name: "Sans Domaine", domains: [] }))).toBe("validation");
    expect(await code(creerCommunaute(db, admin, { ...base, name: "Domaine Inventé", domains: ["Astrologie"] }))).toBe("validation");
    expect(await code(creerCommunaute(db, admin, { ...base, name: "Lien Douteux", socialLinks: { site: "javascript:alert(1)" } }))).toBe("validation");
    expect(await code(creerCommunaute(db, admin, { ...base, name: "Lien Http", socialLinks: { site: "http://exemple.invalid" } }))).toBe("validation");
  });

  it("archiver retire l'accès au responsable ; restaurer est bloqué si le nom a été repris", async () => {
    const id = ids.communautes["donnees-ia-togo-demo"]!;
    expect((await chargerActeur(db, resp1.id))!.communauteIds).toContain(id);

    await archiverCommunaute(db, admin, id);
    const resp1Apres = (await chargerActeur(db, resp1.id))!;
    expect(resp1Apres.communauteIds).not.toContain(id);
    expect(await code(chargerFicheCommunaute(db, resp1Apres, id))).toBe("introuvable");
    expect(await code(archiverCommunaute(db, admin, id))).toBe("introuvable"); // déjà archivée

    const remplacante = await creerCommunaute(db, admin, { ...base, name: "Données et IA Togo Démo", slug: "donnees-ia-togo-bis" });
    expect(await code(restaurerCommunaute(db, admin, id))).toBe("metier");

    await archiverCommunaute(db, admin, remplacante.id);
    await restaurerCommunaute(db, admin, id);
    expect((await chargerActeur(db, resp1.id))!.communauteIds).toContain(id);

    const traces = await db.select({ action: auditLogs.action }).from(auditLogs).where(eq(auditLogs.resourceId, id));
    expect(traces.map((t) => t.action)).toEqual(expect.arrayContaining(["communaute.archivee", "communaute.restauree"]));
  });
});
