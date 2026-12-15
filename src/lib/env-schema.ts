import { z } from "zod";

// Schéma pur, sans effet de bord, pour pouvoir le tester sans démarrer Next.
// L'accès aux variables côté application passe par getEnv() dans env.ts.

const urlPostgres = z
  .string()
  .min(1, "DATABASE_URL est obligatoire")
  .refine((v) => /^postgres(ql)?:\/\//.test(v), "DATABASE_URL doit commencer par postgresql://");

const brut = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: urlPostgres,
  // 1 pour la base locale PGlite, qui ne sert qu'une connexion à la fois.
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),

  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET doit faire au moins 32 caractères"),
  BETTER_AUTH_URL: z.url("BETTER_AUTH_URL doit être une URL complète"),

  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./storage-prive"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  AI_PROVIDER: z.enum(["none", "gemini"]).default("none"),
  AI_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
  GEMINI_API_KEY: z.string().optional(),
  // Secret de la tâche planifiée de réveil (/api/reveil). Facultatif : sans lui, la route reste fermée.
  CRON_SECRET: z.string().min(32, "CRON_SECRET doit faire au moins 32 caractères").optional(),
});

export const envSchema = brut.superRefine((env, ctx) => {
  if (env.STORAGE_DRIVER === "s3") {
    const requis = ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;
    for (const nom of requis) {
      if (!env[nom]) {
        ctx.addIssue({ code: "custom", path: [nom], message: `${nom} est obligatoire quand STORAGE_DRIVER=s3` });
      }
    }
  }
  if (env.AI_PROVIDER === "gemini" && !env.GEMINI_API_KEY) {
    ctx.addIssue({
      code: "custom",
      path: ["GEMINI_API_KEY"],
      message: "GEMINI_API_KEY est obligatoire quand AI_PROVIDER=gemini (laisser AI_PROVIDER=none sinon)",
    });
  }
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // Une variable vide dans .env doit compter comme absente.
  const propre = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
  const resultat = envSchema.safeParse(propre);
  if (!resultat.success) {
    const details = resultat.error.issues.map((i) => `  ${i.path.join(".")} : ${i.message}`).join("\n");
    throw new Error(`Configuration invalide, vérifier le fichier .env\n${details}`);
  }
  return resultat.data;
}

/** La fonction IA est utilisable seulement si un fournisseur et sa clé sont présents. */
export function aiConfiguree(env: Env): boolean {
  return env.AI_PROVIDER !== "none" && Boolean(env.GEMINI_API_KEY);
}
