import { createHash, createHmac } from "node:crypto";
import { verifierCle, type Stockage } from "./types";

// Pilote S3 minimal (PUT, GET, DELETE) signé en AWS Signature V4, sans SDK.
// Compatible avec AWS S3, Cloudflare R2, MinIO... en adressage « chemin » :
// https://<endpoint>/<bucket>/<clé>. Le bucket doit rester privé : l'application
// relit chaque fichier elle-même après contrôle des droits, aucune URL n'est donnée au navigateur.

export type ConfigS3 = { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };

const sha256 = (d: string | Uint8Array) => createHash("sha256").update(d).digest("hex");
const hmac = (k: string | Buffer, d: string) => createHmac("sha256", k).update(d).digest();

/** Encodage URI exigé par SigV4 (RFC 3986), « / » conservé dans les chemins. */
export const encoderChemin = (p: string) =>
  p
    .split("/")
    .map((s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join("/");

/**
 * Calcule l'en-tête Authorization. Exporté pour être testé contre l'exemple officiel AWS.
 * `entetes` doit contenir host, x-amz-date et x-amz-content-sha256.
 */
export function signerV4(p: {
  methode: string;
  chemin: string;
  entetes: Record<string, string>;
  hashCorps: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}) {
  const dateHeure = p.entetes["x-amz-date"]!;
  const jour = dateHeure.slice(0, 8);
  const noms = Object.keys(p.entetes)
    .map((k) => k.toLowerCase())
    .sort();
  const canoniques = noms.map((k) => `${k}:${String(p.entetes[k]).trim().replace(/\s+/g, " ")}\n`).join("");
  const signes = noms.join(";");
  const requete = [p.methode, p.chemin, "", canoniques, signes, p.hashCorps].join("\n");
  const portee = `${jour}/${p.region}/s3/aws4_request`;
  const aSigner = ["AWS4-HMAC-SHA256", dateHeure, portee, sha256(requete)].join("\n");
  const cle = hmac(hmac(hmac(hmac(`AWS4${p.secretAccessKey}`, jour), p.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", cle).update(aSigner).digest("hex");
  return `AWS4-HMAC-SHA256 Credential=${p.accessKeyId}/${portee}, SignedHeaders=${signes}, Signature=${signature}`;
}

export function creerStockageS3(config: ConfigS3, fetcher: typeof fetch = fetch): Stockage {
  const base = new URL(config.endpoint);

  async function requete(methode: "PUT" | "GET" | "DELETE", cle: string, corps?: Uint8Array, mime?: string) {
    verifierCle(cle);
    const chemin = encoderChemin(`${base.pathname.replace(/\/$/, "")}/${config.bucket}/${cle}`);
    const hashCorps = sha256(corps ?? "");
    const entetes: Record<string, string> = {
      host: base.host,
      "x-amz-content-sha256": hashCorps,
      "x-amz-date": new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
      ...(mime ? { "content-type": mime } : {}),
    };
    const authorization = signerV4({ methode, chemin, entetes, hashCorps, ...config });
    const { host: _host, ...envoyes } = entetes;
    void _host;
    const reponse = await fetcher(`${base.protocol}//${base.host}${chemin}`, {
      method: methode,
      headers: { ...envoyes, authorization },
      body: corps ? Buffer.from(corps) : undefined,
      cache: "no-store",
    });
    if (!reponse.ok && !(methode === "DELETE" && reponse.status === 404)) {
      // Le corps d'erreur S3 peut citer la clé : on ne journalise que le code HTTP.
      throw new Error(`Stockage S3 : ${methode} refusé (HTTP ${reponse.status})`);
    }
    return reponse;
  }

  return {
    async deposer(cle, octets, mime) {
      await requete("PUT", cle, octets, mime);
    },
    async lire(cle) {
      const r = await requete("GET", cle);
      return new Uint8Array(await r.arrayBuffer());
    },
    async supprimer(cle) {
      await requete("DELETE", cle);
    },
  };
}
