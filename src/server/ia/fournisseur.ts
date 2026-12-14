import type { Env } from "@/lib/env-schema";

// Adaptateur de fournisseur IA. Le reste de l'application ne connaît que cette interface :
// changer de fournisseur revient à écrire une autre fonction qui la respecte.

export type DemandeIa = {
  /** Consignes fixes : rôle, règles de prudence, langue. */
  systeme: string;
  /** Données minimisées, déjà contrôlées par l'appelant. */
  donnees: string;
  /** Schéma JSON que la réponse doit respecter. */
  schema: object;
};

export interface FournisseurIa {
  readonly nom: string;
  readonly modele: string;
  generer(demande: DemandeIa): Promise<unknown>;
}

export type CodeErreurIa = "quota" | "cle_refusee" | "indisponible" | "delai" | "reponse_invalide" | "bloquee";

export class ErreurIa extends Error {
  constructor(
    readonly code: CodeErreurIa,
    message: string,
  ) {
    super(message);
    this.name = "ErreurIa";
  }
}

const MESSAGES: Record<CodeErreurIa, string> = {
  quota: "Le quota du fournisseur IA est atteint. Réessayer plus tard.",
  cle_refusee: "Le fournisseur IA refuse la clé configurée. Vérifier GEMINI_API_KEY et le modèle choisi.",
  indisponible: "Le fournisseur IA ne répond pas correctement pour le moment. Réessayer dans un instant.",
  delai: "Le fournisseur IA a mis trop de temps à répondre. Réessayer dans un instant.",
  reponse_invalide: "La réponse du fournisseur IA est inutilisable. Relancer la génération.",
  bloquee: "Le fournisseur IA a refusé de traiter ce contenu.",
};
export const messageErreurIa = (code: CodeErreurIa) => MESSAGES[code];

const DELAI_MS = 45_000;

/**
 * Gemini par l'API REST generateContent, sans SDK. La clé part dans un en-tête,
 * jamais dans l'URL (qui peut finir dans des journaux de proxy).
 */
export function fournisseurGemini(cle: string, modele: string, fetchImpl: typeof fetch = fetch): FournisseurIa {
  return {
    nom: "Google Gemini",
    modele,
    async generer({ systeme, donnees, schema }) {
      let reponse: Response;
      try {
        reponse = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modele)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systeme }] },
            contents: [{ role: "user", parts: [{ text: donnees }] }],
            generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: 4096 },
          }),
          signal: AbortSignal.timeout(DELAI_MS),
          cache: "no-store",
        });
      } catch (e) {
        const nom = e instanceof Error ? e.name : "";
        throw new ErreurIa(nom === "TimeoutError" || nom === "AbortError" ? "delai" : "indisponible", "appel impossible");
      }

      if (!reponse.ok) {
        // Le corps d'erreur n'est ni affiché ni journalisé : il peut reprendre la requête.
        if (reponse.status === 429) throw new ErreurIa("quota", "quota");
        if (reponse.status === 400 || reponse.status === 401 || reponse.status === 403 || reponse.status === 404) throw new ErreurIa("cle_refusee", `statut ${reponse.status}`);
        throw new ErreurIa("indisponible", `statut ${reponse.status}`);
      }

      const corps = (await reponse.json().catch(() => null)) as {
        promptFeedback?: { blockReason?: string };
        candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      } | null;
      if (corps?.promptFeedback?.blockReason) throw new ErreurIa("bloquee", "bloquée");
      const candidat = corps?.candidates?.[0];
      if (candidat?.finishReason === "SAFETY" || candidat?.finishReason === "PROHIBITED_CONTENT") throw new ErreurIa("bloquee", "bloquée");
      const texte = (candidat?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("");
      if (!texte) throw new ErreurIa("reponse_invalide", "réponse vide");
      try {
        return JSON.parse(texte) as unknown;
      } catch {
        throw new ErreurIa("reponse_invalide", "JSON illisible");
      }
    },
  };
}

/** Fournisseur configuré, ou null : l'interface affiche alors « IA non configurée ». */
export function fournisseurDepuisEnv(env: Env): FournisseurIa | null {
  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY) return fournisseurGemini(env.GEMINI_API_KEY, env.AI_MODEL);
  return null;
}
