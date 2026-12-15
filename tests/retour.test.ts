import { describe, expect, it } from "vitest";
import { destinationRetour, enregistrerVisite, estFormulaire, libelleDe, parentDe } from "@/lib/retour";

const ID = "7443947a-949e-4471-b61e-88b7e36ff1e9";

describe("page parente", () => {
  it("remonte d'un niveau dans l'espace de travail", () => {
    expect(parentDe(`/evenements/${ID}/modifier`)).toEqual({ href: `/evenements/${ID}`, libelle: "Fiche de l'événement" });
    expect(parentDe(`/evenements/${ID}`)).toEqual({ href: "/evenements", libelle: "Événements" });
    expect(parentDe("/utilisateurs/demandes?statut=toutes")).toEqual({ href: "/utilisateurs", libelle: "Utilisateurs" });
    expect(parentDe("/conventions")).toEqual({ href: "/tableau-de-bord", libelle: "Tableau de bord" });
    expect(parentDe("/mot-de-passe")).toEqual({ href: "/tableau-de-bord", libelle: "Tableau de bord" });
  });

  it("dans le portail public, une fiche d'événement revient à l'agenda", () => {
    expect(parentDe(`/public/evenements/${ID}`)).toEqual({ href: "/public/agenda", libelle: "Agenda public" });
    expect(parentDe("/public/communautes/lome-web-demo")).toEqual({ href: "/public/communautes", libelle: "Annuaire" });
    expect(parentDe("/public/archives")).toEqual({ href: "/public", libelle: "Accueil du portail" });
  });

  it("n'a pas de parent sur les deux pages d'accueil", () => {
    expect(parentDe("/tableau-de-bord")).toBeNull();
    expect(parentDe("/public")).toBeNull();
    expect(parentDe("/tableau-de-bord?periode=mois")).toBeNull();
  });
});

describe("historique", () => {
  it("empile les visites et dépile sur un retour du navigateur", () => {
    let pile = enregistrerVisite([], "/tableau-de-bord");
    pile = enregistrerVisite(pile, "/evenements");
    pile = enregistrerVisite(pile, `/evenements/${ID}`);
    pile = enregistrerVisite(pile, `/evenements/${ID}`); // rechargement : rien ne change
    expect(pile).toEqual(["/tableau-de-bord", "/evenements", `/evenements/${ID}`]);
    expect(enregistrerVisite(pile, "/evenements")).toEqual(["/tableau-de-bord", "/evenements"]);
  });

  it("revient à la page d'où l'on vient, avec ses filtres", () => {
    const pile = ["/tableau-de-bord", "/evenements?statut=planifie", `/evenements/${ID}`];
    const r = destinationRetour(pile, `/evenements/${ID}`);
    expect(r.destination).toEqual({ href: "/evenements?statut=planifie", libelle: "Événements" });
    expect(r.pile).toEqual(["/tableau-de-bord", "/evenements?statut=planifie"]);
  });

  it("saute un formulaire déjà envoyé et la même page avec d'autres filtres", () => {
    const pile = ["/tableau-de-bord", "/evenements/nouveau", `/evenements/${ID}`];
    expect(destinationRetour(pile, `/evenements/${ID}`).destination?.href).toBe("/tableau-de-bord");
    const filtres = ["/communautes", "/evenements?periode=mois", "/evenements?periode=annee"];
    expect(destinationRetour(filtres, "/evenements?periode=annee").destination?.href).toBe("/communautes");
  });

  it("sans historique, remonte à la page parente ; sur l'accueil, n'affiche rien", () => {
    expect(destinationRetour([`/conventions/${ID}`], `/conventions/${ID}`).destination).toEqual({ href: "/conventions", libelle: "Conventions" });
    expect(destinationRetour(["/tableau-de-bord"], "/tableau-de-bord").destination).toBeNull();
  });

  it("sur l'accueil, propose quand même de revenir à la page quittée", () => {
    const r = destinationRetour(["/public/agenda", "/tableau-de-bord"], "/tableau-de-bord");
    expect(r.destination).toEqual({ href: "/public/agenda", libelle: "Agenda public" });
  });

  it("reconnaît les formulaires et nomme les fiches", () => {
    expect(estFormulaire(`/communautes/${ID}/modifier`)).toBe(true);
    expect(estFormulaire("/conventions/nouvelle?x=1")).toBe(true);
    expect(estFormulaire("/evenements")).toBe(false);
    expect(libelleDe(`/utilisateurs/${ID}`)).toBe("Fiche du compte");
    expect(libelleDe("/inconnue/page")).toBe("Page précédente");
  });

  it("garde un historique borné", () => {
    let pile: string[] = [];
    for (let i = 0; i < 50; i++) pile = enregistrerVisite(pile, `/evenements?page=${i}`);
    expect(pile).toHaveLength(30);
    expect(pile.at(-1)).toBe("/evenements?page=49");
  });
});
