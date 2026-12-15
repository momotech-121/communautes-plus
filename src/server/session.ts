import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { chargerActeur, nonAuthentifie, type Acteur } from "@/lib/authz";
import { getAuth } from "./auth";
import { sessionTropAncienne } from "./auth/config";

export type ActeurConnecte = Acteur & { nom: string; email: string; doitChangerMotDePasse: boolean };

// Point d'entrée unique pour savoir qui fait la requête. Le rôle, le statut et les
// rattachements sont relus en base à chaque requête : la session seule ne suffit pas.
export const acteurCourant = cache(async (): Promise<ActeurConnecte | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const db = getDb();
  // Borne absolue : la session est supprimée en base, le cookie restant ne vaut plus rien.
  if (sessionTropAncienne(session.session.createdAt)) {
    await db.delete(sessions).where(eq(sessions.id, session.session.id));
    return null;
  }
  const acteur = await chargerActeur(db, session.user.id);
  if (!acteur || acteur.statut !== "actif") return null;
  const [u] = await db
    .select({ nom: users.name, email: users.email, doitChanger: users.mustChangePassword })
    .from(users)
    .where(eq(users.id, acteur.id))
    .limit(1);
  if (!u) return null;
  return { ...acteur, nom: u.nom, email: u.email, doitChangerMotDePasse: u.doitChanger };
});

/** Pour les pages : renvoie vers la connexion, ou vers le changement de mot de passe obligatoire. */
export async function exigerActeurPage(options: { motDePasseTemporaireAccepte?: boolean } = {}) {
  const acteur = await acteurCourant();
  if (!acteur) redirect("/connexion");
  if (acteur.doitChangerMotDePasse && !options.motDePasseTemporaireAccepte) redirect("/mot-de-passe");
  return acteur;
}

/** Pour les actions serveur : lève une erreur 401 au lieu de rediriger. */
export async function exigerActeurAction(options: { motDePasseTemporaireAccepte?: boolean } = {}) {
  const acteur = await acteurCourant();
  if (!acteur) throw nonAuthentifie();
  if (acteur.doitChangerMotDePasse && !options.motDePasseTemporaireAccepte) throw nonAuthentifie();
  return acteur;
}

/** Adresse IP du client, telle que transmise par l'hébergeur (Vercel renseigne x-forwarded-for). */
export async function ipClient(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "inconnue";
}
