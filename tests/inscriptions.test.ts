import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { auditLogs, communities, eventRegistrations, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, ErreurAcces, type Acteur } from "@/lib/authz";
import type { StatutEvenement } from "@/lib/constantes";
import { ErreurMetier } from "@/lib/erreurs-metier";
import {
  etatInscriptionsPublic,
  exporterInscriptions,
  inscrire,
  listerInscriptions,
  purgerInscriptions,
  reglerInscriptions,
  retirerInscription,
} from "@/server/inscriptions";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let admin: Acteur;
let resp1: Acteur; // Lomé Web
let resp2: Acteur; // Cyber Sécurité
let ouvert: string;

const MAINTENANT = new Date("2026-12-15T10:00:00Z");

const codeDe = async (p: Promise<unknown>) => {
  try {
    await p;
    return "aucune erreur";
  } catch (e) {
    if (e instanceof ErreurAcces) return e.code;
    if (e instanceof ErreurMetier) return "metier";
    if (e instanceof ZodError) return "validation";
    return `autre ${e instanceof Error ? e.message : ""}`;
  }
};

const personne = (n: number, extra: Record<string, unknown> = {}) => ({
  nom: `Participant Démo ${n}`,
  email: `participant${n}@exemple.invalid`,
  tranche: n % 2 ? "jeune" : "adulte",
  consentement: true,
  ...extra,
});

async function creer(
  titre: string,
  debut: string,
  extra: Partial<{
    status: StatutEvenement;
    publie: boolean;
    ouvert: boolean;
    capacite: number | null;
  }> = {},
) {
  const [c] = await db.select({ id: communities.id }).from(communities).where(eq(communities.slug, "lome-web-demo"));
  const [e] = await db
    .insert(events)
    .values({
      communityId: c!.id,
      title: titre,
      startsAt: new Date(debut),
      endsAt: new Date(new Date(debut).getTime() + 3 * 3600_000),
      status: extra.status ?? "planifie",
      publishedAt: extra.publie === false ? null : new Date(),
      registrationOpen: extra.ouvert ?? true,
      capacity: extra.capacite ?? null,
      createdBy: admin.id,
    })
    .returning({ id: events.id });
  return e!.id;
}

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  const ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  resp2 = (await chargerActeur(db, ids.utilisateurs.responsable2!))!;
  ouvert = await creer("Atelier ouvert", "2026-12-20T09:00:00Z", {
    capacite: 3,
  });
}, 60_000);

afterAll(async () => {
  await fermer();
});

describe("inscription du public", () => {
  it("enregistre, normalise l'adresse et répond pareil pour un doublon", async () => {
    expect(await inscrire(db, ouvert, personne(1, { email: "  Participant1@Exemple.INVALID " }), "10.0.0.1", MAINTENANT)).toEqual({ statut: "inscrite" });
    expect(await inscrire(db, ouvert, personne(1), "10.0.0.1", MAINTENANT)).toEqual({ statut: "inscrite" });
    const lignes = await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, ouvert));
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({
      email: "participant1@exemple.invalid",
      isYouth: true,
    });
  });

  it("respecte la capacité et l'annonce", async () => {
    await inscrire(db, ouvert, personne(2), "10.0.0.2", MAINTENANT);
    expect(await etatInscriptionsPublic(db, ouvert, MAINTENANT)).toEqual({
      ouvertes: true,
      complet: false,
      restantes: 1,
    });
    await inscrire(db, ouvert, personne(3), "10.0.0.3", MAINTENANT);
    expect(await codeDe(inscrire(db, ouvert, personne(4), "10.0.0.4", MAINTENANT))).toBe("metier");
    expect(await etatInscriptionsPublic(db, ouvert, MAINTENANT)).toEqual({
      ouvertes: true,
      complet: true,
      restantes: 0,
    });
  });

  it("refuse si fermé, non publié, annulé, brouillon ou déjà commencé", async () => {
    const cas = [
      await creer("Fermé", "2026-12-20T09:00:00Z", { ouvert: false }),
      await creer("Non publié", "2026-12-20T09:00:00Z", { publie: false }),
      await creer("Annulé", "2026-12-20T09:00:00Z", { status: "annule" }),
      await creer("Brouillon", "2026-12-20T09:00:00Z", { status: "brouillon" }),
      await creer("Commencé", "2026-12-15T09:00:00Z"),
    ];
    for (const id of cas) {
      expect(await codeDe(inscrire(db, id, personne(10), "10.0.0.5", MAINTENANT))).toBe("metier");
      expect((await etatInscriptionsPublic(db, id, MAINTENANT)).ouvertes).toBe(false);
    }
  });

  it("valide les champs et l'accord", async () => {
    const id = await creer("Validation", "2026-12-21T09:00:00Z");
    expect(await codeDe(inscrire(db, id, personne(11, { email: "pas-une-adresse" }), "10.0.0.6", MAINTENANT))).toBe("validation");
    expect(await codeDe(inscrire(db, id, personne(11, { consentement: false }), "10.0.0.6", MAINTENANT))).toBe("validation");
    expect(await codeDe(inscrire(db, id, personne(11, { tranche: "" }), "10.0.0.6", MAINTENANT))).toBe("validation");
    expect(await codeDe(inscrire(db, id, personne(11, { telephone: "90 12" }), "10.0.0.6", MAINTENANT))).toBe("validation");
  });

  it("enregistre le téléphone au format international, ou rien s'il est laissé vide", async () => {
    const id = await creer("Téléphone", "2026-12-22T09:00:00Z");
    await inscrire(db, id, personne(20, { indicatif: "+228", telephone: "90 12 34 56" }), "10.0.0.8", MAINTENANT);
    await inscrire(db, id, personne(21, { indicatif: "+33", telephone: "06 12 34 56 78" }), "10.0.0.8", MAINTENANT);
    await inscrire(db, id, personne(22, { telephone: "" }), "10.0.0.8", MAINTENANT);
    const lignes = await db.select({ email: eventRegistrations.email, tel: eventRegistrations.phone }).from(eventRegistrations).where(eq(eventRegistrations.eventId, id));
    const tel = Object.fromEntries(lignes.map((l) => [l.email, l.tel]));
    expect(tel["participant20@exemple.invalid"]).toBe("+22890123456");
    expect(tel["participant21@exemple.invalid"]).toBe("+33612345678");
    expect(tel["participant22@exemple.invalid"]).toBeNull();
    const { liste } = await listerInscriptions(db, resp1, id);
    expect(liste.find((l) => l.email === "participant20@exemple.invalid")?.telephone).toBe("+22890123456");
    const csv = await exporterInscriptions(db, resp1, id);
    expect(csv).toContain("Nom;Adresse e-mail;Téléphone;");
    expect(csv).toContain(";(+228) 90 12 34 56;");
  });
});

describe("côté organisateur", () => {
  it("seuls le responsable de la communauté et l'Institut voient la liste", async () => {
    const vue = await listerInscriptions(db, resp1, ouvert);
    expect(vue.liste.map((r) => r.email)).toEqual(["participant1@exemple.invalid", "participant2@exemple.invalid", "participant3@exemple.invalid"]);
    expect(vue.gerer).toBe(true);
    expect((await listerInscriptions(db, admin, ouvert)).liste).toHaveLength(3);
    expect(await codeDe(listerInscriptions(db, resp2, ouvert))).toBe("introuvable");
    expect(await codeDe(exporterInscriptions(db, resp2, ouvert))).toBe("introuvable");
  });

  it("ouvre, ferme et règle la capacité ; jamais sur un brouillon", async () => {
    expect(
      await codeDe(
        reglerInscriptions(db, resp2, ouvert, {
          ouvertes: false,
          capacite: "",
        }),
      ),
    ).toBe("introuvable");
    await reglerInscriptions(db, resp1, ouvert, {
      ouvertes: true,
      capacite: "10",
    });
    expect(await etatInscriptionsPublic(db, ouvert, MAINTENANT)).toMatchObject({
      restantes: 7,
    });
    await reglerInscriptions(db, resp1, ouvert, {
      ouvertes: true,
      capacite: "",
    });
    expect(await etatInscriptionsPublic(db, ouvert, MAINTENANT)).toMatchObject({
      complet: false,
      restantes: null,
    });
    const brouillon = await creer("Brouillon réglé", "2026-12-22T09:00:00Z", {
      status: "brouillon",
      ouvert: false,
    });
    expect(
      await codeDe(
        reglerInscriptions(db, resp1, brouillon, {
          ouvertes: true,
          capacite: "",
        }),
      ),
    ).toBe("metier");
    expect(
      await codeDe(
        reglerInscriptions(db, resp1, ouvert, {
          ouvertes: true,
          capacite: "0",
        }),
      ),
    ).toBe("validation");
  });

  it("exporte un CSV protégé contre les formules, et journalise sans les noms", async () => {
    await inscrire(db, ouvert, personne(5, { nom: '=HYPERLINK("x") Démo' }), "10.0.0.7", MAINTENANT);
    const csv = await exporterInscriptions(db, resp1, ouvert);
    expect(csv.startsWith("﻿Nom;Adresse e-mail")).toBe(true);
    expect(csv).toContain("'=HYPERLINK");
    const [trace] = await db.select().from(auditLogs).where(eq(auditLogs.action, "inscriptions.exportees"));
    expect(JSON.stringify(trace)).not.toContain("participant");
  });

  it("retirer une inscription : refusé hors portée", async () => {
    const [r] = await db.select().from(eventRegistrations).where(eq(eventRegistrations.email, "participant2@exemple.invalid"));
    expect(await codeDe(retirerInscription(db, resp2, r!.id))).toBe("introuvable");
    await retirerInscription(db, resp1, r!.id);
    expect(await db.select().from(eventRegistrations).where(eq(eventRegistrations.id, r!.id))).toHaveLength(0);
  });
});

describe("conservation", () => {
  it("efface les inscriptions un an après la fin de l'événement", async () => {
    const ancien = await creer("Ancien", "2025-11-01T09:00:00Z");
    await db.insert(eventRegistrations).values({
      eventId: ancien,
      fullName: "Ancien Démo",
      email: "ancien@exemple.invalid",
      isYouth: false,
    });
    await purgerInscriptions(db, MAINTENANT);
    expect(await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, ancien))).toHaveLength(0);
    expect((await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, ouvert))).length).toBeGreaterThan(0);
  });
});
