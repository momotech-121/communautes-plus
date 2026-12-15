import { creerConnexion } from "@/db/connexion";
import { parseEnv } from "@/lib/env-schema";
import { recadrerLogos } from "@/server/logos";
import { creerStockageLocal } from "@/server/stockage/local";
import { creerStockageS3 } from "@/server/stockage/s3";

// Lancé par "npm run logos:recadrer", et à chaque déploiement après les migrations :
// remet les logos de l'ancien format (carrés rembourrés) au format actuel. Sans effet
// sur les logos déjà au bon format. Ne fait jamais échouer le déploiement : en cas de
// problème, les logos restent affichés tels quels et un message l'indique.
try {
  const env = parseEnv(process.env);
  const stockage =
    env.STORAGE_DRIVER === "s3"
      ? creerStockageS3({
          endpoint: env.S3_ENDPOINT!,
          region: env.S3_REGION!,
          bucket: env.S3_BUCKET!,
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        })
      : creerStockageLocal(env.STORAGE_LOCAL_DIR);
  const { db, fermer } = creerConnexion(env.DATABASE_URL);
  try {
    const r = await recadrerLogos(db, stockage);
    console.log(`Logos : ${r.total} enregistré(s), ${r.recadres} recadré(s), ${r.echecs} illisible(s) laissé(s) tel(s) quel(s).`);
  } finally {
    await fermer();
  }
} catch (e) {
  console.warn("Recadrage des logos non effectué :", e instanceof Error ? e.message : "erreur inconnue");
}
