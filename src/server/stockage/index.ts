import "server-only";
import { getEnv } from "@/lib/env";
import { creerStockageLocal } from "./local";
import { creerStockageS3 } from "./s3";
import type { Stockage } from "./types";

let instance: Stockage | undefined;

export function getStockage(): Stockage {
  if (instance) return instance;
  const env = getEnv();
  // Les variables S3 sont déjà exigées par la validation de configuration quand STORAGE_DRIVER=s3.
  instance =
    env.STORAGE_DRIVER === "s3"
      ? creerStockageS3({
          endpoint: env.S3_ENDPOINT!,
          region: env.S3_REGION!,
          bucket: env.S3_BUCKET!,
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        })
      : creerStockageLocal(env.STORAGE_LOCAL_DIR);
  return instance;
}

export type { Stockage } from "./types";
