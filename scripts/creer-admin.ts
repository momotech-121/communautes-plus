import { ZodError } from "zod";
import { creerPremierAdministrateur, RefusAmorcage } from "@/db/amorcage";
import { creerConnexion } from "@/db/connexion";

// npm run admin:creer -- "Prénom Nom" adresse@domaine
// Crée le premier administrateur d'une base neuve et affiche une seule fois son mot de
// passe temporaire, à changer à la première connexion. Refusé si un administrateur existe.

const [nom, email] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url || !nom || !email) {
  console.error(!url ? "DATABASE_URL est absente." : 'Usage : npm run admin:creer -- "Prénom Nom" adresse@domaine');
  process.exit(1);
}

const { db, fermer } = creerConnexion(url, 1);
try {
  const { motDePasseTemporaire } = await creerPremierAdministrateur(db, { nom, email });
  console.log(`Compte administrateur créé pour ${email.trim().toLowerCase()}.`);
  console.log(`Mot de passe temporaire, affiché une seule fois : ${motDePasseTemporaire}`);
  console.log("Il devra être changé à la première connexion.");
} catch (e) {
  if (e instanceof RefusAmorcage) console.error(e.message);
  else if (e instanceof ZodError) console.error(e.issues.map((i) => i.message).join(" ; "));
  else throw e;
  process.exitCode = 1;
} finally {
  await fermer();
}
