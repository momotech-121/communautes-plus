// Images de contrôle : quelques instants de chaque scène, rendus en demi-résolution.
// Usage : node scripts/apercus.mjs [dossier] [secondes...]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const sortie = path.resolve(process.argv[2] ?? "apercus");
const instants = process.argv.slice(3).map(Number);
await mkdir(sortie, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const composition = await selectComposition({ serveUrl, id: "CommunautesPlus" });
console.log(`Durée : ${(composition.durationInFrames / composition.fps).toFixed(1)} s`);
const liste = instants.length ? instants : Array.from({ length: Math.floor(composition.durationInFrames / composition.fps / 8) }, (_, i) => i * 8 + 4);
for (const s of liste) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps));
  const fichier = path.join(sortie, `t${String(s).padStart(3, "0")}.jpeg`);
  await renderStill({ serveUrl, composition, frame, output: fichier, imageFormat: "jpeg", scale: 0.5 });
  console.log(fichier);
}
