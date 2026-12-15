import "server-only";
import { getEnv } from "@/lib/env";

/** Adresse encodée dans le QR code : la page publique de présence et son jeton. */
export function lienPresence(jeton: string) {
  const url = new URL("/presence", getEnv().BETTER_AUTH_URL);
  url.searchParams.set("code", jeton);
  return url.toString();
}
