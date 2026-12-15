// Captures des écrans réels du portail COMMUNAUTÉS+, en local uniquement.
// Usage : CAPTURE_MOT_DE_PASSE=... node scripts/captures.mjs [section...]
// Sections : public, preparer, admin, ia, responsable. Toutes si aucune n'est donnée.
// Le mot de passe est celui des comptes de démonstration (README du portail), jamais écrit ici.
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";

const BASE = process.env.CAPTURE_BASE ?? "http://localhost:3000";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Les captures se font uniquement en local.");
const MDP = process.env.CAPTURE_MOT_DE_PASSE;
if (!MDP) throw new Error("CAPTURE_MOT_DE_PASSE est absente.");
const SORTIE = path.resolve("public/captures");
const DOMAINE = "demo.communautes-plus.invalid";
const SECTIONS = process.argv.slice(2);
const voulu = (s) => SECTIONS.length === 0 || SECTIONS.includes(s);
const L = 1920;
const H = 1080;

// Événement servant au bilan et au résumé IA. Le compte rendu est fictif, sans aucun nom de personne.
const EVENEMENT_DEMO = "Atelier Git pour débutants";
const BILAN = {
  description:
    "Atelier pratique pour découvrir Git et GitHub : installer l'outil, créer un dépôt, travailler en branches et proposer une première contribution à un projet ouvert.",
  objectives: "Rendre chaque participant autonome sur les commandes de base de Git. Réaliser une première contribution à un projet libre.",
  outcomes: "Vingt-quatre dépôts créés et dix-huit premières propositions de modification ouvertes sur un projet d'exercice.",
  reportText:
    "La séance a commencé par une présentation de Git et de l'intérêt du suivi de versions pour travailler à plusieurs. " +
    "Après l'installation, chaque participant a créé son premier dépôt et enregistré ses modifications. " +
    "La seconde partie a porté sur les branches : création, fusion et résolution d'un conflit simple, en binômes. " +
    "Enfin, les participants ont proposé une contribution à un projet d'exercice hébergé sur GitHub, relue par les animateurs. " +
    "Plusieurs participants n'avaient jamais utilisé la ligne de commande : il faudra prévoir un module d'introduction. " +
    "Le groupe a demandé une séance de suivi sur l'automatisation des tests et le travail en équipe. " +
    "Prochaine étape : programmer cette séance en janvier et partager les supports sur le dépôt de la communauté.",
};

async function navigateur() {
  const racine = path.resolve("node_modules/.remotion/chrome-headless-shell");
  const version = (await readdir(racine))[0];
  const exe = path.join(racine, version, "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe");
  return puppeteer.launch({ executablePath: exe, args: ["--lang=fr-FR"], env: { ...process.env, LANG: "fr_FR.UTF-8" }, defaultViewport: { width: L, height: H, deviceScaleFactor: 2 } });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function aller(page, url) {
  await page.setViewport({ width: L, height: H, deviceScaleFactor: 2 });
  await page.goto(BASE + url, { waitUntil: "networkidle0", timeout: 120_000 });
  await pause(1500);
}

/**
 * Capture d'écran. En mode complet, la fenêtre prend la hauteur de toute la page :
 * la barre latérale fixe s'étire alors sur toute la hauteur au lieu de flotter au milieu.
 */
async function capturer(page, nom, { complet = false } = {}) {
  await page.evaluate(() => document.querySelector("nextjs-portal")?.remove());
  if (complet) {
    await page.evaluate(() => window.scrollTo(0, 0));
    const hauteur = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
    await page.setViewport({ width: L, height: Math.min(hauteur, 8000), deviceScaleFactor: 2 });
    await pause(800);
  }
  await page.screenshot({ path: path.join(SORTIE, `${nom}.png`) });
  if (complet) await page.setViewport({ width: L, height: H, deviceScaleFactor: 2 });
  console.log("  ", nom);
}

async function connecter(page, qui) {
  await page.deleteCookie(...(await page.cookies()));
  await aller(page, "/connexion");
  await page.type('input[name="email"]', `${qui}@${DOMAINE}`);
  await page.type('input[name="motDePasse"]', MDP);
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0", timeout: 120_000 }), page.click('form button[type="submit"]')]);
  if (page.url().includes("/connexion")) throw new Error(`Connexion refusée pour ${qui}`);
}

async function lienVers(page, motif, texte) {
  return page.evaluate(
    (m, t) =>
      [...document.querySelectorAll("a[href]")]
        .filter((a) => new RegExp(m).test(a.getAttribute("href")) && (!t || a.textContent?.includes(t)))
        .map((a) => a.getAttribute("href"))[0],
    motif,
    texte ?? null,
  );
}

async function cliquerTexte(page, texte) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll("button, a")].find((e) => e.textContent?.trim().startsWith(t) && !e.disabled);
    b?.scrollIntoView({ block: "center" });
    b?.click();
    return Boolean(b);
  }, texte);
  if (!ok) throw new Error(`Bouton introuvable : ${texte}`);
}

async function evenementDemo(page) {
  await aller(page, `/evenements?q=${encodeURIComponent(EVENEMENT_DEMO)}`);
  const lien = await lienVers(page, "^/evenements/[0-9a-f-]{36}$", EVENEMENT_DEMO);
  if (!lien) throw new Error(`Événement introuvable : ${EVENEMENT_DEMO}`);
  return lien;
}

async function main() {
  await mkdir(SORTIE, { recursive: true });
  const nav = await navigateur();
  const page = await nav.newPage();
  await page.setExtraHTTPHeaders({ "Accept-Language": "fr-FR,fr;q=0.9" });
  page.setDefaultTimeout(120_000);

  if (voulu("public")) {
    console.log("Public");
    await aller(page, "/public");
    await capturer(page, "public-accueil");
    await capturer(page, "public-accueil-complet", { complet: true });
    await aller(page, "/public/agenda");
    await capturer(page, "public-agenda", { complet: true });
    await aller(page, "/public/communautes");
    await capturer(page, "public-annuaire", { complet: true });
    await aller(page, "/public/agenda");
    const evInscription = await page.evaluate(() =>
      [...document.querySelectorAll("a[href^='/public/evenements/']")].find((a) => a.textContent?.includes("Inscriptions ouvertes"))?.getAttribute("href"),
    );
    if (evInscription) {
      await aller(page, evInscription);
      await capturer(page, "public-evenement", { complet: true });
    }
    await aller(page, "/presence");
    await capturer(page, "public-presence");
    await aller(page, "/connexion");
    await capturer(page, "connexion");
  }

  if (voulu("preparer")) {
    // Bilan fictif plus complet, saisi par le formulaire de l'application, sur la base locale.
    console.log("Préparation du bilan de démonstration");
    await connecter(page, "admin");
    const ev = await evenementDemo(page);
    await aller(page, `${ev}/modifier`);
    for (const [nom, valeur] of Object.entries(BILAN)) {
      await page.$eval(`textarea[name="${nom}"]`, (el) => {
        el.value = "";
      });
      await page.type(`textarea[name="${nom}"]`, valeur, { delay: 0 });
    }
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle0", timeout: 120_000 }),
      page.$eval('textarea[name="reportText"]', (el) => el.closest("form").requestSubmit()),
    ]);
    console.log("   bilan enregistré :", page.url());
  }

  if (voulu("admin")) {
    console.log("Administrateur");
    await connecter(page, "admin");
    await aller(page, "/tableau-de-bord");
    await capturer(page, "admin-tableau-de-bord");
    await capturer(page, "admin-tableau-de-bord-complet", { complet: true });
    await aller(page, "/communautes");
    await capturer(page, "admin-communautes");
    const fiche = await lienVers(page, "^/communautes/[0-9a-f-]{36}$", "Lomé Web");
    await aller(page, "/communautes/nouvelle");
    await capturer(page, "admin-communaute-nouvelle");
    // Formulaire rempli pour l'image, jamais envoyé : aucune donnée créée.
    await page.type('input[name="name"]', "Flutter Lomé Démo");
    const desc = await page.$('textarea[name="description"]');
    if (desc) await desc.type("Communauté fictive de démonstration : ateliers mensuels sur le développement mobile avec Flutter.");
    await capturer(page, "admin-communaute-nouvelle-remplie", { complet: true });
    if (fiche) {
      await aller(page, fiche);
      await capturer(page, "admin-communaute-fiche");
      await capturer(page, "admin-communaute-fiche-complete", { complet: true });
    }
    await aller(page, "/utilisateurs");
    await capturer(page, "admin-utilisateurs");
    await aller(page, "/evenements");
    await capturer(page, "admin-evenements");
    await capturer(page, "admin-evenements-complet", { complet: true });
    await aller(page, "/evenements/nouveau");
    await capturer(page, "admin-evenement-nouveau", { complet: true });
    const ev = await evenementDemo(page);
    await aller(page, ev);
    await capturer(page, "admin-evenement-fiche");
    await capturer(page, "admin-evenement-fiche-complete", { complet: true });
    await aller(page, "/conventions");
    await capturer(page, "admin-conventions");
    await capturer(page, "admin-conventions-complet", { complet: true });
    const convention = await lienVers(page, "^/conventions/[0-9a-f-]{36}$");
    if (convention) {
      await aller(page, convention);
      await capturer(page, "admin-convention-fiche");
      await capturer(page, "admin-convention-fiche-complete", { complet: true });
    }
    await aller(page, "/journal");
    await capturer(page, "admin-journal");
    await aller(page, "/rapports");
    await capturer(page, "admin-rapports");
    await capturer(page, "admin-rapports-complet", { complet: true });
  }

  if (voulu("ia")) {
    // Vraies générations Gemini, sur des données fictives uniquement.
    console.log("Assistance IA");
    await connecter(page, "admin");
    const ev = await evenementDemo(page);
    await aller(page, ev);
    await cliquerTexte(page, "Résumer le compte rendu");
    await page.waitForFunction(() => !document.body.innerText.includes("Génération en cours") && document.body.innerText.includes("Points à suivre"), { timeout: 120_000 });
    await pause(1500);
    await capturer(page, "admin-ia-resume", { complet: true });
    await aller(page, "/rapports");
    await cliquerTexte(page, "Rédiger un brouillon");
    await page.waitForFunction(() => !document.body.innerText.includes("Rédaction en cours") && document.querySelector("article h3"), { timeout: 120_000 });
    await pause(1500);
    await capturer(page, "admin-ia-rapport", { complet: true });
  }

  if (voulu("qr")) {
    // Parcours réel du code QR : page d'administration, affiche imprimable, puis page ouverte par le visiteur.
    console.log("Code QR de présence");
    await connecter(page, "admin");
    await aller(page, "/presences");
    await capturer(page, "admin-presences");
    const lien = await page.evaluate(() => (document.body.innerHTML.match(/\/presence\?code=[A-Za-z0-9_\-%.]+/) ?? [])[0]);
    await aller(page, "/affiche-presence");
    await capturer(page, "affiche-presence");
    if (lien) {
      await page.deleteCookie(...(await page.cookies()));
      await aller(page, lien.replaceAll("&amp;", "&"));
      await capturer(page, "public-presence-valide");
    } else console.log("   lien de présence introuvable dans /presences");
  }

  if (voulu("responsable")) {
    console.log("Responsable");
    await connecter(page, "admin");
    await aller(page, "/conventions");
    const convention = await lienVers(page, "^/conventions/[0-9a-f-]{36}$");
    await connecter(page, "responsable2");
    await aller(page, "/tableau-de-bord");
    await capturer(page, "responsable-tableau-de-bord");
    await aller(page, "/communautes");
    await capturer(page, "responsable-communautes");
    await aller(page, "/evenements/nouveau");
    await capturer(page, "responsable-evenement-nouveau", { complet: true });
    if (convention) {
      await aller(page, convention);
      await capturer(page, "responsable-convention-refusee");
    }
    await connecter(page, "admin");
    await aller(page, "/journal");
    await capturer(page, "admin-journal-apres-refus");
  }

  await nav.close();

  // Dimensions des captures (en pixels CSS), lues par la vidéo.
  const dims = {};
  for (const f of (await readdir(SORTIE)).filter((x) => x.endsWith(".png")).sort()) {
    const b = Buffer.alloc(24);
    const fh = await (await import("node:fs/promises")).open(path.join(SORTIE, f));
    await fh.read(b, 0, 24, 0);
    await fh.close();
    dims[f.replace(".png", "")] = { l: b.readUInt32BE(16) / 2, h: b.readUInt32BE(20) / 2 };
  }
  await writeFile(path.resolve("src/captures.json"), JSON.stringify(dims, null, 2) + "\n");
  console.log(`${Object.keys(dims).length} captures recensées dans src/captures.json`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
