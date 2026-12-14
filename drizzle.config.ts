import { defineConfig } from "drizzle-kit";

// Le schéma arrive à l'étape 2. La connexion lit DATABASE_URL directement,
// drizzle-kit tourne hors de Next et n'a pas accès à src/env.ts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
