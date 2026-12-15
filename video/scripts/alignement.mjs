// Horodatage mot par mot de la voix déjà générée (alignement forcé ElevenLabs).
// L'audio validé n'est pas régénéré : on envoie chaque piste avec son texte, on reçoit le début
// et la fin de chaque mot, rangés phrase par phrase dans src/voix-calage.json (champ « mots »).
// La clé est lue dans .env ou l'environnement, jamais affichée.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

try {
  process.loadEnvFile(path.resolve(".env"));
} catch {
  /* pas de .env */
}
const CLE = process.env.ELEVENLABS_API_KEY;
if (!CLE) {
  console.error("ELEVENLABS_API_KEY est absente. Rien n'a été envoyé.");
  process.exit(1);
}

const { execFileSync } = await import("node:child_process");
const NARRATION = JSON.parse(
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "-e", 'import("./src/narration.ts").then(m => process.stdout.write(JSON.stringify(m.NARRATION)))'], { encoding: "utf8" }),
);

const fichierCalage = path.resolve("src/voix-calage.json");
const calage = JSON.parse(await readFile(fichierCalage, "utf8"));

for (const scene of NARRATION) {
  const c = calage.scenes[scene.id];
  const textes = scene.phrases.map((p) => p.voix);
  const form = new FormData();
  form.append("file", new Blob([await readFile(path.resolve("public", c.fichier))], { type: "audio/mpeg" }), path.basename(c.fichier));
  form.append("text", textes.join(" "));
  const r = await fetch("https://api.elevenlabs.io/v1/forced-alignment", { method: "POST", headers: { "xi-api-key": CLE }, body: form });
  if (!r.ok) {
    console.error(`ElevenLabs ${r.status} : ${(await r.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const { words } = await r.json();
  const mots = words.filter((w) => w.text.trim() !== "");
  let k = 0;
  c.phrases = c.phrases.map((p, i) => {
    const n = textes[i].split(/\s+/).filter(Boolean).length;
    const liste = mots.slice(k, k + n).map((w) => ({ m: w.text.trim(), d: Number(w.start.toFixed(3)), f: Number(w.end.toFixed(3)) }));
    k += n;
    return { ...p, mots: liste };
  });
  console.log(`${scene.id} : ${mots.length} mots reçus, ${k} attendus`);
}
await writeFile(fichierCalage, JSON.stringify(calage, null, 2) + "\n");
console.log("src/voix-calage.json complété.");
