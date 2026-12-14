import { randomUUID } from "node:crypto";
import { creerStockageS3 } from "@/server/stockage/s3";

// Lancé par "npm run stockage:verifier" : aller et retour complet sur le bucket S3
// configuré (dépôt, relecture à l'identique, suppression, absence confirmée).
// À passer une fois au déploiement, avec les mêmes variables que la production.

const noms = ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;
const manquantes = noms.filter((n) => !process.env[n]);
if (process.env.STORAGE_DRIVER !== "s3" || manquantes.length) {
  console.error(
    process.env.STORAGE_DRIVER !== "s3"
      ? "STORAGE_DRIVER n'est pas « s3 » : rien à vérifier."
      : `Variables manquantes : ${manquantes.join(", ")}.`,
  );
  process.exit(1);
}

const s3 = creerStockageS3({
  endpoint: process.env.S3_ENDPOINT!,
  region: process.env.S3_REGION!,
  bucket: process.env.S3_BUCKET!,
  accessKeyId: process.env.S3_ACCESS_KEY_ID!,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
});

const cle = `evenements/${randomUUID()}/${randomUUID()}`;
const contenu = new TextEncoder().encode(`Vérification COMMUNAUTÉS+ du ${new Date().toISOString()}`);

async function etape(libelle: string, f: () => Promise<void>) {
  try {
    await f();
    console.log(`OK    ${libelle}`);
  } catch (e) {
    console.error(`ÉCHEC ${libelle} : ${e instanceof Error ? e.message : "erreur inconnue"}`);
    process.exitCode = 1;
    throw e;
  }
}

try {
  await etape("dépôt d'un fichier de test", () => s3.deposer(cle, contenu, "text/plain"));
  await etape("relecture à l'identique", async () => {
    const relu = await s3.lire(cle);
    if (Buffer.compare(Buffer.from(relu), Buffer.from(contenu)) !== 0) throw new Error("contenu différent");
  });
  await etape("lecture anonyme refusée (bucket privé)", async () => {
    const base = process.env.S3_ENDPOINT!.replace(/\/$/, "");
    const r = await fetch(`${base}/${process.env.S3_BUCKET}/${cle}`, { cache: "no-store" });
    if (r.ok) throw new Error("le fichier est lisible sans signature : rendre le bucket privé");
  });
  await etape("suppression", () => s3.supprimer(cle));
  await etape("absence après suppression", async () => {
    const encore = await s3.lire(cle).then(
      () => true,
      () => false,
    );
    if (encore) throw new Error("le fichier est toujours lisible");
  });
  console.log(`Bucket « ${process.env.S3_BUCKET} » opérationnel.`);
} catch {
  // Tenter de ne rien laisser derrière soi.
  await s3.supprimer(cle).catch(() => undefined);
}
