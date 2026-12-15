// Narration validée (docs/narration.md), découpée par scène et par phrase.
// Une phrase = un sous-titre. Le texte « voix » est envoyé au moteur de synthèse ;
// il n'en diffère que pour la prononciation (« COMMUNAUTÉS+ » se dit « Communautés plus »).

export type Phrase = { texte: string; voix?: string };
export type SceneNarration = {
  id: string;
  titre: string;
  /** Durée prévue au storyboard, en secondes. */
  duree: number;
  /** Délai avant la première phrase, en secondes. */
  debutVoix: number;
  phrases: Phrase[];
};

const CP = "COMMUNAUTÉS+";
const dire = (t: string) => t.replaceAll(CP, "Communautés plus");

const brut: SceneNarration[] = [
  {
    id: "ouverture",
    titre: "Ouverture",
    duree: 25,
    debutVoix: 4.5,
    phrases: [
      { texte: "À Lomé, des communautés technologiques font vivre chaque semaine des ateliers, des meetups, des hackathons et des formations." },
      { texte: "L'Institut français du Togo les accompagne au quotidien." },
      { texte: `Pour mieux suivre ce réseau, voici ${CP}.` },
    ],
  },
  {
    id: "probleme",
    titre: "Le problème",
    duree: 27,
    debutVoix: 0.8,
    phrases: [
      { texte: "Aujourd'hui, ce suivi est éparpillé." },
      { texte: "Les contacts des responsables sont dans des carnets et des messageries." },
      { texte: "L'historique des événements est incomplet, les comptes rendus circulent en pièces jointes," },
      { texte: "et les conventions dorment sur papier, avec des échéances faciles à oublier." },
      { texte: "Au moment du bilan de l'année, il faut tout reconstituer à la main." },
    ],
  },
  {
    id: "solution",
    titre: "La solution",
    duree: 25,
    debutVoix: 0.8,
    phrases: [
      { texte: `${CP} rassemble tout cela dans un seul portail.` },
      { texte: "Le répertoire des communautés et de leurs responsables, les événements et leurs bilans, les conventions," },
      { texte: "les statistiques, les rapports, et une assistance par intelligence artificielle." },
      { texte: "Chaque information a sa place, et chacun ne voit que ce qui le concerne." },
    ],
  },
  {
    id: "tableau",
    titre: "Le tableau de bord",
    duree: 38,
    debutVoix: 0.8,
    phrases: [
      { texte: "Tout commence par le tableau de bord." },
      { texte: "En un coup d'œil, l'Institut voit combien de communautés sont actives, combien d'événements ont eu lieu," },
      { texte: "et combien de participations ils ont réunies, comparés à la période précédente." },
      { texte: "Les conventions qui arrivent à échéance remontent en priorité." },
      { texte: "Les graphiques montrent l'activité mois par mois, par domaine et par type d'événement." },
      { texte: "Et rien n'est saisi deux fois : chaque chiffre est calculé directement à partir des données enregistrées." },
    ],
  },
  {
    id: "gestion",
    titre: "Communautés et événements",
    duree: 40,
    debutVoix: 0.8,
    phrases: [
      { texte: "Ajouter une communauté ne prend qu'une minute : un nom, des domaines, un quartier, des contacts." },
      { texte: "L'Institut lui attribue ensuite un responsable." },
      { texte: "Sa fiche réunit tout : la présentation, les chiffres clés, les événements et l'historique." },
      { texte: "Le responsable déclare lui-même ses événements, puis complète le bilan :" },
      { texte: "participants, jeunes touchés, résultats et compte rendu." },
      { texte: "L'Institut valide ce bilan, qui rejoint alors les statistiques." },
    ],
  },
  {
    id: "conventions",
    titre: "Conventions et sécurité",
    duree: 35,
    debutVoix: 0.8,
    phrases: [
      { texte: "Les conventions forment l'espace le plus sensible." },
      { texte: "Chacune a sa référence, ses dates, son statut et son document signé, conservé dans un stockage privé." },
      {
        texte: "Le tableau de bord les signale 90, 30, puis 7 jours avant leur expiration.",
        voix: "Le tableau de bord les signale quatre-vingt-dix, trente, puis sept jours avant leur expiration.",
      },
      { texte: "Un responsable de communauté n'y a jamais accès." },
      { texte: "Même avec l'adresse exacte, il obtient une page introuvable, et sa tentative est inscrite au journal d'audit." },
      { texte: "Chaque contrôle se fait sur le serveur, pas seulement à l'écran." },
    ],
  },
  {
    id: "rapports",
    titre: "Statistiques, rapports et IA",
    duree: 35,
    debutVoix: 0.8,
    phrases: [
      { texte: "Les rapports se filtrent par période, par communauté, par domaine ou par type," },
      { texte: "et s'exportent en PDF ou en Excel, avec exactement les chiffres affichés.", voix: "et s'exportent en PDF ou en Excel, avec exactement les chiffres affichés." },
      { texte: "L'assistant d'intelligence artificielle aide à résumer un compte rendu ou à préparer un brouillon de rapport." },
      { texte: "Il ne reçoit que des données autorisées et réduites au nécessaire, jamais une convention." },
      { texte: "Et son texte reste une proposition, à relire." },
      { texte: "À terme, il pourra aussi décrire les tendances de l'activité." },
    ],
  },
  {
    id: "parcours",
    titre: "Les parcours",
    duree: 32,
    debutVoix: 0.8,
    phrases: [
      { texte: "Chacun dispose de son espace." },
      { texte: "L'administrateur de l'Institut pilote l'ensemble du réseau." },
      { texte: "Le responsable ne voit que sa ou ses communautés." },
      { texte: "Et le public découvre, sans compte, l'agenda, l'annuaire, la carte et les photos des événements," },
      { texte: "uniquement ce que les communautés ont choisi de publier." },
      { texte: "Il peut s'inscrire à un rendez-vous, puis signaler sa présence sur place grâce à un code QR." },
    ],
  },
  {
    id: "conclusion",
    titre: "Conclusion",
    duree: 15,
    debutVoix: 1,
    phrases: [
      { texte: "Centraliser les communautés. Valoriser les initiatives. Mesurer l'impact." },
      { texte: `${CP}, un outil au service de la collaboration et de l'innovation technologique.` },
    ],
  },
];

export const NARRATION: SceneNarration[] = brut.map((s) => ({
  ...s,
  phrases: s.phrases.map((p) => ({ ...p, voix: dire(p.voix ?? p.texte) })),
}));
