import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Chaque fichier lance sa propre base PGlite (WASM, plusieurs centaines de Mo) :
    // au-delà de trois en parallèle, une machine de 8 Go manque de mémoire.
    maxWorkers: 3,
  },
});
