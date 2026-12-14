import { Coquille } from "@/components/coquille/coquille";
import { raccourcisPour, sectionsPour } from "@/lib/navigation";
import { exigerActeurPage } from "@/server/session";
import { actionDeconnexion } from "../actions-session";

// La mise en page ne protège rien à elle seule : chaque page et chaque action
// revérifient l'accès côté serveur.
export default async function MiseEnPageApplication({ children }: { children: React.ReactNode }) {
  const acteur = await exigerActeurPage();
  const sections = sectionsPour(acteur.role).map(({ href, libelle, court }) => ({ href, libelle, court }));
  const commandes = [
    ...sections.map((s) => ({ href: s.href, libelle: s.libelle, groupe: "Page" })),
    ...raccourcisPour(acteur.role).map((r) => ({ href: r.href, libelle: r.libelle, groupe: "Action", motsCles: r.motsCles })),
  ];
  return (
    <Coquille
      sections={sections}
      commandes={commandes}
      utilisateur={{ nom: acteur.nom, role: acteur.role }}
      deconnexion={actionDeconnexion}
    >
      {children}
    </Coquille>
  );
}
