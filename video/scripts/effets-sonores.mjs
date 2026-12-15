// Effets sonores originaux, synthétisés ici (sinus, bruit filtré, enveloppes) :
// aucune source extérieure, donc aucune question de licence.
// Usage : node scripts/effets-sonores.mjs  → public/audio/sfx/*.wav
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SR = 48000;
const SORTIE = path.resolve("public/audio/sfx");

function wav(echantillons) {
  const n = echantillons.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, echantillons[i])) * 32000), 44 + i * 2);
  return buf;
}

// Générateur pseudo-aléatoire stable : le même fichier à chaque génération.
let graine = 12345;
const alea = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

const duree = (s) => new Float32Array(Math.round(s * SR));
const normaliser = (x, crete) => {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return x.map((v) => (v / (m || 1)) * crete);
};
// Filtre passe-bas d'ordre 1, coefficient variable dans le temps.
function passeBas(x, frequence) {
  const y = new Float32Array(x.length);
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const f = typeof frequence === "function" ? frequence(i / SR) : frequence;
    const a = 1 - Math.exp((-2 * Math.PI * f) / SR);
    p += a * (x[i] - p);
    y[i] = p;
  }
  return y;
}

const effets = {
  // Clic d'interface : impulsion brève et sèche.
  clic() {
    const x = duree(0.06);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = (Math.sin(2 * Math.PI * 2400 * t) * 0.6 + alea() * 0.4) * Math.exp(-t * 140);
    }
    return normaliser(x, 0.5);
  },
  // Souffle de transition : bruit dont le filtre s'ouvre puis se referme.
  souffle() {
    const d = 0.9;
    const bruit = duree(d).map(() => alea());
    const f = passeBas(bruit, (t) => 300 + 5200 * Math.sin((Math.PI * t) / d) ** 2);
    return normaliser(
      f.map((v, i) => v * Math.sin((Math.PI * i) / f.length) ** 1.5),
      0.55,
    );
  },
  // Apparition d'un titre : note cristalline avec harmonique.
  cristal() {
    const x = duree(1.4);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const env = Math.min(1, t * 200) * Math.exp(-t * 3.2);
      x[i] = env * (Math.sin(2 * Math.PI * 1318.5 * t) * 0.6 + Math.sin(2 * Math.PI * 2637 * t) * 0.25 + Math.sin(2 * Math.PI * 1975.5 * t) * 0.15);
    }
    return normaliser(x, 0.45);
  },
  // Notification : deux notes montantes.
  notification() {
    const x = duree(0.7);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const note = t < 0.12 ? 880 : 1174.7;
      const t0 = t < 0.12 ? t : t - 0.12;
      x[i] = Math.sin(2 * Math.PI * note * t) * Math.min(1, t0 * 300) * Math.exp(-t0 * 7);
    }
    return normaliser(x, 0.4);
  },
  // Tic de compteur : très court, discret.
  tic() {
    const x = duree(0.035);
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      x[i] = Math.sin(2 * Math.PI * 3200 * t) * Math.exp(-t * 220);
    }
    return normaliser(x, 0.3);
  },
  // Impact doux (logo, temps fort) : grave qui descend et souffle.
  impact() {
    const x = duree(2.2);
    let phase = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      phase += (2 * Math.PI * (70 + 60 * Math.exp(-t * 6))) / SR;
      x[i] = Math.sin(phase) * Math.min(1, t * 400) * Math.exp(-t * 2.2);
    }
    const queue = passeBas(
      duree(2.2).map(() => alea()),
      900,
    ).map((v, i) => v * Math.exp((-i / SR) * 3) * 0.5);
    return normaliser(
      x.map((v, i) => v + queue[i]),
      0.7,
    );
  },
  // Verrou (sécurité) : deux claquements graves rapprochés.
  verrou() {
    const x = duree(0.5);
    for (const [debut, f] of [
      [0, 180],
      [0.11, 130],
    ]) {
      for (let i = Math.round(debut * SR); i < x.length; i++) {
        const t = i / SR - debut;
        x[i] += (Math.sin(2 * Math.PI * f * t) + alea() * 0.5) * Math.exp(-t * 45);
      }
    }
    return normaliser(passeBas(x, 2500), 0.6);
  },
  // Montée (vers un temps fort) : bruit qui s'ouvre et monte en volume.
  montee() {
    const d = 2.4;
    const bruit = duree(d).map(() => alea());
    const f = passeBas(bruit, (t) => 200 + 6000 * (t / d) ** 2);
    return normaliser(
      f.map((v, i) => v * (i / f.length) ** 2),
      0.45,
    );
  },
};

await mkdir(SORTIE, { recursive: true });
for (const [nom, fabrique] of Object.entries(effets)) {
  await writeFile(path.join(SORTIE, `${nom}.wav`), wav(fabrique()));
  console.log(`${nom}.wav`);
}
