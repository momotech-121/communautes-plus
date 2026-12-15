import { sql } from "drizzle-orm";
import type { Db } from "@/db/types";

// Limitation des tentatives par fenêtre fixe, stockée en base pour fonctionner sur
// plusieurs instances serverless. Une seule requête atomique : pas de course entre
// deux tentatives simultanées.

export type RegleLimitation = { max: number; fenetreMs: number };
export type ResultatLimitation = { autorise: boolean; restant: number; reessayerDansMs: number };

export const REGLES_CONNEXION = {
  parEmail: { max: 5, fenetreMs: 15 * 60 * 1000 },
  // Second verrou plus long : un essai lent (5 tentatives tous les quarts d'heure) reste borné.
  parEmailJour: { max: 20, fenetreMs: 24 * 60 * 60 * 1000 },
  parIp: { max: 30, fenetreMs: 15 * 60 * 1000 },
} as const satisfies Record<string, RegleLimitation>;

/** Essais du mot de passe actuel lors d'un changement, par compte (session volée, poste resté ouvert). */
export const REGLE_CHANGEMENT_MDP = { max: 5, fenetreMs: 15 * 60 * 1000 } as const satisfies RegleLimitation;

export async function consommerTentative(
  db: Db,
  cle: string,
  regle: RegleLimitation,
  maintenant = Date.now(),
): Promise<ResultatLimitation> {
  const debutFenetre = maintenant - regle.fenetreMs;
  // node-postgres et PGlite renvoient tous deux { rows }.
  const resultat = (await db.execute(sql`
    insert into rate_limits (key, count, last_request)
    values (${cle}, 1, ${maintenant})
    on conflict (key) do update set
      count = case when rate_limits.last_request < ${debutFenetre} then 1 else rate_limits.count + 1 end,
      last_request = case when rate_limits.last_request < ${debutFenetre} then ${maintenant} else rate_limits.last_request end
    returning count, last_request
  `)) as unknown as { rows: { count: number | string; last_request: number | string }[] };
  const ligne = resultat.rows[0]!;
  const compte = Number(ligne.count);
  const debut = Number(ligne.last_request);
  return {
    autorise: compte <= regle.max,
    restant: Math.max(0, regle.max - compte),
    reessayerDansMs: compte <= regle.max ? 0 : Math.max(0, debut + regle.fenetreMs - maintenant),
  };
}

export async function effacerTentatives(db: Db, cle: string) {
  await db.execute(sql`delete from rate_limits where key = ${cle}`);
}

export const cleConnexionEmail = (email: string) => `connexion:email:${email.trim().toLowerCase()}`;
export const cleConnexionEmailJour = (email: string) => `connexion:email-jour:${email.trim().toLowerCase()}`;
export const cleConnexionIp = (ip: string) => `connexion:ip:${ip}`;
export const cleChangementMdp = (userId: string) => `mot-de-passe:changement:${userId}`;
