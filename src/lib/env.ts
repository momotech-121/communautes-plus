import "server-only";
import { parseEnv, type Env } from "./env-schema";

let cache: Env | undefined;

/** Lecture validée des variables d'environnement, côté serveur uniquement. */
export function getEnv(): Env {
  cache ??= parseEnv(process.env);
  return cache;
}
