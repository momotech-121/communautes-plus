import "server-only";
import { getEnv } from "@/lib/env";
import { creerConnexion } from "./connexion";
import type { Db } from "./types";

// Une seule connexion réutilisée, y compris lors du rechargement à chaud en développement.
const globale = globalThis as unknown as { __communautesDb?: Db };

export function getDb(): Db {
  const env = getEnv();
  globale.__communautesDb ??= creerConnexion(env.DATABASE_URL, env.DATABASE_POOL_MAX).db;
  return globale.__communautesDb;
}

export type { Db } from "./types";
