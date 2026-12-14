import { migrate } from "drizzle-orm/node-postgres/migrator";
import { creerConnexion } from "@/db/connexion";

// Lancé par "npm run db:migrate" : applique les migrations du dossier drizzle/.
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL est absente. Renseigner le fichier .env.");
  process.exit(1);
}

const { db, fermer } = creerConnexion(url);
try {
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations appliquées.");
} finally {
  await fermer();
}
