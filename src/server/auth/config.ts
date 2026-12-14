import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";
import { LONGUEUR_MIN_MDP } from "@/lib/validation/comptes";

export const PREFIXE_COOKIE = "cplus";

type OptionsAuth = {
  secret: string;
  baseURL: string;
  /** Écrit les cookies via next/headers dans les actions serveur. Désactivé dans les tests. */
  cookiesNext?: boolean;
};

// Fabrique séparée de l'instance globale pour pouvoir tester la vraie connexion
// Better Auth sur une base PGlite.
export function creerAuth(db: Db, options: OptionsAuth) {
  return betterAuth({
    appName: "COMMUNAUTÉS+",
    secret: options.secret,
    baseURL: options.baseURL,
    database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
    emailAndPassword: {
      enabled: true,
      // Les comptes sont créés par l'Institut uniquement.
      disableSignUp: true,
      minPasswordLength: LONGUEUR_MIN_MDP,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
    },
    user: {
      additionalFields: {
        role: { type: "string", input: false },
        status: { type: "string", input: false },
        mustChangePassword: { type: "boolean", input: false },
      },
    },
    session: {
      // Une journée de travail, renouvelée au fil de l'utilisation.
      expiresIn: 60 * 60 * 12,
      updateAge: 60 * 60,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
    },
    advanced: {
      cookiePrefix: PREFIXE_COOKIE,
      database: { generateId: "uuid" },
    },
    plugins: options.cookiesNext === false ? [] : [nextCookies()],
  });
}

export type Auth = ReturnType<typeof creerAuth>;
