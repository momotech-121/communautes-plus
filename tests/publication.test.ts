import { and, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  agendaPublic,
  chiffresPublics,
  communautePublique,
  communautesPubliques,
  evenementPublic,
  publierCommunaute,
  publierEvenement,
} from "@/server/publication";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur; // Lomé Web, Données et IA
let resp2: Acteur; // Cyber Sécurité
let publieesParLeSeed: string[] = [];
let agendaDuSeed = 0;

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    return "autre";
  }
};

const communaute = async (slug: string) => (await db.select().from(communities).where(eq(communities.slug, slug)))[0]!;
const evenementDe = async (slug: string, statut: "planifie" | "realise" | "brouillon" | "publiable") => {
  const c = await communaute(slug);
  const liste = await db.select().from(events).where(eq(events.communityId, c.id));
  return liste.find((e) => (statut === "publiable" ? e.status !== "brouillon" : e.status === statut))!;
};

// Ce qui ne doit jamais sortir dans l'espace public.
const CLES_INTERDITES = ["contactEmail", "contactPhone", "attendanceCount", "youthCount", "reportText", "estimatedMembers", "createdBy", "id"];

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  publieesParLeSeed = (await communautesPubliques(db)).map((c) => c.slug);
  agendaDuSeed = (await agendaPublic(db, "passes")).total + (await agendaPublic(db, "a_venir")).total;
  // Le seed publie quelques fiches pour la démonstration : on repart d'un état vierge.
  await db.update(communities).set({ publishedAt: null });
  await db.update(events).set({ publishedAt: null });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("seed de démonstration", () => {
  it("publie quatre communautés fictives et leurs événements non brouillons", () => {
    expect(publieesParLeSeed.sort()).toEqual(["cybersecurite-lome-demo", "donnees-ia-togo-demo", "filles-et-tech-demo", "lome-web-demo"]);
    expect(agendaDuSeed).toBeGreaterThan(0);
  });
});

describe("rien n'est public par défaut", () => {
  it("une communauté ou un événement créé n'est pas publié", async () => {
    const [c] = await db.insert(communities).values({ name: "Club Neuf Démo", slug: "club-neuf-demo" }).returning();
    expect(c!.publishedAt).toBeNull();
    const [e] = await db
      .insert(events)
      .values({ communityId: c!.id, title: "Atelier", startsAt: new Date(), endsAt: new Date(), status: "planifie", createdBy: admin.id })
      .returning();
    expect(e!.publishedAt).toBeNull();
    await db.delete(events).where(eq(events.id, e!.id));
    await db.delete(communities).where(eq(communities.id, c!.id));
  });

  it("annuaire et agenda vides tant que personne n'a publié", async () => {
    expect(await communautesPubliques(db)).toEqual([]);
    expect((await agendaPublic(db, "a_venir")).total).toBe(0);
    expect((await agendaPublic(db, "passes")).total).toBe(0);
    expect(await communautePublique(db, "lome-web-demo")).toBeNull();
  });
});

describe("droit de publier", () => {
  it("un responsable publie sa communauté, pas celle d'un autre", async () => {
    const lomeWeb = await communaute("lome-web-demo");
    const cyber = await communaute("cybersecurite-lome-demo");
    expect(await codeDe(publierCommunaute(db, resp1, cyber.id, true))).toBe("introuvable");
    await publierCommunaute(db, resp1, lomeWeb.id, true);
    expect((await communautesPubliques(db)).map((c) => c.slug)).toEqual(["lome-web-demo"]);
  });

  it("un responsable publie les événements de ses communautés seulement, jamais un brouillon", async () => {
    const planifie = await evenementDe("lome-web-demo", "planifie");
    const cyberPlanifie = await evenementDe("cybersecurite-lome-demo", "publiable");
    expect(await codeDe(publierEvenement(db, resp2, planifie.id, true))).toBe("introuvable");
    expect(await codeDe(publierEvenement(db, resp1, cyberPlanifie.id, true))).toBe("introuvable");
    await publierEvenement(db, resp1, planifie.id, true);
    expect(await evenementPublic(db, planifie.id)).not.toBeNull();

    const [brouillon] = await db.select().from(events).where(eq(events.status, "brouillon")).limit(1);
    if (brouillon) {
      expect(await codeDe(publierEvenement(db, admin, brouillon.id, true))).toBe("metier");
    }
  });

  it("retirer la publication rend l'événement invisible", async () => {
    const planifie = await evenementDe("lome-web-demo", "planifie");
    await publierEvenement(db, resp1, planifie.id, false);
    expect(await evenementPublic(db, planifie.id)).toBeNull();
    await publierEvenement(db, resp1, planifie.id, true);
  });
});

describe("contenu exposé", () => {
  it("ni contact, ni effectif, ni chiffres par événement, ni identifiant interne", async () => {
    const realise = await evenementDe("lome-web-demo", "realise");
    await publierEvenement(db, admin, realise.id, true);
    const fiche = (await communautePublique(db, "lome-web-demo"))!;
    const exposes = [fiche, ...fiche.aVenir, ...fiche.passes, ...(await communautesPubliques(db))];
    for (const objet of exposes) {
      for (const cle of CLES_INTERDITES.filter((c) => c !== "id" || objet === fiche)) expect(objet).not.toHaveProperty(cle);
    }
    expect(fiche.passes.length + fiche.aVenir.length).toBeGreaterThanOrEqual(2);
  });

  it("un événement publié d'une communauté non publiée reste visible, sans lien vers la communauté", async () => {
    const cyberPlanifie = await evenementDe("cybersecurite-lome-demo", "publiable");
    await publierEvenement(db, resp2, cyberPlanifie.id, true);
    const e = (await evenementPublic(db, cyberPlanifie.id))!;
    expect(e.communaute).toBe("Cyber Sécurité Lomé Démo");
    expect(e.communauteSlug).toBeNull();
  });

  it("archiver une communauté retire aussitôt ses événements du public", async () => {
    const lomeWeb = await communaute("lome-web-demo");
    const publies = await db.select({ id: events.id }).from(events).where(and(eq(events.communityId, lomeWeb.id), isNotNull(events.publishedAt)));
    await db.update(communities).set({ archivedAt: new Date() }).where(eq(communities.id, lomeWeb.id));
    for (const { id } of publies) expect(await evenementPublic(db, id)).toBeNull();
    expect(await communautePublique(db, "lome-web-demo")).toBeNull();
    await db.update(communities).set({ archivedAt: null }).where(eq(communities.id, lomeWeb.id));
  });
});

describe("chiffres publics", () => {
  it("ne comptent que les bilans validés de l'année, calculés en SQL", async () => {
    const maintenant = new Date();
    const c = await chiffresPublics(db, maintenant);
    const debut = new Date(Date.UTC(maintenant.getUTCFullYear(), 0, 1));
    const valides = (await db.select().from(events)).filter(
      (e) => e.status === "realise" && e.validatedAt && e.startsAt >= debut && e.startsAt.getUTCFullYear() === maintenant.getUTCFullYear(),
    );
    const archivees = new Set((await db.select().from(communities).where(isNotNull(communities.archivedAt))).map((x) => x.id));
    const retenus = valides.filter((e) => !archivees.has(e.communityId));
    expect(c.evenements).toBe(retenus.length);
    expect(c.participants).toBe(retenus.reduce((s, e) => s + (e.attendanceCount ?? 0), 0));
    expect(c.communautesActives).toBeGreaterThan(0);
  });
});
