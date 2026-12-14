import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Db } from "@/db/types";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import type { Auth } from "./auth/config";
import { cleConnexionEmail, cleConnexionIp, consommerTentative, effacerTentatives, REGLES_CONNEXION } from "./limitation";

export type ResultatConnexion =
  | { ok: true; userId: string; doitChangerMotDePasse: boolean; headers: Headers }
  | { ok: false; motif: "identifiants" | "limite"; reessayerDansMin?: number };

type Entree = { email: string; motDePasse: string; ip: string; headers: Headers };

// Un seul message pour « compte inconnu », « mauvais mot de passe » et « compte désactivé » :
// la page de connexion ne doit pas permettre de deviner quels comptes existent.
export async function connecter(db: Db, auth: Auth, e: Entree): Promise<ResultatConnexion> {
  const [parEmail, parIp] = await Promise.all([
    consommerTentative(db, cleConnexionEmail(e.email), REGLES_CONNEXION.parEmail),
    consommerTentative(db, cleConnexionIp(e.ip), REGLES_CONNEXION.parIp),
  ]);

  const [utilisateur] = await db
    .select({ id: users.id, status: users.status, mustChangePassword: users.mustChangePassword })
    .from(users)
    .where(eq(users.email, e.email))
    .limit(1);

  if (!parEmail.autorise || !parIp.autorise) {
    await journaliser(db, {
      acteurId: utilisateur?.id ?? null,
      action: ACTIONS_AUDIT.connexionRefusee,
      typeRessource: "session",
      resultat: "refuse",
      metadonnees: { motif: "trop_de_tentatives" },
    });
    const attente = Math.max(parEmail.reessayerDansMs, parIp.reessayerDansMs);
    return { ok: false, motif: "limite", reessayerDansMin: Math.max(1, Math.ceil(attente / 60000)) };
  }

  if (!utilisateur || utilisateur.status !== "actif") {
    await journaliser(db, {
      acteurId: utilisateur?.id ?? null,
      action: ACTIONS_AUDIT.connexionRefusee,
      typeRessource: "session",
      resultat: "refuse",
      metadonnees: { motif: utilisateur ? "compte_desactive" : "compte_inconnu" },
    });
    return { ok: false, motif: "identifiants" };
  }

  try {
    const { headers } = await auth.api.signInEmail({
      body: { email: e.email, password: e.motDePasse, rememberMe: false },
      headers: e.headers,
      returnHeaders: true,
    });
    await effacerTentatives(db, cleConnexionEmail(e.email));
    await journaliser(db, { acteurId: utilisateur.id, action: ACTIONS_AUDIT.connexion, typeRessource: "session" });
    return { ok: true, userId: utilisateur.id, doitChangerMotDePasse: utilisateur.mustChangePassword, headers };
  } catch {
    await journaliser(db, {
      acteurId: utilisateur.id,
      action: ACTIONS_AUDIT.connexionRefusee,
      typeRessource: "session",
      resultat: "refuse",
      metadonnees: { motif: "mot_de_passe_incorrect" },
    });
    return { ok: false, motif: "identifiants" };
  }
}

export async function changerMotDePasse(
  db: Db,
  auth: Auth,
  e: { userId: string; actuel: string; nouveau: string; headers: Headers },
): Promise<{ ok: true } | { ok: false }> {
  try {
    await auth.api.changePassword({
      body: { currentPassword: e.actuel, newPassword: e.nouveau, revokeOtherSessions: true },
      headers: e.headers,
    });
  } catch {
    await journaliser(db, {
      acteurId: e.userId,
      action: ACTIONS_AUDIT.motDePasseChange,
      typeRessource: "utilisateur",
      idRessource: e.userId,
      resultat: "refuse",
    });
    return { ok: false };
  }
  await db.update(users).set({ mustChangePassword: false }).where(eq(users.id, e.userId));
  await journaliser(db, {
    acteurId: e.userId,
    action: ACTIONS_AUDIT.motDePasseChange,
    typeRessource: "utilisateur",
    idRessource: e.userId,
  });
  return { ok: true };
}
