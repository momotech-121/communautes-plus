import { and, count, isNull, like } from "drizzle-orm";
import { communities } from "@/db/schema";
import type { Db } from "@/db/types";
import { preparerVitrine, type BilanVitrine } from "@/db/vitrine-demo";
import { estAdmin, exiger, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import { ACTIONS_AUDIT, journaliser } from "./audit";

// Remise en vitrine de la démonstration depuis l'application : réservée à l'administrateur,
// journalisée, et sans effet sur les communautés réelles (voir src/db/vitrine-demo.ts).

/** Vrai si la base contient le jeu de démonstration (communautés « -demo » non archivées). */
export async function demonstrationPresente(db: Db) {
  const [r] = await db
    .select({ n: count() })
    .from(communities)
    .where(and(like(communities.slug, "%-demo"), isNull(communities.archivedAt)));
  return (r?.n ?? 0) > 0;
}

export async function remettreEnVitrine(db: Db, acteur: Acteur): Promise<BilanVitrine> {
  exiger(estAdmin(acteur));
  if (!(await demonstrationPresente(db))) throw new ErreurMetier("Aucune donnée de démonstration dans cette base.");
  const bilan = await preparerVitrine(db);
  await journaliser(db, { acteurId: acteur.id, action: ACTIONS_AUDIT.vitrineDemonstration, typeRessource: "demonstration", metadonnees: { ...bilan } });
  return bilan;
}
