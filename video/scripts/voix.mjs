// Voix off par ElevenLabs, scène par scène, avec l'horodatage de chaque caractère.
// La clé est lue dans la variable d'environnement ELEVENLABS_API_KEY ; elle n'est jamais écrite ni affichée.
//
//   node scripts/voix.mjs --voix              liste les voix masculines françaises disponibles
//   node scripts/voix.mjs --essai             génère seulement l'ouverture (public/audio/voix/essai.mp3)
//   node scripts/voix.mjs                     génère les neuf scènes et src/voix-calage.json
//
// Variables : ELEVENLABS_VOICE_ID (voix choisie), ELEVENLABS_MODEL (par défaut eleven_multilingual_v2).
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const API = "https://api.elevenlabs.io";
// Fichier .env local du projet vidéo (exclu de git), pris en compte s'il existe.
try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  /* pas de fichier .env : seules les variables d'environnement comptent */
}
const CLE = process.env.ELEVENLABS_API_KEY;
if (!CLE) {
  console.error("ELEVENLABS_API_KEY est absente de l'environnement. Rien n'a été envoyé.");
  process.exit(1);
}
const MODELE = process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2";
const VOIX = process.env.ELEVENLABS_VOICE_ID;
const REGLAGES = { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true, speed: 0.85 };

async function api(chemin, init = {}) {
  const r = await fetch(API + chemin, { ...init, headers: { "xi-api-key": CLE, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!r.ok) {
    const corps = await r.text();
    throw new Error(`ElevenLabs ${r.status} sur ${chemin.split("?")[0]} : ${corps.slice(0, 400)}`);
  }
  return r.json();
}

/** Narration lue directement depuis src/narration.ts (source unique), sans dépendance de compilation. */
function narration() {
  const sortie = execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "-e", 'import("./src/narration.ts").then(m => process.stdout.write(JSON.stringify(m.NARRATION)))'], { encoding: "utf8" });
  return JSON.parse(sortie);
}

async function listerVoix() {
  const { voices } = await api("/v1/voices");
  console.log("Voix du compte :");
  for (const v of voices) console.log(`  ${v.voice_id}  ${v.name}  [${Object.values(v.labels ?? {}).join(", ")}]`);
  const { voices: partagees } = await api("/v1/shared-voices?page_size=20&language=fr&gender=male&sort=usage_character_count_1y");
  console.log("\nVoix masculines françaises de la bibliothèque (à ajouter au compte depuis le site si besoin) :");
  for (const v of partagees) console.log(`  ${v.voice_id}  ${v.name}  ${v.accent ?? ""}  ${v.age ?? ""}  ${v.descriptive ?? ""} ${v.use_case ?? ""}`);
}

/** Synthèse d'une scène ; renvoie la durée et le début et la fin de chaque phrase, en secondes. */
async function synthetiser(scene, fichier) {
  const morceaux = scene.phrases.map((p) => p.voix);
  const texte = morceaux.join(" ");
  const r = await api(`/v1/text-to-speech/${VOIX}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    body: JSON.stringify({ text: texte, model_id: MODELE, voice_settings: REGLAGES }),
  });
  await writeFile(fichier, Buffer.from(r.audio_base64, "base64"));
  const { character_start_times_seconds: debuts, character_end_times_seconds: fins } = r.alignment;
  let pos = 0;
  const phrases = morceaux.map((m) => {
    const a = pos;
    const b = pos + m.length - 1;
    pos += m.length + 1;
    return { debut: Number(debuts[a].toFixed(3)), fin: Number(fins[b].toFixed(3)) };
  });
  return { duree: Number((fins[fins.length - 1] + 0.25).toFixed(3)), phrases };
}

async function main() {
  if (process.argv.includes("--voix")) return listerVoix();
  if (!VOIX) {
    console.error("Choisissez une voix : ELEVENLABS_VOICE_ID (voir node scripts/voix.mjs --voix).");
    process.exit(1);
  }
  const dossier = path.resolve("public/audio/voix");
  await mkdir(dossier, { recursive: true });
  const scenes = narration();

  if (process.argv.includes("--essai")) {
    const c = await synthetiser(scenes[0], path.join(dossier, "essai.mp3"));
    console.log(`Essai : public/audio/voix/essai.mp3 (${c.duree.toFixed(1)} s)`);
    return;
  }

  const calage = { genere: true, voix: VOIX, modele: MODELE, scenes: {} };
  for (const [i, s] of scenes.entries()) {
    const nom = `scene-${i + 1}-${s.id}.mp3`;
    const c = await synthetiser(s, path.join(dossier, nom));
    calage.scenes[s.id] = { fichier: `audio/voix/${nom}`, ...c };
    const mots = s.phrases.map((p) => p.voix).join(" ").split(/\s+/).length;
    console.log(`${nom} : ${c.duree.toFixed(1)} s, ${Math.round((mots / c.duree) * 60)} mots par minute`);
  }
  await writeFile(path.resolve("src/voix-calage.json"), JSON.stringify(calage, null, 2) + "\n");
  console.log("src/voix-calage.json écrit.");
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
