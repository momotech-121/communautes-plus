// Génère src/server/export-logos.ts : les logos C+ et Institut en PNG, encodés en base64.
// Les fichiers Excel embarquent ces images sans lire le disque au moment de l'export,
// ce qui fonctionne tel quel sur Vercel. À relancer seulement si un logo change :
//   node scripts/logos-export.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const ENCRE = { r: 0x14, g: 0x21, b: 0x3d };

// C+ : le carré bleu de l'icône du site, rendu en 240 px.
const cplus = await sharp(await readFile("src/app/icon.svg"), { density: 720 }).resize(240, 240).png().toBuffer();

// Institut : le logo existe en lettres blanches ; on le recolore en encre pour un fond blanc,
// en gardant sa transparence.
const blanc = await readFile("src/assets/ift/logo-ift-blanc.png");
const { width, height } = await sharp(blanc).metadata();
const ift = await sharp({ create: { width, height, channels: 4, background: { ...ENCRE, alpha: 1 } } })
  .composite([{ input: blanc, blend: "dest-in" }])
  .png()
  .toBuffer();

const contenu = `// Fichier généré par scripts/logos-export.mjs : ne pas modifier à la main.
// Logos embarqués dans les exports Excel.
export const LOGO_CPLUS_PNG = "${cplus.toString("base64")}";
export const LOGO_IFT_PNG = "${ift.toString("base64")}";
export const LOGO_IFT_RATIO = ${(width / height).toFixed(4)};
`;
await writeFile("src/server/export-logos.ts", contenu);
console.log(`Logos écrits : C+ ${cplus.length} o, Institut ${ift.length} o (${width}×${height}).`);
