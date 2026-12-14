import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, conventions } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { joursAvant, normaliserSeuils, seuilAtteint, statutAffiche, transitionPermise } from "@/lib/conventions";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  archiverConvention,
  changerStatutConvention,
  chargerConvention,
  compterParStatut,
  creerConvention,
  deposerFichierConvention,
  listerConventions,
  lireSeuils,
  modifierConvention,
  modifierSeuils,
  optionsFormulaire,
  telechargerConvention,
} from "@/server/conventions";
import { creerStockageLocal } from "@/server/stockage/local";
import { creerStockageS3, signerV4 } from "@/server/stockage/s3";
import type { Stockage } from "@/server/stockage/types";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let stockage: Stockage;
let dossier: string;
let conventionResp1: string;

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

const PDF = new Uint8Array(Buffer.from("%PDF-1.7\nconvention fictive de démonstration\n"));
const DOCX = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...Buffer.from("....[Content_Types].xml....word/document.xml....")]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const NOTE_SECRETE = "Note interne confidentielle : montant négocié 1234";

const nouvelle = (sur: Record<string, unknown> = {}) => ({
  communityId: ids.communautes["lome-web-demo"],
  reference: "conv-test-001",
  purpose: "[DÉMO] Convention fictive de test pour des ateliers.",
  signedAt: "2026-01-15",
  startsAt: "2026-02-01",
  expiresAt: "2027-01-31",
  status: "active",
  internalNotes: NOTE_SECRETE,
  ...sur,
});

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  dossier = await mkdtemp(path.join(tmpdir(), "cplus-conv-"));
  stockage = creerStockageLocal(dossier);
  // Une convention qui concerne précisément une communauté de resp1.
  const [c] = await db.select({ id: conventions.id }).from(conventions).where(eq(conventions.communityId, ids.communautes["lome-web-demo"]!)).limit(1);
  conventionResp1 = c!.id;
}, 60_000);

afterAll(async () => {
  await fermer();
  await rm(dossier, { recursive: true, force: true });
});

describe("règles de statut", () => {
  const seuils = [90, 30, 7];
  it("déduit expire bientôt et expirée d'une convention active", () => {
    expect(statutAffiche({ status: "active", expiresAt: "2027-01-01" }, "2026-12-14", seuils)).toBe("expire_bientot");
    expect(statutAffiche({ status: "active", expiresAt: "2026-12-13" }, "2026-12-14", seuils)).toBe("expiree");
    expect(statutAffiche({ status: "active", expiresAt: "2027-06-01" }, "2026-12-14", seuils)).toBe("active");
    expect(statutAffiche({ status: "resiliee", expiresAt: "2026-01-01" }, "2026-12-14", seuils)).toBe("resiliee");
    expect(statutAffiche({ status: "en_preparation", expiresAt: "2026-01-01" }, "2026-12-14", seuils)).toBe("en_preparation");
  });

  it("trouve le seuil franchi", () => {
    expect(joursAvant("2026-12-26", "2026-12-14")).toBe(12);
    expect(seuilAtteint(12, seuils)).toBe(30);
    expect(seuilAtteint(7, seuils)).toBe(7);
    expect(seuilAtteint(120, seuils)).toBeNull();
    expect(seuilAtteint(-1, seuils)).toBeNull();
  });

  it("encadre les transitions et les seuils", () => {
    expect(transitionPermise("en_preparation", "active")).toBe(true);
    expect(transitionPermise("active", "resiliee")).toBe(true);
    expect(transitionPermise("resiliee", "active")).toBe(false);
    expect(transitionPermise("active", "en_preparation")).toBe(false);
    expect(normaliserSeuils("n'importe quoi")).toEqual([90, 30, 7]);
    expect(normaliserSeuils([7, 60, 7, 0, 999])).toEqual([60, 7]);
  });
});

describe("confidentialité : un responsable n'a accès à rien", () => {
  it("toutes les fonctions refusent, même pour la convention de sa propre communauté", async () => {
    const appels: [string, Promise<unknown>][] = [
      ["lister", listerConventions(db, resp1)],
      ["compter", compterParStatut(db, resp1)],
      ["options", optionsFormulaire(db, resp1)],
      ["fiche", chargerConvention(db, resp1, conventionResp1)],
      ["créer", creerConvention(db, resp1, nouvelle({ reference: "CONV-RESP" }))],
      ["modifier", modifierConvention(db, resp1, conventionResp1, nouvelle())],
      ["statut", changerStatutConvention(db, resp1, conventionResp1, "resiliee")],
      ["archiver", archiverConvention(db, resp1, conventionResp1, true)],
      ["déposer", deposerFichierConvention(db, stockage, resp1, conventionResp1, { nom: "c.pdf", octets: PDF })],
      ["télécharger", telechargerConvention(db, stockage, resp1, conventionResp1)],
      ["seuils", modifierSeuils(db, resp1, [60])],
    ];
    for (const [nom, p] of appels) expect([nom, await code(p)]).toEqual([nom, "interdit"]);
    const [c] = await db.select().from(conventions).where(eq(conventions.id, conventionResp1));
    expect(c!.status).not.toBe("resiliee");
    expect(c!.archivedAt).toBeNull();
  });
});

describe("gestion par l'Institut", () => {
  it("répartit les conventions du seed par statut affiché", async () => {
    expect(await compterParStatut(db, admin)).toEqual({ en_preparation: 1, active: 1, expire_bientot: 3, expiree: 1, resiliee: 1 });
    const r = await listerConventions(db, admin, { statut: "expiree" });
    expect(r.lignes.map((l) => l.reference)).toEqual(["CONV-DEMO-005"]);
  });

  it("crée, refuse les doublons et les incohérences", async () => {
    const { id } = await creerConvention(db, admin, nouvelle());
    expect((await chargerConvention(db, admin, id, { journaliser: false })).convention.reference).toBe("CONV-TEST-001");
    expect(await code(creerConvention(db, admin, nouvelle({ reference: "Conv-Test-001" })))).toBe("metier");
    expect(await code(creerConvention(db, admin, nouvelle({ reference: "CONV-2", signedAt: null })))).toBe("validation");
    expect(await code(creerConvention(db, admin, nouvelle({ reference: "CONV-3", expiresAt: "2026-01-01" })))).toBe("validation");
    expect(await code(creerConvention(db, admin, nouvelle({ reference: "CONV-4", status: "resiliee" })))).toBe("validation");
    // Le suivi ne peut pas être confié à un responsable de communauté.
    expect(await code(creerConvention(db, admin, nouvelle({ reference: "CONV-5", followUpUserId: resp1.id })))).toBe("metier");
  });

  it("applique les transitions de statut", async () => {
    const { id } = await creerConvention(db, admin, nouvelle({ reference: "CONV-PREP", status: "en_preparation", signedAt: null }));
    expect(await code(changerStatutConvention(db, admin, id, "active"))).toBe("metier");
    await modifierConvention(db, admin, id, nouvelle({ reference: "CONV-PREP" }));
    await changerStatutConvention(db, admin, id, "active");
    await changerStatutConvention(db, admin, id, "resiliee");
    expect(await code(changerStatutConvention(db, admin, id, "active"))).toBe("metier");
  });

  it("garde un seul fichier, contrôle son type et journalise sans fuite", async () => {
    const { id } = await creerConvention(db, admin, nouvelle({ reference: "CONV-FICHIER" }));
    expect(await code(deposerFichierConvention(db, stockage, admin, id, { nom: "photo.png", octets: PNG }))).toBe("metier");
    expect(await code(deposerFichierConvention(db, stockage, admin, id, { nom: "faux.pdf", octets: PNG }))).toBe("metier");

    await deposerFichierConvention(db, stockage, admin, id, { nom: "convention signée.pdf", octets: PDF });
    await deposerFichierConvention(db, stockage, admin, id, { nom: "convention v2.docx", octets: DOCX });
    expect(await readdir(path.join(dossier, "conventions", id))).toHaveLength(1);

    const f = await telechargerConvention(db, stockage, admin, id);
    expect(f.nom).toBe("convention v2.docx");
    expect(Buffer.from(f.octets).equals(Buffer.from(DOCX))).toBe(true);
    const fiche = await chargerConvention(db, admin, id);
    expect(fiche.aFichier).toBe(true);
    expect(fiche.convention).not.toHaveProperty("privateStorageKey");

    const journal = await db
      .select({ action: auditLogs.action, metadonnees: auditLogs.metadata })
      .from(auditLogs)
      .where(and(eq(auditLogs.resourceType, "convention"), eq(auditLogs.resourceId, id)));
    expect(journal.map((j) => j.action).sort()).toEqual([
      "convention.consultee",
      "convention.creee",
      "convention.fichier_ajoute",
      "convention.fichier_remplace",
      "convention.telechargee",
    ]);
    const brut = JSON.stringify(journal);
    expect(brut).not.toContain("confidentielle");
    expect(brut).not.toContain("conventions/");
  });

  it("archive puis restaure, et bloque les modifications entre-temps", async () => {
    const { id } = await creerConvention(db, admin, nouvelle({ reference: "CONV-ARCH" }));
    await archiverConvention(db, admin, id, true);
    expect((await listerConventions(db, admin, { recherche: "CONV-ARCH" })).total).toBe(0);
    expect((await listerConventions(db, admin, { recherche: "CONV-ARCH", archivees: true })).total).toBe(1);
    expect(await code(changerStatutConvention(db, admin, id, "resiliee"))).toBe("metier");
    await archiverConvention(db, admin, id, false);
    expect((await listerConventions(db, admin, { recherche: "CONV-ARCH" })).total).toBe(1);
  });

  it("enregistre des seuils d'alerte valides", async () => {
    expect(await code(modifierSeuils(db, admin, [30, 30]))).toBe("validation");
    expect(await code(modifierSeuils(db, admin, [0]))).toBe("validation");
    await modifierSeuils(db, admin, [15, 60]);
    expect(await lireSeuils(db)).toEqual([60, 15]);
    await modifierSeuils(db, admin, [90, 30, 7]);
  });
});

describe("pilote S3", () => {
  it("reproduit la signature de l'exemple officiel AWS (GET Object)", () => {
    const auth = signerV4({
      methode: "GET",
      chemin: "/test.txt",
      entetes: {
        host: "examplebucket.s3.amazonaws.com",
        range: "bytes=0-9",
        "x-amz-content-sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "x-amz-date": "20130524T000000Z",
      },
      hashCorps: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      region: "us-east-1",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    });
    expect(auth).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });

  it("adresse le bucket privé en chemin et refuse une clé forgée", async () => {
    const appels: { url: string; methode: string; auth: string }[] = [];
    const faux = (async (url: string, init: RequestInit) => {
      appels.push({ url, methode: String(init.method), auth: String((init.headers as Record<string, string>).authorization) });
      return new Response(init.method === "GET" ? "contenu" : null, { status: 200 });
    }) as unknown as typeof fetch;
    const s3 = creerStockageS3(
      { endpoint: "https://compte.r2.example.invalid", region: "auto", bucket: "prive", accessKeyId: "CLE-FICTIVE", secretAccessKey: "secret-fictif" },
      faux,
    );
    const cle = "conventions/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222";
    await s3.deposer(cle, PDF, "application/pdf");
    expect(Buffer.from(await s3.lire(cle)).toString()).toBe("contenu");
    expect(appels[0]!.url).toBe(`https://compte.r2.example.invalid/prive/${cle}`);
    expect(appels[0]!.auth).toMatch(/^AWS4-HMAC-SHA256 Credential=CLE-FICTIVE\/\d{8}\/auto\/s3\/aws4_request/);
    await expect(s3.lire("conventions/../../autre-bucket/x")).rejects.toThrow();
  });
});
