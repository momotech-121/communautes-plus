import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { etatSante } from "@/server/sante";

// Sonde de disponibilité pour l'hébergeur ou un service de surveillance.
export const dynamic = "force-dynamic";

export function GET() {
  return etatSante(() => getDb().execute(sql`select 1`));
}