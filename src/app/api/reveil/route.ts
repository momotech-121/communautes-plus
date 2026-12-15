import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getEnv } from "@/lib/env";
import { autorisationValide, reveiller } from "@/server/reveil";
import { getStockage } from "@/server/stockage";

// Appelée chaque jour par la tâche planifiée de Vercel (vercel.json), qui envoie
// « Authorization: Bearer <CRON_SECRET> ». Sans CRON_SECRET configuré, la route reste fermée.
export const dynamic = "force-dynamic";

export async function GET(requete: Request) {
  const secret = getEnv().CRON_SECRET;
  if (!secret) return Response.json({ etat: "non configuré" }, { status: 503 });
  if (!autorisationValide(requete.headers.get("authorization"), secret)) return Response.json({ etat: "refusé" }, { status: 401 });
  const r = await reveiller(() => getDb().execute(sql`select 1`), getStockage());
  return Response.json(r, { status: r.base === "ok" && r.stockage === "ok" ? 200 : 503 });
}
