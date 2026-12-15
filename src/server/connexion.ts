import { hashPassword, verifyPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import type { Db } from "@/db/types";
import { ACTIONS_AUDIT, journaliser } from "./audit";
import type { Auth } from "./auth/config";
import {
  cleChangementMdp,
  cleConnexionEmail,
  cleConnexionEmailJour,
  cleConnexionIp,
  consommerTentative,
  effacerTentatives,
  REGLE_CHANGEMENT_MDP,
  REGLES_CONNEXION,
} from "./limitation";

export type ResultatConnexion =
  | { ok: true; userId: string; doitChangerMotDePasse: boolean; headers: Headers }
  | { ok: false; motif: "identifiants" | "limite"; reessayerDansMin?: number };

type Entree = { email: string; motDePasse: string; ip: string; headers: Headers };

// Empreinte factice, calculée une fois : pour un compte inconnu ou désactivé, on vérifie quand même
// le mot de passe saisi contre elle. La réponse prend alors le même temps que pour un vrai compte,
// et la durée de la requête ne révèle pas quelles adresses existent.
let empreinteLeurre: Promise<string> | undefined;
async function verificationLeurre(motDePasse: string) {
  empreinteLeurre ??= hashPassword(`leurre-${crypto.randomUUID()}`);
  await verifyPassword({ hash: await empreinteLeurre, password: motDePasse }).catch(() => false);
}

// Un seul message pour « compte inconnu », « mauvais mot de passe » et « compte désactivé » :
// la page de connexion ne doit pas permettre de deviner quels comptes existent.
export async function connecter(db: Db, auth: Auth, e: Entree): Promise<ResultatConnexion> {
  const [parEmail, parEmailJour, parIp] = await Promise.all([
    consommerTentative(db, cleConnexionEmail(e.email), REGLES_CONNEXION.parEmail),
    consommerTentative(db, cleConnexionEmailJour(e.email), REGLES_CONNEXION.parEmailJour),
    consommerTentative(db, cleConnexionIp(e.ip), REGLES_CONNEXION.parIp),
  ]);

  const [utilisateur] = await db
    .select({ id: users.id, status: users.status, mustChangePassword: users.mustChangePassword })
    .from(users)
    .where(eq(users.email, e.email))
    .limit(1);

  if (!parEmail.autorise || !parEmailJour.autorise || !parIp.autorise) {
    await journaliser(db, {
      acteurId: utilisateur?.id ?? null,
      action: ACTIONS_AUDIT.connexionRefusee,
      typeRessource: "session",
      resultat: "refuse",
      metadonnees: { motif: parEmailJour.autorise ? "trop_de_tentatives" : "trop_de_tentatives_24h" },
    });
    const attente = Math.max(parEmail.reessayerDansMs, parEmailJour.reessayerDansMs, parIp.reessayerDansMs);
    return { ok: false, motif: "limite", reessayerDansMin: Math.max(1, Math.ceil(attente / 60000)) };
  }

  if (!utilisateur || utilisateur.status !== "actif") {
    await verificationLeurre(e.motDePasse);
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
    await Promise.all([effacerTentatives(db, cleConnexionEmail(e.email)), effacerTentatives(db, cleConnexionEmailJour(e.email))]);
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
): Promise<{ ok: true } | { ok: false; motif: "actuel" | "limite"; reessayerDansMin?: number }> {
  const essai = await consommerTentative(db, cleChangementMdp(e.userId), REGLE_CHANGEMENT_MDP);
  if (!essai.autorise) {
    await journaliser(db, {
      acteurId: e.userId,
      action: ACTIONS_AUDIT.motDePasseChange,
      typeRessource: "utilisateur",
      idRessource: e.userId,
      resultat: "refuse",
      metadonnees: { motif: "trop_de_tentatives" },
    });
    return { ok: false, motif: "limite", reessayerDansMin: Math.max(1, Math.ceil(essai.reessayerDansMs / 60000)) };
  }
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
    return { ok: false, motif: "actuel" };
  }
  await effacerTentatives(db, cleChangementMdp(e.userId));
  await db.update(users).set({ mustChangePassword: false }).where(eq(users.id, e.userId));
  await journaliser(db, {
    acteurId: e.userId,
    action: ACTIONS_AUDIT.motDePasseChange,
    typeRessource: "utilisateur",
    idRessource: e.userId,
  });
  return { ok: true };
}
