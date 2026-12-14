import { describe, expect, it } from "vitest";
import { aiConfiguree, parseEnv } from "./env-schema";

const base = {
  DATABASE_URL: "postgresql://utilisateur:mdp@localhost:5432/communautes",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("parseEnv", () => {
  it("accepte une configuration minimale et applique les valeurs par défaut", () => {
    const env = parseEnv(base);
    expect(env.STORAGE_DRIVER).toBe("local");
    expect(env.AI_PROVIDER).toBe("none");
    expect(aiConfiguree(env)).toBe(false);
  });

  it("refuse un secret d'authentification trop court", () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: "court" })).toThrow(/32 caractères/);
  });

  it("refuse une URL de base de données qui n'est pas PostgreSQL", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: "mysql://x" })).toThrow(/postgresql/);
  });

  it("exige les variables S3 quand le stockage S3 est choisi", () => {
    expect(() => parseEnv({ ...base, STORAGE_DRIVER: "s3" })).toThrow(/S3_BUCKET/);
  });

  it("exige la clé quand un fournisseur IA est choisi, au lieu de simuler", () => {
    expect(() => parseEnv({ ...base, AI_PROVIDER: "gemini" })).toThrow(/GEMINI_API_KEY/);
  });

  it("considère l'IA comme configurée seulement avec fournisseur et clé", () => {
    const env = parseEnv({ ...base, AI_PROVIDER: "gemini", GEMINI_API_KEY: "cle-de-test" });
    expect(aiConfiguree(env)).toBe(true);
  });

  it("traite une variable vide comme absente", () => {
    const env = parseEnv({ ...base, AI_PROVIDER: "", GEMINI_API_KEY: "" });
    expect(env.AI_PROVIDER).toBe("none");
  });
});
