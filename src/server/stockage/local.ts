import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { verifierCle, type Stockage } from "./types";

// Dossier local hors de public/ : rien n'y est servi directement par Next.
// Pour le développement et la démonstration sur une machine ; en production
// serverless le disque n'est pas conservé, il faut le pilote S3.
export function creerStockageLocal(dossier: string): Stockage {
  const racine = path.resolve(dossier);
  const chemin = (cle: string) => {
    verifierCle(cle);
    const p = path.resolve(racine, ...cle.split("/"));
    if (!p.startsWith(racine + path.sep)) throw new Error("Chemin hors du stockage");
    return p;
  };
  return {
    async deposer(cle, octets) {
      const p = chemin(cle);
      await mkdir(path.dirname(p), { recursive: true });
      await writeFile(p, octets, { flag: "wx" });
    },
    async lire(cle) {
      return new Uint8Array(await readFile(chemin(cle)));
    },
    async supprimer(cle) {
      await rm(chemin(cle), { force: true });
    },
  };
}
