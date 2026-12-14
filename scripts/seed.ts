import { creerConnexion } from "@/db/connexion";
import { COMPTES_DEMO, reinitialiserDonnees, seedDemo } from "@/db/seed-demo";

// Lancé par "npm run db:seed". Ajoute --reset pour vider les tables avant.
if (process.env.NODE_ENV === "production") {
  console.error("Le seed de démonstration est interdit en production.");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL est absente. Renseigner le fichier .env.");
  process.exit(1);
}
const motDePasse = process.env.SEED_PASSWORD || "DemoIFT-2026!";

const { db, fermer } = creerConnexion(url);
try {
  if (process.argv.includes("--reset")) {
    await reinitialiserDonnees(db);
    console.log("Tables vidées.");
  }
  await seedDemo(db, { motDePasse });
  console.log("Données de démonstration créées (toutes fictives). Comptes de test :");
  for (const c of Object.values(COMPTES_DEMO)) console.log(`  ${c.email}`);
  console.log(`Mot de passe commun : ${process.env.SEED_PASSWORD ? "celui de SEED_PASSWORD" : motDePasse}`);
} catch (e) {
  console.error("Échec du seed. Si les tables ne sont pas vides, relancer avec --reset.");
  throw e;
} finally {
  await fermer();
}
