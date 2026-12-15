# COMMUNAUTÉS+ · Vidéo de présentation

Direction artistique, storyboard minuté et inventaire des fonctions montrées.
Format : MP4 1920 × 1080, 30 images par seconde, durée cible 4 min 40 (8 400 images), plafond 5 min.

## 1. Audit : ce que la vidéo a le droit de montrer

Relevé fait le 15 décembre 2026 dans le cahier des charges et dans le code du portail (commit afbba11).

| Fonction | État dans le portail | Traitement dans la vidéo |
|---|---|---|
| Tableau de bord, filtres de période, alertes | Réelle | Écran réel |
| Répertoire, fiche, création, archivage | Réelle | Écran réel, curseur animé |
| Attribution d'un responsable | Réelle | Écran réel |
| Événements, bilan, validation par l'Institut | Réelle | Écran réel |
| Conventions privées, échéancier, seuils 90/30/7 | Réelle | Écran réel |
| Refus d'accès d'un responsable (page introuvable tracée) | Réelle | Écran réel, comparaison côte à côte |
| Journal d'audit | Réelle | Écran réel |
| Rapports, export PDF et Excel | Réelle | Écran réel, aperçu des fichiers |
| IA : résumé de compte rendu | Réelle si une clé Gemini est configurée | Écran réel si clé locale, sinon « Illustration du fonctionnement » |
| IA : brouillon de rapport | Réelle si une clé Gemini est configurée | Idem |
| IA : analyse descriptive des tendances | Absente | Carte « Perspective », jamais montrée en fonctionnement |
| IA : questions en langage naturel | Absente (phase 2) | Non montrée |
| Portail public, agenda, annuaire, carte, archives | Réelle | Écran réel |
| Inscriptions du public, présence par code QR, calendriers | Réelles | Écran réel, rapide |
| Envoi d'e-mails ou de notifications | Absent | Jamais évoqué |

Comptes de démonstration : `admin@demo.communautes-plus.invalid` (Institut) et `responsable2@demo.communautes-plus.invalid` (une seule communauté, Cyber Sécurité Lomé Démo). Les captures se font en local, jamais sur la production.

Données : jeu de démonstration fictif du portail (communautés suffixées « Démo »). Toutes les scènes qui montrent des chiffres portent la mention « Données fictives de démonstration ».

## 2. Direction artistique

Une identité propre à COMMUNAUTÉS+, tirée du portail :

* Palette : encre `#14213D` pour les fonds sombres, bleu réseau `#3558A2`, émeraude `#13856B` pour ce qui est public ou réussi, terre `#B9501F` pour les temps forts, rouge `#A51C1C` réservé aux refus. Fonds clairs `#F4F6FB` pour les écrans de l'application.
* Typographie : DM Sans, comme le portail. Titres en minuscules, graisse 700, interlettrage serré.
* Motifs : le réseau. Chaque communauté est un nœud lumineux, les liens se tracent en temps réel. Hachures obliques et trames de points en rappel du portail.
* Écrans : captures réelles posées sur des cartes blanches arrondies qui flottent, avec une ombre douce et une légère parallaxe. Les zooms suivent le curseur et s'arrêtent sur l'information utile, puis reculent.
* Mouvement : ressorts amortis (aucun rebond), entrées par glissement court et fondu, transitions par « passage de nœud » (le réseau traverse l'écran et révèle la scène suivante). Chaque scène a sa transition propre pour éviter la répétition.
* Lisibilité : jamais plus de huit mots par carton, texte tenu au moins 2 secondes, sous-titres en bas sur fond translucide, taille 40 px.
* Institut : le logo de l'IFT accompagne la marque en ouverture et en clôture ; les photos de l'Institut servent de fonds aux transitions.

Principes retenus de la recherche : accroche forte dans les trois premières secondes, cadrage serré sur l'interface, curseur lissé et délibéré, zoom sur l'action clé, typographie cinétique pour les idées et non pour les détails.

## 3. Storyboard minuté

| Scène | Temps | Image | Son |
|---|---|---|---|
| 1. Ouverture | 00:00 à 00:25 | Fond encre, points qui s'allument un à un sur un plan stylisé de Lomé, les liens se tracent et dessinent un réseau. La caméra recule, le réseau se resserre en carré « C+ ». Apparition de COMMUNAUTÉS+, du sous-titre, puis du logo de l'Institut. | Nappe qui monte, impact discret à l'apparition du logo. Voix à partir de 00:05. |
| 2. Le problème | 00:25 à 00:55 | Sur fond clair, des éléments s'empilent en désordre : carnet de contacts, fils de messagerie, tableurs, comptes rendus en pièces jointes, convention papier avec tampon, calendrier raturé. Ils se dispersent, se chevauchent, un point d'interrogation clignote sur « bilan annuel ». Puis tout est aspiré vers un écran unique. | Rythme haché, petits sons de papier et de notification. Respiration avant la convergence. |
| 3. La solution | 00:55 à 01:20 | L'écran unique devient le portail. Sept modules en orbite (Communautés, Responsables, Événements, Conventions, Statistiques, Rapports, Assistance IA), reliés au centre par des liens lumineux qui s'allument l'un après l'autre. | La musique se pose, un son cristallin par module. |
| 4. Tableau de bord | 01:20 à 02:00 | Capture réelle du tableau de bord administrateur. Zoom 1 : cartes de chiffres, compteurs animés. Zoom 2 : alertes de conventions. Zoom 3 : graphiques mois par mois qui se construisent. Zoom 4 : répartition par domaine et dernières activités. Mention « Données fictives de démonstration ». | Tic léger à chaque compteur, montée à la fin de la scène. |
| 5. Communautés et événements | 02:00 à 02:40 | Parcours au curseur sur les écrans réels : nouvelle communauté, champs remplis, attribution d'un responsable, fiche de la communauté, déclaration d'un événement, bilan saisi, validation par l'Institut. Un bandeau d'étapes numérotées suit le parcours. | Clics d'interface, frappe discrète. |
| 6. Conventions et sécurité | 02:40 à 03:15 | Registre des conventions et échéancier, fiche d'une convention, seuils 90, 30, 7. Puis écran partagé : à gauche l'administrateur ouvre la convention, à droite le responsable tente la même adresse et obtient « page introuvable ». Une ligne apparaît dans le journal d'audit. Trois badges de rôles : Institut, Responsable, Public. | Son grave de verrou, notification pour l'alerte. |
| 7. Statistiques, rapports, IA | 03:15 à 03:50 | Page Rapports avec filtres, aperçu, fichiers PDF et Excel qui glissent hors de l'écran. Puis un compte rendu dont les phrases se regroupent en résumé structuré (objectifs, activités, résultats, points à suivre), avec l'avertissement « Proposition à relire ». Carte « Perspective : analyse des tendances ». | Musique plus aérée, scintillement à la génération. |
| 8. Parcours utilisateurs | 03:50 à 04:25 | Montage en trois colonnes qui défilent : administrateur (tableau de bord, journal), responsable (sa communauté seulement, menu réduit), public (accueil du portail, agenda, carte, inscription, code QR). Chaque colonne porte son badge de rôle. | Montage rythmé sur la musique, coupes sur le temps fort. |
| 9. Conclusion | 04:25 à 04:40 | Retour au réseau, qui se replie dans le logo. Trois mots s'affichent : Centraliser, Valoriser, Mesurer. Puis COMMUNAUTÉS+, la phrase finale et le logo de l'Institut. Fondu au noir. | Accord final, la musique s'éteint en fondu. |

## 4. Captures à réaliser (en local)

Administrateur : tableau de bord (période « 12 derniers mois »), répertoire, formulaire nouvelle communauté, fiche communauté, attribution d'un responsable, liste des événements, fiche d'un événement avec bilan, file « à valider », conventions (liste, échéancier, fiche), réglage des seuils, journal d'audit, rapports et aperçu, panneau IA.
Responsable : son tableau de bord, sa communauté, déclaration d'événement, tentative d'ouverture d'une convention (page introuvable).
Public : accueil, agenda, annuaire et carte, fiche d'événement avec inscription, page de présence.

Capturées en 1920 × 1080 avec le navigateur intégré, puis animées dans Remotion (zooms, curseur, surlignages). Aucun écran ne sera modifié pour embellir.

## 5. Minutage final, calé sur la voix

Durée totale : 4 min 36 (8 268 images). Chaque scène dure au moins le temps prévu au storyboard, et s'allonge si la voix l'exige (voix + 1,2 s de marge).

| Scène | Début | Fin | Voix | Écrans réels utilisés |
|---|---|---|---|---|
| 1. Ouverture | 00:00 | 00:25 | 18,2 s, à partir de 00:04,5 | aucun (réseau animé, logos) |
| 2. Le problème | 00:25 | 00:52 | 23,0 s | aucun (cartes animées) |
| 3. La solution | 00:52 | 01:17 | 23,0 s | aucun (modules en orbite) |
| 4. Tableau de bord | 01:17 | 01:55 | 34,3 s | tableau de bord administrateur, page complète |
| 5. Communautés et événements | 01:55 | 02:35 | 35,3 s | nouvelle communauté (remplie, jamais envoyée), fiche Lomé Web Démo, déclaration d'événement (responsable), fiche d'événement avec bilan validé |
| 6. Conventions et sécurité | 02:35 | 03:12 | 35,1 s | liste et fiche de convention, seuils d'alerte, page introuvable vue par le responsable, journal d'audit après le refus |
| 7. Rapports et IA | 03:12 | 03:48 | 34,3 s | rapports et exports, résumé IA réel, brouillon de rapport IA réel, carte « Perspective » |
| 8. Parcours | 03:48 | 04:20 | 28,6 s | trois espaces, accueil public complet, fiche publique avec inscription, affiche du code QR |
| 9. Conclusion | 04:20 | 04:36 | 13,0 s | aucun (réseau, logos, adresse du site) |

Écarts assumés par rapport au storyboard initial : la comparaison côte à côte de la scène 6 est remplacée par un enchaînement (refus vu par le responsable, puis trace au journal), plus lisible ; la présence par code QR est montrée par l'affiche réelle, la page du visiteur n'étant valable que le jour d'un événement ; les compteurs de la scène 4 restent ceux de la capture, sans chiffres inventés.
