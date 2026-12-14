import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Utilisable aussi bien par l'application que par les scripts (migration, seed).
export function creerConnexion(databaseUrl: string, tailleMax = Number(process.env.DATABASE_POOL_MAX) || 5) {
  const pool = new Pool({ connectionString: databaseUrl, max: tailleMax });
  const db = drizzle(pool, { schema });
  return { db, fermer: () => pool.end() };
}
