import { describe, expect, it } from "vitest";
import type { Acteur } from "@/lib/authz";
import {
  CHAMPS_COMMUNAUTE_RESPONSABLE,
  champsModifiablesCommunaute,
  estAdmin,
  exiger,
  peutAccederAuxConventions,
  peutArchiverCommunaute,
  peutAttribuerResponsable,
  peutConsulterAudit,
  peutCreerCommunaute,
  peutCreerEvenement,
  peutGererUtilisateurs,
  peutLireCommunaute,
  peutLireEvenement,
  peutModifierEvenement,
  peutValiderEvenement,
  porteeCommunautes,
} from "@/lib/authz";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

const admin: Acteur = { id: "u-admin", role: "admin", statut: "actif", communauteIds: [] };
const respA: Acteur = { id: "u-a", role: "responsable", statut: "actif", communauteIds: [A] };
const respB: Acteur = { id: "u-b", role: "responsable", statut: "actif", communauteIds: [B] };
const adminDesactive: Acteur = { ...admin, statut: "desactive" };
const respDesactive: Acteur = { ...respA, statut: "desactive" };
const sansRattachement: Acteur = { id: "u-c", role: "responsable", statut: "actif", communauteIds: [] };

describe("conventions : espace réservé à l'Institut", () => {
  it("est accessible à l'administrateur actif", () => {
    expect(peutAccederAuxConventions(admin)).toBe(true);
  });

  it.each([
    ["un responsable", respA],
    ["un responsable d'une autre communauté", respB],
    ["un responsable sans rattachement", sansRattachement],
    ["un responsable désactivé", respDesactive],
    ["un administrateur désactivé", adminDesactive],
  ])("est refusé à %s", (_nom, acteur) => {
    expect(peutAccederAuxConventions(acteur)).toBe(false);
  });
});

describe("isolation des communautés", () => {
  it("un responsable lit sa communauté et pas celle d'un autre", () => {
    expect(peutLireCommunaute(respA, A)).toBe(true);
    expect(peutLireCommunaute(respA, B)).toBe(false);
    expect(peutLireCommunaute(respB, A)).toBe(false);
  });

  it("un responsable ne lit pas les événements d'une autre communauté", () => {
    expect(peutLireEvenement(respA, { communityId: A })).toBe(true);
    expect(peutLireEvenement(respA, { communityId: B })).toBe(false);
  });

  it("un responsable ne crée d'événement que pour sa communauté", () => {
    expect(peutCreerEvenement(respA, A)).toBe(true);
    expect(peutCreerEvenement(respA, B)).toBe(false);
  });

  it("la portée d'un responsable est sa liste, celle de l'administrateur est totale", () => {
    expect(porteeCommunautes(admin)).toBe("toutes");
    expect(porteeCommunautes(respA)).toEqual([A]);
  });

  it("un compte désactivé n'a plus aucune portée, même avec un rattachement", () => {
    expect(porteeCommunautes(respDesactive)).toEqual([]);
    expect(peutLireCommunaute(respDesactive, A)).toBe(false);
    expect(porteeCommunautes(adminDesactive)).toEqual([]);
    expect(estAdmin(adminDesactive)).toBe(false);
  });
});

describe("actions réservées à l'administrateur", () => {
  it.each([
    ["créer une communauté", peutCreerCommunaute],
    ["archiver une communauté", peutArchiverCommunaute],
    ["attribuer un responsable", peutAttribuerResponsable],
    ["valider un événement", peutValiderEvenement],
    ["gérer les utilisateurs", peutGererUtilisateurs],
    ["consulter le journal d'audit", peutConsulterAudit],
  ])("%s", (_nom, regle) => {
    expect(regle(admin)).toBe(true);
    expect(regle(respA)).toBe(false);
    expect(regle(respDesactive)).toBe(false);
    expect(regle(adminDesactive)).toBe(false);
  });
});

describe("modification des événements", () => {
  it("le responsable corrige un événement non validé de sa communauté", () => {
    expect(peutModifierEvenement(respA, { communityId: A, validatedAt: null })).toBe(true);
  });

  it("le responsable ne touche plus un événement validé", () => {
    expect(peutModifierEvenement(respA, { communityId: A, validatedAt: new Date() })).toBe(false);
  });

  it("le responsable ne modifie jamais l'événement d'une autre communauté", () => {
    expect(peutModifierEvenement(respB, { communityId: A, validatedAt: null })).toBe(false);
  });

  it("l'administrateur modifie même un événement validé", () => {
    expect(peutModifierEvenement(admin, { communityId: A, validatedAt: new Date() })).toBe(true);
  });
});

describe("champs modifiables d'une communauté", () => {
  it("le responsable ne peut changer ni le nom, ni l'identifiant, ni le statut, ni les domaines", () => {
    const champs = champsModifiablesCommunaute(respA, A);
    for (const interdit of ["name", "slug", "status", "domains"]) {
      expect(champs).not.toContain(interdit);
    }
    expect(champs).toEqual(CHAMPS_COMMUNAUTE_RESPONSABLE);
  });

  it("un responsable n'a aucun champ modifiable sur la communauté d'un autre", () => {
    expect(champsModifiablesCommunaute(respA, B)).toEqual([]);
  });

  it("l'administrateur modifie tous les champs", () => {
    expect(champsModifiablesCommunaute(admin, A)).toContain("name");
  });
});

describe("exiger", () => {
  it("lève une erreur 403 quand la règle échoue", () => {
    expect(() => exiger(false)).toThrowError(expect.objectContaining({ statutHttp: 403, code: "interdit" }));
    expect(() => exiger(true)).not.toThrow();
  });
});
