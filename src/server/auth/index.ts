import "server-only";
import { getDb } from "@/db";
import { getEnv } from "@/lib/env";
import { creerAuth, type Auth } from "./config";

const globale = globalThis as unknown as { __communautesAuth?: Auth };

export function getAuth(): Auth {
  const env = getEnv();
  globale.__communautesAuth ??= creerAuth(getDb(), {
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
  });
  return globale.__communautesAuth;
}
