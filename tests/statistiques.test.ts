import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { communities, events } from "@/db/schema";
import { seedDemo } from "@/db/seed-demo";
import type { Db } from "@/db/types";
import { chargerActeur, type Acteur } from "@/lib/authz";
import { resoudrePeriode, tranches } from "@/lib/periode";
import {
  chargerTableauDeBord,
  comparaisonAnnuelle,
  evolution,
} from "@/server/statistiques";
import { creerBaseDeTest } from "./helpers/test-db";

let db: Db;
let fermer: () => Promise<void>;
let ids: Awaited<ReturnType<typeof seedDemo>>;
let admin: Acteur;
let resp1: Acteur;
let tous: (typeof events.$inferSelect)[];
let domaines: Map<string, string[]>;

const MAINTENANT = new Date();

beforeAll(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  ids = await seedDemo(db, { motDePasse: "mot-de-passe-de-test" });
  admin = (await chargerActeur(db, ids.utilisateurs.admin!))!;
  resp1 = (await chargerActeur(db, ids.utilisateurs.responsable1!))!;
  tous = await db.select().from(events);
  domaines = new Map((await db.select({ id: communities.id, d: communities.domains }).from(communities)).map((c) => [c.id, c.d]));
}, 60_000);

afterAll(async () => {
  await fermer();
});

/** Recalcul indépendant, en JavaScript, à partir des lignes brutes. */
function attendu(filtre: (e: (typeof tous)[number]) => boolean, du: Date, au: Date, attente = false) {
  const retenus = tous.filter((e) => filtre(e) && e.startsAt >= du && e.startsAt < au && e.status === "realise" && (attente || e.validatedAt !== null));
  return {
    evenements: retenus.length,
    participants: retenus.reduce((s, e) => s + (e.attendanceCount ?? 0), 0),
    jeunes: retenus.reduce((s, e) => s + (e.youthCount ?? 0), 0),
    retenus,
  };
}

describe("périodes", () => {
  const ref = new Date("2026-12-14T10:00:00Z");

  it("résout les périodes prédéfinies", () => {
    const mois = resoudrePeriode({ periode: "mois" }, ref);
    expect([mois.duSaisi, mois.auSaisi, mois.granularite]).toEqual(["2026-12-01", "2026-12-31", "semaine"]);
    const t = resoudrePeriode({ periode: "trimestre" }, ref);
    expect([t.duSaisi, t.auSaisi, t.libelle]).toEqual(["2026-10-01", "2026-12-31", "4e trimestre 2026"]);
    const an = resoudrePeriode({ periode: "annee" }, ref);
    expect([an.duSaisi, an.auSaisi, an.granularite]).toEqual(["2026-01-01", "2026-12-31", "mois"]);
    const defaut = resoudrePeriode({}, ref);
    expect([defaut.preset, defaut.duSaisi, defaut.auSaisi]).toEqual(["12mois", "2026-01-01", "2026-12-31"]);
    expect(an.precedente.du.toISOString().slice(0, 10)).toBe("2025-01-01");
  });

  it("valide une période personnalisée et retombe sur le défaut sinon", () => {
    const p = resoudrePeriode({ periode: "perso", du: "2026-03-01", au: "2026-03-15" }, ref);
    expect([p.preset, p.duSaisi, p.auSaisi, p.granularite]).toEqual(["perso", "2026-03-01", "2026-03-15", "semaine"]);
    expect(resoudrePeriode({ periode: "perso", du: "2026-03-15", au: "2026-03-01" }, ref).preset).toBe("12mois");
    expect(resoudrePeriode({ periode: "perso", du: "2026-02-31", au: "2026-03-01" }, ref).preset).toBe("12mois");
    expect(resoudrePeriode({ periode: "inconnue" }, ref).preset).toBe("12mois");
  });

  it("découpe en tranches complètes, semaines commençant le lundi", () => {
    expect(tranches(resoudrePeriode({ periode: "annee" }, ref))).toHaveLength(12);
    const semaines = tranches(resoudrePeriode({ periode: "mois" }, ref));
    expect(semaines[0]!.toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(semaines.every((d) => d.getUTCDay() === 1)).toBe(true);
  });
});

describe("exactitude des chiffres", () => {
  it("l'administrateur voit les totaux de toute la base, validés seulement par défaut", async () => {
    const periode = resoudrePeriode({}, MAINTENANT);
    const t = await chargerTableauDeBord(db, admin, { periode }, MAINTENANT);
    const a = attendu(() => true, periode.du, periode.au);
    expect([t.actuel.evenements, t.actuel.participants, t.actuel.jeunes]).toEqual([a.evenements, a.participants, a.jeunes]);
    expect(t.serie.reduce((s, x) => s + x.evenements, 0)).toBe(a.evenements);
    expect(t.serie.reduce((s, x) => s + x.participants, 0)).toBe(a.participants);
    expect(t.parType.reduce((s, x) => s + x.evenements, 0)).toBe(a.evenements);
    // Chaque événement compte pour chacun des domaines de sa communauté.
    const attenduDomaines = a.retenus.reduce((s, e) => s + domaines.get(e.communityId)!.length, 0);
    expect(t.parDomaine.reduce((s, x) => s + x.evenements, 0)).toBe(attenduDomaines);
    expect(t.actuel.enAttente).toBeGreaterThan(0);
    expect(t.conventions).not.toBeNull();
  });

  it("inclure les bilans en attente ajoute exactement ceux-là", async () => {
    const periode = resoudrePeriode({}, MAINTENANT);
    const sans = await chargerTableauDeBord(db, admin, { periode }, MAINTENANT);
    const avec = await chargerTableauDeBord(db, admin, { periode, inclureAttente: true }, MAINTENANT);
    expect(avec.actuel.evenements).toBe(sans.actuel.evenements + sans.actuel.enAttente);
    expect(avec.actuel.participants).toBe(attendu(() => true, periode.du, periode.au, true).participants);
  });
});

describe("isolation des statistiques", () => {
  it("un responsable n'obtient que les chiffres de ses communautés", async () => {
    const periode = resoudrePeriode({}, MAINTENANT);
    const t = await chargerTableauDeBord(db, resp1, { periode }, MAINTENANT);
    const siennes = new Set(resp1.communauteIds);
    const a = attendu((e) => siennes.has(e.communityId), periode.du, periode.au);
    expect([t.actuel.evenements, t.actuel.participants]).toEqual([a.evenements, a.participants]);
    expect(t.communautes.total).toBe(resp1.communauteIds.length);
    expect(t.flux.every((f) => ["Lomé Web Démo", "Données et IA Togo Démo"].includes(f.communaute))).toBe(true);
    expect(t.aVenir.every((f) => ["Lomé Web Démo", "Données et IA Togo Démo"].includes(f.communaute))).toBe(true);
  });

  it("filtrer sur une communauté d'un autre ne révèle rien", async () => {
    const periode = resoudrePeriode({}, MAINTENANT);
    const t = await chargerTableauDeBord(db, resp1, { periode, communaute: ids.communautes["cybersecurite-lome-demo"] }, MAINTENANT);
    expect([t.actuel.evenements, t.actuel.participants, t.communautes.total, t.flux.length, t.parDomaine.length]).toEqual([0, 0, 0, 0, 0]);
  });

  it("ne donne au responsable ni conventions ni alertes réservées à l'Institut", async () => {
    const t = await chargerTableauDeBord(db, resp1, { periode: resoudrePeriode({}, MAINTENANT) }, MAINTENANT);
    expect(t.conventions).toBeNull();
    expect(t.alertes.map((x) => x.href).some((h) => h.startsWith("/conventions") || h.includes("avalider") || h === "/communautes")).toBe(false);
  });

  it("signale à l'Institut les conventions et les communautés sans responsable", async () => {
    const t = await chargerTableauDeBord(db, admin, { periode: resoudrePeriode({}, MAINTENANT) }, MAINTENANT);
    const hrefs = t.alertes.map((x) => x.href);
    expect(hrefs).toContain("/conventions?statut=expiree");
    expect(hrefs).toContain("/conventions?statut=expire_bientot");
    expect(hrefs).toContain("/communautes");
    expect(t.alertes[0]!.niveau).toBe("critique");
  });
});

describe("comparaison d'une année sur l'autre", () => {
  const sansRetenus = (x: ReturnType<typeof attendu>) => ({
    evenements: x.evenements,
    participants: x.participants,
    jeunes: x.jeunes,
  });

  it("compare à la même période un an plus tôt, en respectant la portée", async () => {
    const periode = resoudrePeriode({ periode: "annee" }, MAINTENANT);
    for (const [acteur, filtre] of [
      [admin, () => true],
      [
        resp1,
        (e: (typeof tous)[number]) =>
          resp1.communauteIds.includes(e.communityId),
      ],
    ] as const) {
      const r = await comparaisonAnnuelle(db, acteur, { periode }, MAINTENANT);
      expect(r.actuel).toEqual(
        sansRetenus(attendu(filtre, periode.du, periode.au)),
      );
      // Bornes recalculées ici, sans passer par le service.
      const recul = (d: Date) =>
        new Date(
          Date.UTC(
            d.getUTCFullYear() - 1,
            d.getUTCMonth(),
            d.getUTCDate(),
            d.getUTCHours(),
          ),
        );
      expect(r.bornesAnPasse).toEqual({
        du: recul(periode.du),
        au: recul(periode.au),
      });
      expect(r.anPasse).toEqual(
        sansRetenus(attendu(filtre, recul(periode.du), recul(periode.au))),
      );
      expect(r.annees.map((a) => a.annee)).toEqual(
        [0, 1, 2, 3, 4].map((i) => MAINTENANT.getUTCFullYear() - 4 + i),
      );
      for (const a of r.annees) {
        const du = new Date(Date.UTC(a.annee, 0, 1));
        const au = new Date(Date.UTC(a.annee + 1, 0, 1));
        expect({
          evenements: a.evenements,
          participants: a.participants,
          jeunes: a.jeunes,
        }).toEqual(sansRetenus(attendu(filtre, du, au)));
      }
    }
  });

  it("calcule l'évolution sans diviser par zéro", () => {
    expect(evolution(0, 5)).toBeNull();
    expect(evolution(4, 5)).toBe(25);
    expect(evolution(10, 7)).toBe(-30);
  });
});
