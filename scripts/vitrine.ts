import { creerConnexion } from "@/db/connexion";
import { preparerVitrine } from "@/db/vitrine-demo";

// « npm run db:vitrine » : remet les données de démonstration en vitrine sur la base
// désignée par DATABASE_URL, sans rien effacer. Seules les communautés « -demo » sont touchées.
// Pour la production, placer DATABASE_URL dans un fichier .env.vitrine (jamais commité) et lancer :
//   npx tsx --env-file=.env.vitrine --tsconfig tsconfig.json scripts/vitrine.ts
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL est absente.");
  process.exit(1);
}

const { db, fermer } = creerConnexion(url);
try {
  const b = await preparerVitrine(db);
  console.log("Vitrine prête :");
  console.log(`  communautés publiées : ${b.communautesPubliees}`);
  console.log(`  communautés placées sur la carte : ${b.communautesPlacees}`);
  console.log(`  événements existants publiés : ${b.evenementsPublies}`);
  console.log(`  rendez-vous à venir créés : ${b.evenementsCrees}`);
} finally {
  await fermer();
}
