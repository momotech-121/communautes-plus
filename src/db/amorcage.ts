import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { genererMotDePasseTemporaire } from "@/lib/mot-de-passe-temporaire";
import { accounts, auditLogs, users } from "./schema";
import type { Db } from "./types";

// Création du tout premier compte administrateur d'une base neuve, en production, sans
// passer par le seed de démonstration. Appelé uniquement par scripts/creer-admin.ts :
// aucune page ni action n'y donne accès. Refusé dès qu'un administrateur actif existe ;
// les comptes suivants se créent depuis /utilisateurs.

const schema = z.object({
  nom: z.string().trim().min(2, "Nom trop court").max(120),
  // Nettoyer d'abord : z.email() contrôle le format avant toute transformation.
  email: z.string().trim().toLowerCase().pipe(z.email("Adresse e-mail invalide")),
});

export class RefusAmorcage extends Error {}

export async function creerPremierAdministrateur(db: Db, entree: { nom: string; email: string }) {
  const { nom, email } = schema.parse(entree);
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "admin"), eq(users.status, "actif")))
    .limit(1);
  if (admin) throw new RefusAmorcage("Un administrateur actif existe déjà : créer les autres comptes depuis /utilisateurs.");
  const [pris] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (pris) throw new RefusAmorcage("Cette adresse est déjà utilisée par un compte.");

  const motDePasseTemporaire = genererMotDePasseTemporaire();
  const hache = await hashPassword(motDePasseTemporaire);
  const id = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({ name: nom, email, emailVerified: true, role: "admin", status: "actif", mustChangePassword: true })
      .returning({ id: users.id });
    await tx.insert(accounts).values({ userId: u!.id, accountId: u!.id, providerId: "credential", password: hache });
    await tx.insert(auditLogs).values({
      actorId: null,
      action: "utilisateur.cree",
      resourceType: "utilisateur",
      resourceId: u!.id,
      metadata: { role: "admin", origine: "script de premier administrateur" },
    });
    return u!.id;
  });
  return { id, motDePasseTemporaire };
}
