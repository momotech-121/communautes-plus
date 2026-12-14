# Décisions techniques

Versions vérifiées dans le registre npm le 14 décembre 2026.

## Choix validés

1. ORM : Drizzle ORM 0.45.4 avec drizzle-kit 0.31.11. Migrations SQL lisibles, agrégations SQL directes pour les statistiques. Prisma écarté : le tag latest du CLI (8.0.0-rc.43) n'est pas aligné avec celui du client (7.10.1).
2. Authentification : Better Auth 1.7.30. Auth.js v5 est toujours en beta (5.0.0-beta.32), la version stable 4.x n'est pas pensée pour l'App Router. Better Auth déclare la compatibilité avec Next 16 et Drizzle.
3. Stockage des conventions : interface `StorageAdapter`, dossier local hors `public/` en développement, stockage S3 compatible privé en production.
4. Graphiques : composants SVG maison, sans bibliothèque, pour rester léger sur des connexions modestes.
5. Comptes : créés par l'administrateur avec mot de passe temporaire, pas d'envoi d'e-mails au MVP.
6. Fonctions IA : Google AI Studio (Gemini), modèle gemini-3.1-flash-lite par défaut, derrière un adaptateur pour pouvoir changer de fournisseur.

## Points d'attention

TypeScript est fixé à 6.0.3 et non à la 7.0.2 (tag latest), car eslint-config-next 16.5.1 et typescript-eslint 8.75.0 n'acceptent que les versions inférieures à 6.1.0.

Le palier gratuit de Gemini indique, dans la grille tarifaire de Google, que les contenus envoyés servent à améliorer ses produits. Pour cette raison, seules des statistiques agrégées et des comptes rendus d'événements autorisés pourront être transmis, jamais de conventions ni de données nominatives. Le passage au palier payant retire cette réserve. Le palier gratuit de Mistral, mentionné par des listes tierces, n'a pas été retenu : la documentation officielle de Mistral indique que les clés du mode gratuit renvoient une erreur 402 tant qu'un forfait avec API n'est pas activé.

## Plan

1 Socle (fait). 2 Schéma, migrations, seed fictif (fait). 3 Module d'autorisation et tests d'isolation (fait). 4 Connexion, utilisateurs, responsables (fait). 5 Communautés (fait). 6 Événements (fait). 7 Conventions privées (fait). 8 Journal d'audit (fait). 9 Tableau de bord et statistiques SQL (fait). 10 Rapports et export (fait). 11 Fonctions IA (fait). 12 Finitions, accessibilité, préparation du déploiement (fait).

## Décisions des étapes 2 et 3

1. Identifiants en UUID partout. Better Auth sait les générer (`advanced.database.generateId`), à régler à l'étape 4.
2. Tables Better Auth nommées au pluriel (`users`, `sessions`, `accounts`, `verifications`) avec les champs métier `role`, `status` et `mustChangePassword` sur `users`. Le schéma est écrit à la main d'après les champs attendus par Better Auth : il sera confirmé par une vraie connexion à l'étape 4.
3. Statut des conventions : trois valeurs enregistrées (en préparation, active, résiliée). « Expire bientôt » et « expirée » sont déduits de la date d'expiration, pour ne pas dépendre d'une tâche planifiée qui pourrait ne pas tourner.
4. Archivage logique des communautés. Un responsable rattaché à une communauté archivée n'y a plus accès.
5. Un responsable ne modifie que la présentation et les contacts de sa communauté (description, logo, lieu, contacts, réseaux, effectif estimé). Le nom, l'identifiant public, le statut et les domaines restent à l'administrateur.
6. Un responsable corrige ses événements tant que l'administrateur ne les a pas validés.
7. Alertes de convention : seuils stockés dans `settings` (90, 30, 7 jours par défaut), modifiables par l'administrateur.
8. Le journal d'audit refuse UPDATE et DELETE au niveau de la base. La commande de remise à zéro de démonstration utilise TRUNCATE, qui n'est pas bloqué : c'est volontaire pour le développement, et elle est interdite en production.

## Décisions de l'étape 4

1. Identité visuelle : codes des sites institutionnels français (bleu #000091, rouge #E1000F, angles droits, focus très visible, champs à trait bas, bandeau tricolore) et titres capitales serrés des affiches culturelles. Police Archivo auto-hébergée par `next/font`, avec l'axe de largeur pour les titres. Marque propre « C+ », aucun logo officiel reproduit.
2. Connexion par action serveur qui appelle `auth.api.signInEmail` ; le plugin `nextCookies` pose le cookie. Aucune route `/api/auth` n'est exposée, ce qui réduit la surface d'attaque. Les inscriptions Better Auth sont désactivées.
3. Limitation des tentatives maison, en base (table `rate_limits`, clés préfixées `connexion:`), en une requête atomique : 5 essais par adresse et 30 par IP sur 15 minutes. La limitation intégrée de Better Auth ne s'applique qu'à ses routes HTTP, que nous n'exposons pas.
4. Création de compte directe en base avec `hashPassword` de Better Auth, mot de passe temporaire de 16 caractères et changement obligatoire à la première connexion.
5. Les refus d'accès des pages renvoient un vrai 404. Pour cela, le squelette de chargement est limité au tableau de bord : un `loading.tsx` placé plus haut fait partir la réponse en 200 avant que `notFound()` ne s'applique.
6. Les styles inline sont autorisés par la CSP (hauteurs de la frise), les scripts restent limités au nonce. La page 404 est rendue à la demande pour recevoir son nonce.
7. Base locale : `@electric-sql/pglite-socket` (dépendance de développement) fournit un vrai serveur PostgreSQL sans installation. Une seule connexion à la fois, d'où `DATABASE_POOL_MAX=1`.

## Décisions de l'étape 5

1. Les communautés sont adressées par leur UUID dans l'interface d'administration. Le `slug` est réservé aux futures pages publiques ; il est déduit du nom s'il n'est pas saisi.
2. Modification par liste blanche : le service refuse (403, journalisé par la couche action) tout champ envoyé qui ne figure pas dans `champsModifiablesCommunaute` pour ce rôle. Le formulaire du responsable n'affiche que ses champs, mais la règle ne dépend pas de l'affichage.
3. Doublons : nom unique parmi les communautés actives sans tenir compte de la casse (contrôle applicatif plus index unique en base), identifiant public unique. Restaurer une communauté dont le nom a été repris est refusé avec un message clair.
4. Liens externes : `https://` uniquement (aucun `javascript:` ni `http:`), ouverts avec `rel="noopener noreferrer nofollow"`.
5. Logo : remplacé pour l'instant par un monogramme typographique coloré selon le domaine principal. Le téléversement d'un logo viendra avec le stockage de fichiers (étape 7), la CSP n'autorisant pas d'images externes.
6. Le journal d'une modification ne contient que la liste des champs modifiés, jamais leurs valeurs.
7. Le gros formulaire est envoyé manuellement (`onSubmit` puis transition) : avec `<form action>`, React vide le formulaire après l'envoi et l'utilisateur perdrait sa saisie en cas d'erreur.

Vérifié à l'étape 5 : 14 tests ciblés (isolation de la liste, de la recherche et des archives, fiche introuvable hors portée, champs interdits au responsable, doublons, liens dangereux, archivage qui retire l'accès, restauration bloquée par un nom repris). Navigateur : création avec validation et saisie conservée, attribution depuis la fiche, historique, vue responsable limitée à ses deux communautés, 404 sur les autres et sur la création, modification par le responsable.

## Décisions de l'étape 6

1. Cycle d'un événement : brouillon, planifié, réalisé ou annulé. Un événement « réalisé » exige un nombre de participants et une date passée ; les jeunes ne dépassent jamais les participants (contrôle Zod et contrainte en base).
2. Validation : le bilan d'un responsable attend la validation de l'Institut. Une fois validé, le responsable ne peut plus le modifier (règle `peutModifierEvenement`, déjà testée à l'étape 3) ; l'Institut peut le rouvrir. Un événement réalisé saisi par l'Institut est validé d'office. Repasser un événement validé dans un autre statut retire la validation.
3. Seuls les brouillons se suppriment. Un événement planifié ou réalisé fait partie de l'historique : on le passe en « annulé ».
4. La communauté organisatrice ne change pas après création, pour ne pas déplacer un historique d'une communauté à une autre.
5. Heures : Lomé est en UTC toute l'année, la saisie « date et heure » est donc stockée telle quelle en UTC, sans conversion côté navigateur.
6. Participants : uniquement des nombres agrégés, comme le demande le cahier. Le compte rendu rappelle de ne pas y mettre de données personnelles.
7. Pièces jointes : stockage privé derrière une interface `Stockage` (pilote local pour le développement, pilote S3 prévu à l'étape 7). Clés générées par le serveur (`evenements/<uuid>/<uuid>`) et vérifiées contre un motif strict, ce qui ferme la traversée de chemin. Type détecté par signature (PDF, PNG, JPEG, WebP, Office), extension cohérente obligatoire, 4 Mo au plus (limite des fonctions Vercel), 10 par événement. Lecture uniquement par `/api/pieces/[id]`, qui repasse par la portée de l'événement et répond 404 hors portée ; réponse en `attachment` sauf images, avec CSP `sandbox`, `nosniff` et `no-store`.
8. Les envois de fichiers passent par une action serveur ; la limite de corps est portée à 5 Mo dans `next.config.ts`.

Vérifié à l'étape 6 : 13 tests (isolation de la liste, du filtre et de la fiche, déclaration refusée hors portée, saisies incohérentes, cycle déclaration puis validation puis réouverture avec journal, validation d'office, perte de validation, suppression limitée aux brouillons, détection de faux PDF, nom de fichier nettoyé, dépôt et lecture hors portée refusés, suppression effective du fichier, taille maximale, clé forgée). Test de mutation : retirer le filtre de portée sur les pièces jointes fait échouer un test. Navigateur : déclaration par un responsable avec fin calculée et erreur sur les jeunes, faux PDF refusé, vrai PDF servi avec les bons en-têtes, 404 pour un autre responsable sur la fiche, la pièce et la modification, file « à valider » et validation par l'administrateur, affichage mobile.

Limite connue : sur Vercel, le pilote local ne conserve pas les fichiers. Le déploiement attend le pilote S3 de l'étape 7.

## Décisions de l'étape 7

1. Accès : chaque fonction de `src/server/conventions.ts` commence par `peutAccederAuxConventions` (administrateur actif). Aucune exception pour le responsable d'une communauté liée. Les pages répondent 404 et la tentative est journalisée (`acces.refuse`), y compris sur la route de téléchargement.
2. Statuts : trois statuts sont enregistrés (en préparation, active, résiliée). « Expire bientôt » et « expirée » sont calculés à la lecture à partir de la date d'expiration et des seuils, pour qu'ils ne soient jamais faux. Transitions : en préparation vers active ou résiliée, active vers résiliée. Activer exige une date de signature. Une convention résiliée ou expirée ne se rouvre pas : un renouvellement est une nouvelle convention avec une nouvelle référence, ce qui garde l'historique lisible. Règles pures dans `src/lib/conventions.ts`.
3. Seuils d'alerte : table `settings`, clé `convention_alert_days`, de un à cinq seuils entre 1 et 365 jours, modifiables depuis la page des conventions. La modification est journalisée. Le plus grand seuil fait entrer une convention en « expire bientôt ».
4. Fichier : un seul fichier par convention, PDF ou Word vérifié par signature, 4 Mo au plus. Un remplacement n'efface l'ancien fichier qu'après l'enregistrement du nouveau. La clé de stockage n'est jamais renvoyée aux écrans (elle est retirée de l'objet chargé). Le téléchargement passe uniquement par `/api/conventions/[id]/fichier` : toujours en pièce jointe, `no-store`, `sandbox`, `no-referrer`.
5. Journal : consultation de la fiche, création, modification (noms de champs seulement), changement de statut (de et vers), ajout, remplacement, téléchargement, archivage, restauration. Les notes internes et les clés de stockage ne sont jamais écrites dans le journal ; un test le vérifie sur le contenu brut.
6. Le responsable du suivi est forcément un administrateur actif : ce suivi est interne à l'Institut.
7. Pilote S3 sans SDK : signature AWS V4 écrite avec `node:crypto`, testée contre l'exemple officiel d'AWS (GET Object). Adressage en chemin (`endpoint/bucket/clé`), compatible R2 et MinIO. Le bucket reste privé et l'application relit elle-même les fichiers après contrôle des droits : aucune URL, même signée, n'est remise au navigateur. Les messages d'erreur ne contiennent que le code HTTP, jamais la clé.

Vérifié à l'étape 7 : 12 tests (règles de statut et de seuil, transitions, onze fonctions refusées à un responsable même pour sa propre communauté, répartition du seed par statut, doublon de référence sans tenir compte de la casse, activation sans signature, suivi confié à un responsable refusé, fichier PNG ou faux PDF refusé, remplacement qui ne garde qu'un fichier, journal complet sans note ni clé, archivage, seuils, signature S3 et adressage). Test de mutation : retirer le contrôle d'accès du téléchargement fait échouer un test. Navigateur : création, échéance calculée, activation refusée sans signature, dépôt, téléchargement et en-têtes, activation, historique ; en responsable, 404 sur la liste, la fiche, la modification, la création et le fichier, menu sans conventions, aucune référence dans ses pages ; les trois refus apparaissent dans l'historique vu par l'administrateur.

Non vérifié : le pilote S3 contre un vrai bucket, faute d'identifiants. Il faudra le tester au déploiement (dépôt, lecture, suppression d'un fichier).

## Décisions de l'étape 8

1. Le journal reste en ajout seul (déclencheur PostgreSQL de l'étape 2). La couche `src/server/journal.ts` ne fait que lire, filtrer et exporter, et chaque fonction exige `peutConsulterAudit` (administrateur actif).
2. Libellés et familles (sécurité, comptes, communautés, événements, conventions, réglages) sont définis une seule fois dans `src/lib/audit-libelles.ts`. Un test vérifie que chaque action déclarée dans `ACTIONS_AUDIT` y a un libellé : une action ajoutée sans libellé fait échouer la suite.
3. Signaux : un compte (ou l'absence de compte, pour les tentatives sur des adresses inconnues) qui cumule au moins trois refus d'accès ou de connexion sur 24 heures est signalé en tête de page, avec un lien vers ses refus et vers sa fiche.
4. Export CSV : séparateur « ; » et BOM pour Excel en français, heure de Lomé, 5000 lignes au plus, mêmes filtres que l'écran. Les cellules qui commencent par `=`, `+`, `-` ou `@` sont neutralisées contre l'injection de formules. L'export est journalisé (nombre de lignes et noms des filtres), un refus aussi. Pas d'adresse e-mail dans l'export : le nom et le rôle suffisent.
5. Pas de journalisation de la simple lecture du journal : elle n'apporte rien et noierait les entrées utiles. L'export, lui, sort des données et il est tracé.
6. Navigation mobile : quatre onglets au plus, la page courante prend la quatrième place si elle est ailleurs, « Plus » ouvre la palette qui liste toutes les pages. Avec le journal, l'administrateur avait sept entrées et les libellés se chevauchaient sur 375 px.

Vérifié à l'étape 8 : 7 tests (quatre fonctions refusées à un responsable, mise à jour et suppression refusées par la base, filtres par famille, résultat, acteur, absence d'acteur, ressource et date, signal de refus répétés, libellé pour chaque action, neutralisation CSV, export journalisé). Navigateur : synthèse et signaux sur des données réelles, filtre « refus » d'un acteur, historique d'une convention, export CSV filtré et ses en-têtes ; en responsable, 404 sur la page et l'export et pas d'entrée de menu ; affichage mobile et onglet « Plus ».

## Décisions de l'étape 9

1. Un seul service, `src/server/statistiques.ts`, calcule tout le tableau de bord en SQL. Chaque requête porte `conditionPortee` : un responsable obtient les chiffres de ses communautés et rien d'autre, même s'il passe l'identifiant d'une autre communauté dans l'URL (le filtre s'ajoute à la portée, il ne la remplace jamais). Les conventions ne sont pas interrogées du tout pour un responsable.
2. Règle de comptage : un événement entre dans les chiffres s'il est « réalisé » et que l'Institut a validé son bilan. C'est ce qu'annonce le message de validation depuis l'étape 6. Une case « inclure les bilans en attente » permet de voir le chiffre provisoire, et le nombre de bilans en attente est toujours affiché à part. Un événement est rattaché à la période par sa date de début.
3. Périodes (`src/lib/periode.ts`) : mois, trimestre et année civils en cours, douze derniers mois (par défaut) et période choisie, plafonnée à cinq ans. Une saisie invalide (date impossible, fin avant le début) retombe sur le défaut au lieu d'afficher une erreur. Jusqu'à trois mois, les graphiques passent à la semaine (du lundi, comme `date_trunc('week')`), sinon au mois. Les tranches vides sont affichées à zéro.
4. Comparaison avec la période précédente de même durée. Si elle ne contient aucune donnée, on l'écrit au lieu d'afficher une hausse qui ne voudrait rien dire.
5. Répartition par domaine : un événement compte pour chacun des domaines de sa communauté (`unnest`). La somme dépasse donc le nombre d'événements, et le sous-titre du graphique le dit.
6. Graphiques sans bibliothèque, rendus côté serveur : deux histogrammes séparés (événements, participants) plutôt qu'un graphique à deux axes, une seule couleur par série, valeur écrite sur le maximum et la dernière colonne seulement, infobulle au survol et au clavier, tableau de données dépliable sous chaque histogramme. Les barres de répartition sont des liens vers la liste filtrée correspondante.
7. Alertes prioritaires classées par gravité : conventions expirées encore actives et échéances sous le plus petit seuil (critique), bilans à valider, échéances sous le plus grand seuil et événements passés sans bilan (attention), communautés actives sans responsable actif (information). Les seuils viennent des réglages de l'étape 7 au lieu des 90 jours codés en dur de l'aperçu précédent, qui est supprimé.
8. Vitest limité à trois processus en parallèle : chaque fichier de test lance sa propre base PGlite et, à treize fichiers, une machine de 8 Go manquait de mémoire.

Vérifié à l'étape 9 : 9 tests (résolution des périodes et des semaines, chiffres de l'administrateur comparés à un recalcul indépendant en JavaScript sur les lignes brutes, effet exact de l'option « en attente », chiffres d'un responsable limités à ses communautés, identifiant d'une autre communauté sans effet, ni conventions ni alertes réservées pour un responsable, alertes de l'Institut). Test de mutation : retirer la condition de portée fait échouer 2 tests. Navigateur : administrateur (alertes, indicateurs, graphiques, infobulle au clavier), responsable (deux communautés, pas de convention, identifiant étranger ignoré, période personnalisée en semaines), affichage mobile sans débordement.

## Décisions de l'étape 10

1. Un rapport ne calcule rien de son côté : `src/server/rapports.ts` reprend `chargerIndicateurs`, extrait du service du tableau de bord, et la même condition d'événements comptés. L'écran, le PDF et le classeur Excel donnent donc les mêmes chiffres, dans la même portée. Un responsable n'exporte que ses communautés ; un identifiant étranger dans l'URL est écarté à la lecture des filtres, et même s'il passait, la portée SQL renverrait un rapport vide (testé dans les deux cas).
2. Filtres : période (comme le tableau de bord), communauté, domaine, type d'événement, bilans en attente inclus ou non. Lus par une seule fonction pure (`src/lib/rapports.ts`), utilisée par la page et par la route d'export ; les liens d'export reproduisent exactement les filtres de l'écran. Une valeur inconnue est ignorée sans erreur.
3. Chaque rapport imprime la période et ses dates, la date et l'heure de génération, l'auteur, tous les filtres et la définition des indicateurs, comme le demande le cahier des charges. Le total s'appelle « participations cumulées » et la définition précise que ce n'est pas un nombre de personnes distinctes. Les jeunes non renseignés sont signalés : le total est alors un minimum.
4. Les conventions ne figurent pas dans les rapports, même pour l'administrateur : un rapport d'activité doit pouvoir circuler sans rien dévoiler de l'espace confidentiel. Aucune donnée nominative non plus, les bilans n'en contiennent pas.
5. PDF généré côté serveur avec `pdf-lib` 1.17.1 (MIT, JavaScript pur, version figée). Polices standard, donc aucun fichier de police à lire sur le disque, ce qui convient à une fonction serverless. Ces polices couvrent Windows-1252 : un caractère hors de ce jeu (un émoji dans un titre, par exemple) est remplacé par « ? » au lieu de faire échouer l'export. Mise en page maison : retour à la ligne, troncature, tableaux dont l'en-tête se répète à chaque page, barres proportionnelles, pagination « page n / total ».
6. Les deux CSV du départ ont été remplacés par un vrai classeur Excel (.xlsx), écrit sans dépendance par `src/server/xlsx.ts` : archive zip non compressée, XML OOXML et feuille de styles. Sept feuilles (synthèse, évolution, domaines, types, communautés, événements, méthodologie), chacune avec un titre, la période et le périmètre, des tableaux bordés à en-tête bleu, des lignes zébrées, une ligne de total, des nombres, pourcentages et dates de vrais types, des en-têtes figés, un filtre automatique sur la liste et une mise en page A4. Tout le texte est écrit en chaîne littérale (`inlineStr`) et le fichier ne contient aucune formule : une saisie qui commence par « = » reste du texte, sans apostrophe ajoutée. Un générateur maison plutôt qu'une bibliothèque : il tient en moins de 300 lignes, et les bibliothèques courantes sont lourdes ou ont eu des failles récentes. Le journal d'audit garde son export CSV, fait pour être retraité.
7. Chaque export est journalisé (`rapport.exporte`) avec le format, les bornes de la période, les noms des filtres utilisés et le nombre d'événements. Aucun contenu du rapport n'entre dans le journal.
9. Après relecture, le PDF a été refait sur le modèle d'un document administratif : A4, marges de 2,5 cm, Times (équivalent standard de Times New Roman) en corps 12, texte noir sur fond blanc, en-tête « Institut français du Togo » avec lieu et date, titre centré, introduction rédigée, critères en liste, sept sections numérotées, paragraphes justifiés, tableaux à filets avec ligne de total, et méthodologie en fin de document. Plus de bandeau coloré, de logo, de cartouches, de barres, de pied de page ni de mention « document interne ». Les cellules passent à la ligne au lieu d'être tronquées, et les nombres gardent une espace insécable pour ne jamais se couper.
8. Liste d'événements plafonnée à 2000 lignes dans les fichiers, et à 25 dans l'aperçu à l'écran ; les totaux restent toujours complets et la troncature est annoncée.

Vérifié à l'étape 10 : 9 tests (filtres inconnus ignorés, aller et retour des filtres par l'URL, cohérence entre indicateurs, communautés et liste, filtres domaine et type, isolation d'un responsable jusque dans le fichier exporté, filtre forcé sur une autre communauté, PDF relu par pdf-lib avec un émoji dans un titre, classeur relu (répertoire zip, CRC de chaque entrée, noms des sept feuilles, filtre et volet figé), formule laissée en texte, journalisation sans contenu). Test de mutation : retirer la condition des événements comptés fait échouer 4 tests. Navigateur : aperçu en responsable, trois exports téléchargés (statuts, types, noms de fichier), identifiant étranger ignoré, format inconnu refusé (400), affichage mobile sans débordement. PDF relu page par page. Classeur ouvert dans Microsoft Excel sans demande de réparation (une copie volontairement abîmée, elle, est refusée), valeurs, couleur d'en-tête et bordures relues par automatisation, puis export en PDF par Excel relu feuille par feuille.

## Décisions de l'étape 11

1. Deux fonctions, celles que le cahier des charges place en priorité : le résumé d'un compte rendu et le brouillon de rapport à partir d'indicateurs agrégés. L'analyse descriptive est intégrée au brouillon (section « Points d'attention »). Les questions en langage naturel restent en phase 2.
2. Ordre imposé dans `src/server/ia/` : droits (`peutUtiliserIa`), lecture des données dans la portée SQL de la personne, minimisation, puis appel. Les actions serveur ne reçoivent qu'un identifiant ou des filtres, jamais de texte à transmettre : impossible de faire envoyer à l'IA autre chose que ce que le serveur relit lui-même.
3. Données transmises. Résumé : le type d'événement et le texte du compte rendu, après masquage des adresses, liens et numéros, limité à 12 000 caractères. Brouillon : période, périmètre, critères, indicateurs avec évolutions et parts déjà calculées, séries, répartitions et avertissements de méthode. Ni titre d'événement, ni nom de compte, ni convention. Les noms de personnes écrits librement dans un compte rendu ne peuvent pas être repérés de façon fiable : l'écran le dit et la consigne interdit de les reprendre.
4. Transparence : chaque panneau affiche les données exactes qui partent, produites par la même fonction que l'envoi réel. C'est aussi ce qui reste utile quand l'IA n'est pas configurée.
5. Sans clé, aucune simulation : le panneau affiche « IA non configurée » avec les variables à renseigner, sans bouton de génération. Une action appelée directement répond par un refus explicite et laisse une trace `non_configuree`.
6. Gemini par l'API REST `generateContent`, sans SDK, derrière une interface `FournisseurIa`. La clé part en en-tête `x-goog-api-key`, jamais dans l'URL. Réponse JSON contrainte par `responseJsonSchema` puis validée par Zod ; les parties de réflexion sont ignorées. Délai de 45 secondes. Les erreurs (quota, clé refusée, indisponibilité, blocage, réponse invalide) deviennent un message clair, et le corps d'erreur du fournisseur n'est ni affiché ni journalisé.
7. Contre l'invention de chiffres : la consigne interdit tout nouveau calcul, et le texte produit est comparé aux nombres des données transmises. Ceux qui n'y figurent pas sont signalés à l'écran comme à vérifier. Contre l'injection : les données sont placées entre balises et déclarées comme données ; le résultat n'est affiché qu'en texte, jamais interprété comme HTML, et ne déclenche aucune action.
8. Rien n'est conservé du contenu : `ai_generations` garde qui, quoi, quand et le statut ; le journal d'audit (`ia.generation`) ajoute le modèle, le volume transmis en caractères et le code d'erreur éventuel. Limite de 20 générations par heure et par personne, comptée en base comme pour la connexion.

Vérifié à l'étape 11 : 14 tests (masquage sans toucher aux effectifs ni aux dates, lecture des nombres à la française, refus sans configuration avec trace, contenu exact envoyé pour un résumé, refus d'un événement hors portée avant tout appel, réponse hors schéma, erreur de quota, limite horaire, brouillon d'un responsable limité à ses communautés et sans titre d'événement, brouillon de l'administrateur sans convention ni compte, chiffres inventés signalés, journal sans contenu, adaptateur Gemini : clé en en-tête, schéma transmis, statuts HTTP et blocages). Test de mutation : retirer la portée de la lecture du compte rendu fait échouer le test d'isolation. Navigateur, en responsable sans clé : panneaux « IA non configurée » sur la fiche événement et sur les rapports, aucun bouton de génération, aperçu des données conforme et limité au périmètre, pas de débordement.

Non vérifié : un appel réel à Gemini, faute de clé. L'adaptateur est testé contre une réponse simulée au format documenté ; il faudra faire un essai avec une vraie clé au déploiement.

## Décisions de l'étape 12

1. Accessibilité contrôlée avec axe-core (WCAG 2.2 A et AA, bonnes pratiques) page par page, en administrateur, en responsable, déconnecté et en largeur de téléphone. Le script était chargé à la main dans le navigateur, puis retiré avec sa dépendance : aucun outil d'audit ne reste dans le projet. Corrections : contraste des numéros du menu (4,09 puis 2,51 sur la page active, sous le seuil de 4,5), nom accessible du logo et des barres classées qui ne reprenait pas le texte visible (remplacé par du texte masqué dans le lien), jauge des jeunes déclarée comme image, zone de données IA défilante rendue atteignable au clavier, panneau de présentation de la connexion placé dans un repère `aside`. Résultat : aucune violation sur les pages contrôlées.
2. Premier administrateur sans seed : `npm run admin:creer`. La logique vit dans `src/db/amorcage.ts`, hors de `src/server` et sans aucune route qui y mène. Refus dès qu'un administrateur actif existe, mot de passe temporaire aléatoire affiché une fois, à changer à la première connexion, création journalisée sans acteur. Le test a révélé un piège de Zod 4 : `z.email()` contrôle le format avant `trim()`. L'adresse est donc nettoyée puis validée avec `pipe` ; les deux autres schémas d'adresse le faisaient déjà.
3. Scripts utilisables sans fichier `.env` (`--env-file-if-exists`), indispensable sur Vercel où les variables viennent du tableau de bord. Node 22.9 devient le minimum.
4. `vercel.json` : migrations appliquées à chaque build (`build:vercel`), fonctions à Francfort près d'une base Neon en Europe. Les prévisualisations doivent avoir leur propre branche de base (intégration Neon) pour ne jamais migrer la production.
5. `/api/health` interroge la base (`select 1`, 3 secondes au plus) et répond 503 en cas d'échec, sans relayer le message d'erreur, qui peut contenir un hôte ou un utilisateur.
6. Pilote S3 : un test démarre un faux serveur S3 sur un vrai port, qui recalcule la signature à partir des en-têtes réellement reçus et du corps reçu. Il couvre dépôt, relecture à l'identique, suppression, suppression d'un objet absent, endpoint avec préfixe et mauvais secret. `npm run stockage:verifier` fait le même aller et retour sur le vrai bucket et vérifie en plus qu'une lecture anonyme est refusée.
7. Pages d'erreur : `global-error.tsx` (quand la mise en page racine échoue, avec ses propres styles puisque la feuille globale n'y est pas chargée) et passage de `reset` à `retry`, qui recharge les données avant de réafficher, comme le recommande la documentation de Next 16. Icône d'onglet ajoutée, servie aussi aux visiteurs non connectés.
8. Guide `docs/deploiement.md` : Neon, bucket, Vercel, variables, contrôles après le premier déploiement et exploitation courante.

Vérifié à l'étape 12 : 8 nouveaux tests (premier administrateur, sonde de santé, pilote S3 contre un serveur HTTP réel), soit 172 au total sur 17 fichiers, plus lint, typecheck et build. Test de mutation : signer l'hôte sans son port fait échouer 2 des 3 tests S3. Les scripts `admin:creer` et `stockage:verifier` répondent correctement sans arguments ou sans pilote S3, et la lecture de `.env` facultative fonctionne. Navigateur : sonde à 200, icône servie sans session, repère de la page de connexion.

Mise en ligne réalisée ensuite sur https://communautes-plus.vercel.app : Vercel (région fra1), Neon à Francfort (migrations et seed de démonstration avec un mot de passe propre au déploiement), Supabase Storage pour les fichiers (`stockage:verifier` entièrement OK, lecture anonyme refusée). Contrôlé en ligne : sonde de santé à `ok`, page de connexion, en-têtes de sécurité (CSP avec nonce, HSTS, `X-Frame-Options`, `nosniff`), fichier refusé sans session (401), connexion administrateur, premier appel réel à Gemini (résumé fidèle au compte rendu, données envoyées conformes à l'aperçu). Cloudflare R2 a été écarté parce qu'il exige un moyen de paiement.

Non vérifié : aucun essai avec un lecteur d'écran.

## Ce qui est vérifié et ce qui ne l'est pas

Étape 4 vérifiée : 85 tests, dont la vraie connexion Better Auth sur PGlite (le schéma écrit à la main est donc confirmé), le blocage après 5 échecs, le refus des comptes désactivés, le changement de mot de passe, et les refus de la gestion des comptes pour un responsable. Test de mutation à la main : retirer le contrôle du statut à la connexion ou le contrôle admin sur la liste des comptes fait échouer 3 tests. Parcours testé dans le navigateur : connexion admin, création d'un responsable, première connexion forcée vers le changement de mot de passe, impossibilité de contourner par l'URL, 404 réels sur l'espace d'administration pour un responsable, désactivation, rendu mobile et palette.



Vérifié : migrations et seed avec le pilote `pg` de production contre un serveur PostgreSQL simulé par PGlite, migration rejouée sans erreur, refus du seed en production, 67 tests, dont l'isolation, sur une vraie base embarquée.

Non vérifié : aucun test sur Neon lui-même ni sur Vercel. Les scripts tournent sous Windows (vérifié à l'étape 4).
