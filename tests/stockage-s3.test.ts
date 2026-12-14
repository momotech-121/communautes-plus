import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creerStockageS3, signerV4 } from "@/server/stockage/s3";

// Faux serveur S3 en mémoire, sur un vrai port : il reçoit la requête HTTP réellement
// émise par le pilote, recalcule la signature à partir des en-têtes arrivés et du corps
// reçu, et refuse tout écart. On vérifie ainsi que ce qui est signé est bien ce qui part.

const IDENTIFIANTS = { accessKeyId: "CLE-DE-TEST", secretAccessKey: "secret-de-test" };
const REGION = "auto";
const objets = new Map<string, { corps: Buffer; type: string }>();
let serveur: Server;
let endpoint: string;
let refus: string[] = [];

function verifier(methode: string, chemin: string, entetes: Record<string, string | string[] | undefined>, corps: Buffer) {
  const auth = String(entetes.authorization ?? "");
  const signes = /SignedHeaders=([^,]+)/.exec(auth)?.[1]?.split(";") ?? [];
  if (!signes.includes("host")) return "host non signé";
  const hash = createHash("sha256").update(corps).digest("hex");
  if (entetes["x-amz-content-sha256"] !== hash) return "empreinte du corps différente";
  const recues = Object.fromEntries(signes.map((n) => [n, String(entetes[n] ?? "")]));
  const attendue = signerV4({ methode, chemin, entetes: recues, hashCorps: hash, region: REGION, ...IDENTIFIANTS });
  return attendue === auth ? null : "signature invalide";
}

beforeAll(async () => {
  serveur = createServer((req, res) => {
    const morceaux: Buffer[] = [];
    req.on("data", (m: Buffer) => morceaux.push(m));
    req.on("end", () => {
      const corps = Buffer.concat(morceaux);
      const chemin = req.url ?? "/";
      const motif = verifier(req.method ?? "", chemin, req.headers, corps);
      if (motif) {
        refus.push(motif);
        res.writeHead(403).end("<Error><Code>SignatureDoesNotMatch</Code></Error>");
        return;
      }
      if (req.method === "PUT") {
        objets.set(chemin, { corps, type: String(req.headers["content-type"] ?? "") });
        res.writeHead(200).end();
      } else if (req.method === "GET") {
        const o = objets.get(chemin);
        if (!o) res.writeHead(404).end("<Error><Code>NoSuchKey</Code></Error>");
        else res.writeHead(200, { "content-type": o.type }).end(o.corps);
      } else if (req.method === "DELETE") {
        res.writeHead(objets.delete(chemin) ? 204 : 404).end();
      } else res.writeHead(405).end();
    });
  });
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  endpoint = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
});

afterAll(async () => new Promise<void>((ok) => serveur.close(() => ok())));

const CLE = "conventions/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222";
const PDF = new Uint8Array(Buffer.from("%PDF-1.7\nfichier de test\n%%EOF"));

describe("pilote S3 contre un serveur HTTP réel", () => {
  it("dépose, relit à l'identique puis supprime, chaque requête étant signée correctement", async () => {
    refus = [];
    const s3 = creerStockageS3({ endpoint, region: REGION, bucket: "prive", ...IDENTIFIANTS });
    await s3.deposer(CLE, PDF, "application/pdf");
    expect(objets.get(`/prive/${CLE}`)?.type).toBe("application/pdf");
    expect(Buffer.from(await s3.lire(CLE)).equals(Buffer.from(PDF))).toBe(true);
    await s3.supprimer(CLE);
    await expect(s3.lire(CLE)).rejects.toThrow(/HTTP 404/);
    // Supprimer un objet déjà absent n'est pas une erreur.
    await s3.supprimer(CLE);
    expect(refus).toEqual([]);
  });

  it("fonctionne derrière un chemin de base (endpoint avec préfixe)", async () => {
    refus = [];
    const s3 = creerStockageS3({ endpoint: `${endpoint}/stockage/`, region: REGION, bucket: "prive", ...IDENTIFIANTS });
    await s3.deposer(CLE, PDF, "application/pdf");
    expect(objets.has(`/stockage/prive/${CLE}`)).toBe(true);
    expect(refus).toEqual([]);
  });

  it("échoue proprement avec un mauvais secret, sans citer la clé du fichier", async () => {
    refus = [];
    const s3 = creerStockageS3({ endpoint, region: REGION, bucket: "prive", accessKeyId: IDENTIFIANTS.accessKeyId, secretAccessKey: "faux" });
    const erreur = await s3.deposer(CLE, PDF, "application/pdf").catch((e: Error) => e);
    expect(erreur).toBeInstanceOf(Error);
    expect((erreur as Error).message).toBe("Stockage S3 : PUT refusé (HTTP 403)");
    expect(refus).toEqual(["signature invalide"]);
  });
});
