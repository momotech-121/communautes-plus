// Produit un classeur de présences d'exemple, avec des données fictives, pour contrôler sa mise en page :
//   npx tsx --tsconfig tsconfig.json scripts/apercu-excel-presences.ts <fichier.xlsx>
import { writeFile } from "node:fs/promises";
import { classeurPresences } from "@/server/presences-excel";

const sortie = process.argv[2] ?? "apercu-presences.xlsx";
const jour = new Date("2026-12-15T14:00:00Z");
const noms = ["Kossi Amégah", "Akossiwa Mensah", "Edem Agbeko", "Yawa Lawson", "Komi Adjovi", "Afi Kpodar", "Sena Dogbe", "Mawuli Tsogbe"];
const lignes = noms.map((nom, i) => ({
  communaute: i < 5 ? "Lomé Web Démo" : "Cyber Sécurité Lomé Démo",
  evenement: i < 5 ? "Atelier Next.js du jour" : "Initiation à la sécurité web",
  jour,
  nom,
  jeune: i % 3 !== 2,
  email: i % 4 === 3 ? null : `${nom.split(" ")[0]!.toLowerCase()}@exemple.invalid`,
  telephone: i % 3 === 1 ? null : `+2289000000${i}`,
  date: new Date(jour.getTime() + i * 7 * 60000),
}));

const tampon = await classeurPresences(lignes, {
  titre: "Liste des présences",
  sousTitre: "Tous les événements · toutes les communautés",
  maintenant: new Date("2026-12-15T21:40:00Z"),
});
await writeFile(sortie, tampon);
console.log(`Écrit : ${sortie} (${tampon.length} o)`);
