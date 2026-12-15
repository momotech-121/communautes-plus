import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { DOMAINE_DEMO, SEUILS_ALERTE_PAR_DEFAUT, type TypeEvenement } from "@/lib/constantes";
import {
  accounts,
  communities,
  communityMemberships,
  conventions,
  events,
  settings,
  users,
} from "./schema";
import type { Db } from "./types";

// Toutes les données ci-dessous sont fictives. Les adresses utilisent le domaine
// réservé .invalid, qui ne peut jamais correspondre à une vraie boîte mail.
export { DOMAINE_DEMO };
export const MARQUE_DEMO = "[DÉMO]";

export const COMPTES_DEMO = {
  admin: { nom: "Administrateur Démo", email: `admin@${DOMAINE_DEMO}` },
  responsable1: { nom: "Responsable Démo Un", email: `responsable1@${DOMAINE_DEMO}` },
  responsable2: { nom: "Responsable Démo Deux", email: `responsable2@${DOMAINE_DEMO}` },
  responsable3: { nom: "Responsable Démo Trois", email: `responsable3@${DOMAINE_DEMO}` },
  inactif: { nom: "Ancien Responsable Démo", email: `inactif@${DOMAINE_DEMO}` },
} as const;

const TABLES_A_VIDER = [
  "event_checkins", "event_media", "event_registrations", "notifications", "ai_generations", "audit_logs", "settings", "conventions", "event_attachments",
  "events", "community_memberships", "communities", "rate_limits", "sessions", "accounts",
  "verifications", "access_requests", "users",
];

export async function reinitialiserDonnees(db: Db) {
  await db.execute(sql.raw(`TRUNCATE TABLE ${TABLES_A_VIDER.join(", ")} RESTART IDENTITY CASCADE`));
}

// Générateur pseudo aléatoire déterministe : le seed produit toujours les mêmes données.
function generateur(graine: number) {
  let a = graine;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const JOUR = 24 * 60 * 60 * 1000;
const enJours = (base: Date, n: number) => new Date(base.getTime() + n * JOUR);
const dateIso = (d: Date) => d.toISOString().slice(0, 10);

const COMMUNAUTES = [
  { nom: "Lomé Web Démo", slug: "lome-web-demo", domaines: ["Développement web", "Logiciel libre"], membres: 120, lieu: "Lomé, Tokoin", resp: "responsable1" },
  { nom: "Données et IA Togo Démo", slug: "donnees-ia-togo-demo", domaines: ["Données et IA"], membres: 85, lieu: "Lomé, Adidogomé", resp: "responsable1" },
  { nom: "Cyber Sécurité Lomé Démo", slug: "cybersecurite-lome-demo", domaines: ["Cybersécurité", "Réseaux et cloud"], membres: 60, lieu: "Lomé, Bè", resp: "responsable2" },
  { nom: "Filles et Tech Démo", slug: "filles-et-tech-demo", domaines: ["Inclusion et jeunesse", "Développement mobile"], membres: 95, lieu: "Lomé, Agoè", resp: "responsable3" },
  { nom: "Réseaux et Cloud Démo", slug: "reseaux-cloud-demo", domaines: ["Réseaux et cloud"], membres: 45, lieu: "Lomé, Hédzranawoé", resp: null },
  { nom: "Makers Lomé Démo", slug: "makers-lome-demo", domaines: ["Robotique et objets connectés"], membres: 30, lieu: "Lomé, Nyékonakpoè", resp: null, inactive: true },
] as const;

// Positions fictives à l'échelle du quartier, pour la carte de l'annuaire.
export const POSITIONS_DEMO: Record<string, [number, number]> = {
  "lome-web-demo": [6.145, 1.219], // Tokoin
  "donnees-ia-togo-demo": [6.17, 1.155], // Adidogomé
  "cybersecurite-lome-demo": [6.133, 1.24], // Bè
  "filles-et-tech-demo": [6.235, 1.195], // Agoè
  "reseaux-cloud-demo": [6.164, 1.246], // Hédzranawoé
  "makers-lome-demo": [6.128, 1.205], // Nyékonakpoè
};

const TYPES: TypeEvenement[] = ["atelier", "formation", "conference", "meetup", "hackathon", "atelier", "meetup"];
const THEMES = ["Introduction", "Bonnes pratiques", "Projet pratique", "Retour d'expérience", "Initiation", "Atelier ouvert"];

export async function seedDemo(db: Db, options: { motDePasse: string; maintenant?: Date }) {
  const maintenant = options.maintenant ?? new Date();
  const hasard = generateur(2026);
  const motDePasseHache = await hashPassword(options.motDePasse);

  return db.transaction(async (tx) => {
    const idsUtilisateurs: Record<string, string> = {};
    for (const [cle, c] of Object.entries(COMPTES_DEMO)) {
      const [u] = await tx
        .insert(users)
        .values({
          name: c.nom,
          email: c.email,
          emailVerified: true,
          role: cle === "admin" ? "admin" : "responsable",
          status: cle === "inactif" ? "desactive" : "actif",
        })
        .returning({ id: users.id });
      idsUtilisateurs[cle] = u!.id;
      await tx.insert(accounts).values({
        userId: u!.id,
        accountId: u!.id,
        providerId: "credential",
        password: motDePasseHache,
      });
    }

    const idsCommunautes: Record<string, string> = {};
    for (const c of COMMUNAUTES) {
      const [row] = await tx
        .insert(communities)
        .values({
          name: c.nom,
          slug: c.slug,
          description: `${MARQUE_DEMO} Communauté fictive utilisée pour la démonstration.`,
          domains: [...c.domaines],
          foundedOn: dateIso(enJours(maintenant, -Math.round(300 + hasard() * 1200))),
          location: c.lieu,
          // Centre approximatif du quartier, jamais une adresse précise.
          latitude: POSITIONS_DEMO[c.slug]?.[0] ?? null,
          longitude: POSITIONS_DEMO[c.slug]?.[1] ?? null,
          contactEmail: `${c.slug}@${DOMAINE_DEMO}`,
          contactPhone: "+228 90 00 00 00",
          socialLinks: { facebook: `https://example.invalid/${c.slug}` },
          status: "inactive" in c ? "inactive" : "active",
          estimatedMembers: c.membres,
        })
        .returning({ id: communities.id });
      idsCommunautes[c.slug] = row!.id;
      if (c.resp) {
        await tx.insert(communityMemberships).values({ userId: idsUtilisateurs[c.resp]!, communityId: row!.id });
      }
    }

    // Une communauté archivée, pour montrer qu'elle reste dans l'historique.
    await tx.insert(communities).values({
      name: "Ancien Club Démo",
      slug: "ancien-club-demo",
      description: `${MARQUE_DEMO} Communauté fictive archivée.`,
      domains: ["Développement web"],
      status: "inactive",
      archivedAt: enJours(maintenant, -90),
    });

    // Événements : douze mois d'historique et quelques dates à venir, pour des statistiques lisibles.
    const communautesActives = COMMUNAUTES.filter((c) => !("inactive" in c));
    let numero = 0;
    for (const c of communautesActives) {
      const nombre = 6 + Math.floor(hasard() * 5);
      for (let i = 0; i < nombre; i++) {
        numero++;
        const decalage = Math.round(-330 + hasard() * 400);
        const debut = enJours(maintenant, decalage);
        debut.setUTCHours(9 + Math.floor(hasard() * 8), 0, 0, 0);
        const fin = new Date(debut.getTime() + (2 + Math.floor(hasard() * 4)) * 60 * 60 * 1000);
        const passe = fin < maintenant;
        const annule = passe && hasard() < 0.08;
        const statut = annule ? "annule" : passe ? "realise" : hasard() < 0.25 ? "brouillon" : "planifie";
        const participants = 15 + Math.floor(hasard() * 110);
        const jeunes = Math.floor(participants * (0.4 + hasard() * 0.4));
        const type = TYPES[Math.floor(hasard() * TYPES.length)]!;
        const theme = THEMES[Math.floor(hasard() * THEMES.length)]!;
        const createur = c.resp ? idsUtilisateurs[c.resp]! : idsUtilisateurs.admin!;
        const valide = statut === "realise" && hasard() < 0.7;
        await tx.insert(events).values({
          communityId: idsCommunautes[c.slug]!,
          title: `${theme} ${numero} (démo)`,
          description: `${MARQUE_DEMO} Événement fictif.`,
          type,
          location: c.lieu,
          startsAt: debut,
          endsAt: fin,
          status: statut,
          objectives: "Faire progresser les participants sur un sujet pratique.",
          outcomes: statut === "realise" ? "Objectifs atteints, supports partagés avec la communauté." : "",
          attendanceCount: statut === "realise" ? participants : null,
          youthCount: statut === "realise" ? jeunes : null,
          reportText:
            statut === "realise"
              ? `${MARQUE_DEMO} Compte rendu fictif : la séance a réuni ${participants} personnes autour d'exercices pratiques. Les participants ont demandé une session de suivi le mois suivant.`
              : "",
          createdBy: createur,
          validatedAt: valide ? enJours(fin, 2) : null,
          validatedBy: valide ? idsUtilisateurs.admin! : null,
        });
      }
    }

    // Conventions : les échéances sont réparties pour montrer chaque niveau d'alerte.
    const modeles = [
      { ref: "CONV-DEMO-001", slug: "lome-web-demo", expire: 5, statut: "active" },
      { ref: "CONV-DEMO-002", slug: "donnees-ia-togo-demo", expire: 25, statut: "active" },
      { ref: "CONV-DEMO-003", slug: "cybersecurite-lome-demo", expire: 80, statut: "active" },
      { ref: "CONV-DEMO-004", slug: "filles-et-tech-demo", expire: 300, statut: "active" },
      { ref: "CONV-DEMO-005", slug: "reseaux-cloud-demo", expire: -20, statut: "active" },
      { ref: "CONV-DEMO-006", slug: "lome-web-demo", expire: 400, statut: "en_preparation" },
      { ref: "CONV-DEMO-007", slug: "makers-lome-demo", expire: 120, statut: "resiliee" },
    ] as const;
    for (const m of modeles) {
      const expiration = enJours(maintenant, m.expire);
      await tx.insert(conventions).values({
        communityId: idsCommunautes[m.slug]!,
        reference: m.ref,
        purpose: `${MARQUE_DEMO} Convention fictive de partenariat pour des ateliers et formations.`,
        signedAt: m.statut === "en_preparation" ? null : dateIso(enJours(expiration, -365)),
        startsAt: dateIso(enJours(expiration, -365)),
        expiresAt: dateIso(expiration),
        status: m.statut,
        internalNotes: `${MARQUE_DEMO} Note interne fictive, réservée à l'Institut.`,
        followUpUserId: idsUtilisateurs.admin!,
        createdBy: idsUtilisateurs.admin!,
      });
    }

    await tx.insert(settings).values({
      key: "convention_alert_days",
      value: [...SEUILS_ALERTE_PAR_DEFAUT],
      updatedBy: idsUtilisateurs.admin!,
    });

    // Espace public de démonstration : quatre communautés publiées, avec leurs
    // événements non brouillons. Les autres restent privées, comme par défaut.
    const PUBLIEES = ["lome-web-demo", "donnees-ia-togo-demo", "filles-et-tech-demo", "cybersecurite-lome-demo"];
    await tx.execute(sql`update communities set published_at = now() where slug in ${PUBLIEES} and archived_at is null`);
    await tx.execute(
      sql`update events set published_at = now() where status <> 'brouillon'
          and community_id in (select id from communities where published_at is not null)`,
    );

    return { utilisateurs: idsUtilisateurs, communautes: idsCommunautes };
  });
}
