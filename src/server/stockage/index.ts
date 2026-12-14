import "server-only";
import { getEnv } from "@/lib/env";
import { creerStockageLocal } from "./local";
import type { Stockage } from "./types";

let instance: Stockage | undefined;

export function getStockage(): Stockage {
  if (instance) return instance;
  const env = getEnv();
  if (env.STORAGE_DRIVER === "s3") {
    // Le pilote S3 (bucket privé, liens signés) arrive avec l'étape des conventions.
    throw new Error("STORAGE_DRIVER=s3 n'est pas encore disponible : utiliser STORAGE_DRIVER=local pour le moment.");
  }
  instance = creerStockageLocal(env.STORAGE_LOCAL_DIR);
  return instance;
}

export type { Stockage } from "./types";
