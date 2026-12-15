import { and, eq, gte, inArray, isNull, like, ne } from "drizzle-orm";
import { DOMAINE_DEMO, type TypeEvenement } from "@/lib/constantes";
import { communities, events, users } from "./schema";
import { MARQUE_DEMO, POSITIONS_DEMO } from "./seed-demo";
import type { Db } from "./types";

// Remise en vitrine des données de démonstration, sans rien effacer.
// Ne touche QUE les communautés fictives (slug en « -demo ») : les publie, les place sur
// la carte, publie leurs événements déjà déclarés et complète l'agenda à venir avec un
// programme fictif. Relançable sans risque : rien n'est créé deux fois.

const JOUR = 24 * 60 * 60 * 1000;

type Rendezvous = {
  communaute: string;
  titre: string;
  type: TypeEvenement;
  dans: number; // jours à partir d'aujourd'hui
  heure: number; // heure de Lomé (UTC)
  duree: number; // heures
  lieu: string;
  description: string;
  places?: number; // inscriptions ouvertes avec cette capacité
};

export const PROGRAMME_DEMO: readonly Rendezvous[] = [
  {
    communaute: "lome-web-demo",
    titre: "Construire une application web avec Next.js (démo)",
    type: "atelier",
    dans: 3,
    heure: 9,
    duree: 4,
    lieu: "Institut français du Togo, salle 2",
    description: "Une matinée pour créer pas à pas une petite application web, de la première page à la mise en ligne. Venez avec votre ordinateur.",
    places: 30,
  },
  {
    communaute: "cybersecurite-lome-demo",
    titre: "Sécuriser ses comptes en ligne (démo)",
    type: "conference",
    dans: 6,
    heure: 15,
    duree: 2,
    lieu: "Institut français du Togo, auditorium",
    description: "Mots de passe, double authentification, hameçonnage : les bons réflexes expliqués simplement, suivis d'un temps de questions.",
  },
  {
    communaute: "filles-et-tech-demo",
    titre: "Initiation au développement mobile (démo)",
    type: "formation",
    dans: 9,
    heure: 10,
    duree: 3,
    lieu: "Lomé, Agoè",
    description: "Premiers pas avec une application mobile : interface, données, test sur téléphone. Ouvert aux débutantes.",
    places: 25,
  },
  {
    communaute: "donnees-ia-togo-demo",
    titre: "Rencontre Données et IA du mois (démo)",
    type: "meetup",
    dans: 13,
    heure: 17,
    duree: 2,
    lieu: "Institut français du Togo, médiathèque",
    description: "Deux présentations courtes sur des projets de données menés à Lomé, puis échanges libres autour d'un verre.",
  },
  {
    communaute: "lome-web-demo",
    titre: "Contribuer au logiciel libre (démo)",
    type: "atelier",
    dans: 17,
    heure: 14,
    duree: 3,
    lieu: "Lomé, Tokoin",
    description: "Trouver un projet, lire le code, proposer une première correction : un après-midi accompagné pour se lancer.",
  },
  {
    communaute: "reseaux-cloud-demo",
    titre: "Déployer dans le cloud sans se ruiner (démo)",
    type: "formation",
    dans: 20,
    heure: 9,
    duree: 3,
    lieu: "Lomé, Hédzranawoé",
    description: "Hébergement, bases de données et coûts : ce que proposent les offres gratuites et comment ne pas se laisser surprendre.",
  },
  {
    communaute: "filles-et-tech-demo",
    titre: "Hackathon « Services utiles pour Lomé » (démo)",
    type: "hackathon",
    dans: 27,
    heure: 8,
    duree: 10,
    lieu: "Institut français du Togo, scène extérieure",
    description: "Une journée en équipes pour imaginer et prototyper un service numérique utile au quotidien. Jury et restitution en fin de journée.",
    places: 60,
  },
  {
    communaute: "cybersecurite-lome-demo",
    titre: "Atelier capture du drapeau (démo)",
    type: "atelier",
    dans: 34,
    heure: 14,
    duree: 4,
    lieu: "Lomé, Bè",
    description: "Des défis de sécurité à résoudre en binôme, du plus simple au plus corsé. Aucun prérequis, juste de la curiosité.",
    places: 40,
  },
  {
    communaute: "donnees-ia-togo-demo",
    titre: "Introduction à l'apprentissage automatique (démo)",
    type: "formation",
    dans: 41,
    heure: 9,
    duree: 4,
    lieu: "Lomé, Adidogomé",
    description: "Comprendre ce que fait un modèle, entraîner un premier exemple et apprendre à en mesurer les limites.",
  },
];

export type BilanVitrine = { communautesPubliees: number; communautesPlacees: number; evenementsPublies: number; evenementsCrees: number };

export async function preparerVitrine(db: Db, maintenant = new Date()): Promise<BilanVitrine> {
  return db.transaction(async (tx) => {
    const demo = await tx
      .select({ id: communities.id, slug: communities.slug, publiee: communities.publishedAt, latitude: communities.latitude })
      .from(communities)
      .where(and(like(communities.slug, "%-demo"), isNull(communities.archivedAt)));
    if (demo.length === 0) throw new Error("Aucune communauté de démonstration trouvée : lancer d'abord le seed.");
    const ids = demo.map((c) => c.id);
    const parSlug = new Map(demo.map((c) => [c.slug, c.id]));

    // Créateur des rendez-vous : l'administrateur de démonstration, sinon le premier administrateur.
    const [auteur] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, `admin@${DOMAINE_DEMO}`))
      .limit(1)
      .then(async (r) => (r.length ? r : tx.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1)));
    if (!auteur) throw new Error("Aucun administrateur pour signer les événements de démonstration.");

    let communautesPubliees = 0;
    let communautesPlacees = 0;
    for (const c of demo) {
      const position = POSITIONS_DEMO[c.slug];
      const maj: Partial<typeof communities.$inferInsert> = {};
      if (!c.publiee) {
        maj.publishedAt = maintenant;
        communautesPubliees++;
      }
      if (c.latitude === null && position) {
        maj.latitude = position[0];
        maj.longitude = position[1];
        communautesPlacees++;
      }
      if (Object.keys(maj).length) await tx.update(communities).set(maj).where(eq(communities.id, c.id));
    }

    // Événements déjà déclarés (hors brouillons) : publiés dans l'agenda.
    const publies = await tx
      .update(events)
      .set({ publishedAt: maintenant })
      .where(and(inArray(events.communityId, ids), ne(events.status, "brouillon"), isNull(events.publishedAt)))
      .returning({ id: events.id });

    // Programme à venir : chaque rendez-vous absent est créé, publié, inscriptions ouvertes s'il a des places.
    const aVenir = await tx
      .select({ titre: events.title, communaute: events.communityId })
      .from(events)
      .where(and(inArray(events.communityId, ids), gte(events.endsAt, maintenant)));
    const existants = new Set(aVenir.map((e) => `${e.communaute}|${e.titre}`));
    let evenementsCrees = 0;
    for (const r of PROGRAMME_DEMO) {
      const communityId = parSlug.get(r.communaute);
      if (!communityId || existants.has(`${communityId}|${r.titre}`)) continue;
      const debut = new Date(maintenant.getTime() + r.dans * JOUR);
      debut.setUTCHours(r.heure, 0, 0, 0);
      await tx.insert(events).values({
        communityId,
        title: r.titre,
        description: `${r.description}\n\n${MARQUE_DEMO} Événement fictif, pour la démonstration du portail.`,
        type: r.type,
        location: r.lieu,
        startsAt: debut,
        endsAt: new Date(debut.getTime() + r.duree * 60 * 60 * 1000),
        status: "planifie",
        objectives: "Faire découvrir un sujet pratique et donner envie de revenir.",
        createdBy: auteur.id,
        publishedAt: maintenant,
        registrationOpen: Boolean(r.places),
        capacity: r.places ?? null,
      });
      evenementsCrees++;
    }

    return { communautesPubliees, communautesPlacees, evenementsPublies: publies.length, evenementsCrees };
  });
}
