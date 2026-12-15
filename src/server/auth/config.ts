import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";
import { LONGUEUR_MIN_MDP } from "@/lib/validation/comptes";

export const PREFIXE_COOKIE = "cplus";

/**
 * Durée de vie absolue d'une session. Better Auth prolonge une session tant qu'elle sert
 * (fenêtre glissante de 12 h) : sans borne absolue, un poste resté ouvert garderait l'accès
 * indéfiniment. Au-delà de 24 h depuis la connexion, il faut se reconnecter.
 */
export const DUREE_MAX_SESSION_MS = 24 * 60 * 60 * 1000;

export function sessionTropAncienne(creeLe: Date | string, maintenant = Date.now()): boolean {
  return maintenant - new Date(creeLe).getTime() > DUREE_MAX_SESSION_MS;
}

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
      // Cookie de session inaccessible au JavaScript, envoyé seulement en HTTPS en production.
      useSecureCookies: options.baseURL.startsWith("https://"),
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      database: { generateId: "uuid" },
    },
    plugins: options.cookiesNext === false ? [] : [nextCookies()],
  });
}

export type Auth = ReturnType<typeof creerAuth>;
