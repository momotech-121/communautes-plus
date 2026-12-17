# COMMUNAUTÉS+

Portail de suivi des communautés technologiques de Lomé partenaires de l'Institut français du Togo : communautés, responsables, événements, conventions confidentielles, statistiques et rapports.

Projet réalisé pour le hackathon du Portail des Communautés. Les données de démonstration sont fictives et marquées comme telles. Le portail n'est pas un site officiel : son identité visuelle s'inspire de l'univers du réseau des Instituts français (bleu #3558A2, fond clair, cartes arrondies, police DM Sans) et n'emprunte ni la police ni les couleurs de la marque de l'État. Le logo et les photos de l'Institut français du Togo (`src/assets/ift`) ont été fournis par l'équipe pour ce prototype ; leur usage public reste soumis à l'accord de l'Institut.

## Où en est le projet

Les 12 étapes prévues sont terminées : socle, schéma et seed, autorisations, connexion et gestion des comptes, répertoire des communautés, événements avec bilans et validation, espace confidentiel des conventions, consultation du journal d'audit, tableau de bord statistique, rapports exportables en PDF et en classeur Excel, assistance IA, puis finitions, accessibilité et préparation du déploiement. Les choix techniques et leurs vérifications sont dans `docs/decisions.md`, la mise en production pas à pas dans `docs/deploiement.md`.

## Prérequis

Node.js 22.9 ou plus récent (testé avec Node 24) et npm. Aucun serveur PostgreSQL n'est nécessaire en local : le projet embarque PGlite.

## Installation

```
npm install
cp .env.example .env
```

Renseigner ensuite `.env` (voir les commentaires dans `.env.example`). Le secret d'authentification se génère avec :

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Base de données

**En local, sans installation.** Dans un premier terminal :

```
npm run db:local      serveur PostgreSQL embarqué (PGlite) sur le port 5433, données dans .pglite/
```

Dans `.env` : `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable` et `DATABASE_POOL_MAX=1` (PGlite ne sert qu'une connexion à la fois).

**Avec Neon.** Créer une base, prendre l'URL « pooled », la mettre dans `DATABASE_URL` et laisser `DATABASE_POOL_MAX=5`.

Puis, dans les deux cas :

```
npm run db:migrate    applique les migrations du dossier drizzle/
npm run db:seed       ajoute les données de démonstration (toutes fictives)
npm run db:reset      vide les tables puis recrée les données de démonstration
```

Les comptes de test utilisent le domaine réservé `.invalid`, qui ne peut correspondre à aucune vraie boîte mail :

```
admin@demo.communautes-plus.invalid
responsable1@demo.communautes-plus.invalid   (deux communautés)
responsable2@demo.communautes-plus.invalid   (une communauté)
responsable3@demo.communautes-plus.invalid   (une communauté)
inactif@demo.communautes-plus.invalid        (compte désactivé, la connexion est refusée)
```

Le mot de passe commun est celui de `SEED_PASSWORD`, ou `DemoIFT-2026!` par défaut. Ce mot de passe est public puisqu'il figure ici : il ne doit servir que sur une base de démonstration. Le seed refuse de s'exécuter quand `NODE_ENV=production`. Deux communautés démo n'ont volontairement pas de responsable, pour montrer l'attribution. La page de connexion propose des raccourcis qui remplissent l'adresse des comptes de démonstration, seulement si ces comptes existent en base.

Pour modifier le schéma : changer les fichiers de `src/db/schema/`, lancer `npx drizzle-kit generate --name=ce_qui_change`, relire le SQL produit dans `drizzle/`, puis `npm run db:migrate`.

## Commandes

```
npm run dev         serveur de développement (http://localhost:3000)
npm run build       build de production
npm run start       serveur de production local
npm run lint        analyse du code
npm run typecheck   vérification TypeScript
npm test            tests (base PostgreSQL embarquée, aucune installation nécessaire)
npm run admin:creer -- "Prénom Nom" adresse   premier administrateur d'une base neuve, sans seed
npm run stockage:verifier                       aller et retour complet sur le bucket S3 configuré
```

Sur une machine de 8 Go qui fait aussi tourner le serveur de développement, lancer les tests avec `npx vitest run --maxWorkers=1` : chaque fichier démarre sa propre base PGlite.

## Parcours disponible

1. Se connecter sur `/connexion`. Cinq échecs sur une même adresse bloquent les essais pendant 15 minutes (30 par adresse IP).
2. Un compte créé par l'Institut arrive sur `/mot-de-passe` et doit remplacer son mot de passe temporaire avant d'accéder au reste.
3. Le tableau de bord se filtre par mois, trimestre, année, douze derniers mois ou période choisie, et par communauté. Il affiche les alertes prioritaires, les communautés actives, les événements et les participants cumulés (avec la comparaison à la période précédente), les conventions actives et à échéance pour l'Institut seulement, les événements et les participants par mois ou par semaine, la répartition par domaine et par type, les dernières activités et l'agenda des 30 jours. Tout est calculé en SQL dans la portée de la personne. Seuls les bilans validés comptent, sauf si l'on coche « inclure les bilans en attente ».
4. Un responsable sans compte clique sur « Demander un accès » depuis la page de connexion et remplit `/demande-acces` : nom, adresse, communauté représentée, rôle et message facultatifs, accord explicite. La réponse est la même que l'adresse ait déjà un compte ou non, et les envois répétés sont limités (5 par heure et par adresse IP, 3 par jour et par adresse e-mail). L'administrateur voit les demandes dans `/utilisateurs/demandes` et une alerte sur son tableau de bord ; accepter crée un compte responsable rattaché aux communautés choisies, avec mot de passe temporaire affiché une fois, refuser efface le message de la personne. Aucune demande ne donne de droit tant qu'elle n'est pas acceptée.
5. L'administrateur gère les comptes sur `/utilisateurs` : recherche, filtres, création avec mot de passe temporaire affiché une seule fois, désactivation (qui ferme les sessions ouvertes), réinitialisation du mot de passe, attribution et retrait de communautés.
6. Le répertoire `/communautes` propose recherche, filtres par domaine et statut, pagination et, pour l'administrateur, la consultation des archives. La fiche réunit chiffres clés, présentation, contacts, derniers événements, responsables et, pour l'Institut seulement, l'historique des actions. L'administrateur crée, modifie, archive, restaure et attribue les responsables ; un responsable ne modifie que la présentation, le lieu, l'effectif et les contacts de ses communautés.
7. `/evenements` présente un agenda par mois avec recherche et filtres (communauté, type, statut, période). Un responsable déclare un événement pour ses communautés, complète le bilan (participants, jeunes, résultats, compte rendu) et joint des fichiers. L'Institut traite la file « à valider » : un bilan validé n'est plus modifiable par le responsable, sauf si l'Institut le rouvre.
8. `/conventions` est l'espace confidentiel de l'Institut : compteurs par statut (en préparation, active, expire bientôt, expirée, résiliée), échéancier, seuils d'alerte réglables (90, 30 et 7 jours au départ), fiche avec notes internes, fichier signé (PDF ou Word) remplaçable et historique. Consultation, ajout, remplacement, téléchargement, changement de statut et archivage sont journalisés. Un responsable reçoit une page introuvable et sa tentative est tracée.
9. `/journal` (administrateur) affiche le journal d'audit par jour, avec filtres par famille, résultat, acteur, période et ressource, une synthèse des sept derniers jours, les comptes qui accumulent des refus sur 24 heures, et un export CSV des lignes filtrées (lui-même journalisé). Les fiches communauté et convention y renvoient pour leur historique complet.
10. `/rapports` produit un rapport d'activité filtré par période, communauté, domaine et type d'événement, avec un aperçu à l'écran et deux exports : un PDF au format d'un document administratif (période, date d'établissement, critères et définitions des indicateurs inclus) et un classeur Excel de huit feuilles mises en forme (tableaux bordés, en-têtes colorés, totaux, liste des événements filtrable). L'aperçu et le classeur comparent aussi la période à la même période un an plus tôt et donnent les totaux des cinq dernières années civiles, avec les mêmes filtres et les mêmes règles de comptage. Les exports reprennent exactement les chiffres de l'écran, dans les mêmes droits, ne contiennent ni convention ni donnée nominative, et sont journalisés.
11. Assistance IA, sur deux écrans. Sur la fiche d'un événement, « Résumer le compte rendu » propose un résumé structuré (objectifs, activités, résultats, points à suivre). Sur `/rapports`, « Rédiger un brouillon » propose un projet de rapport à partir des indicateurs agrégés de l'aperçu. Chaque panneau montre exactement les données qui partent, et le résultat est présenté comme une proposition à relire, avec les chiffres qui ne viennent pas des données signalés. Sans clé, les panneaux affichent « IA non configurée » et ne proposent aucun bouton de génération.
12. `Ctrl K` (ou « Plus » sur mobile) ouvre une palette pour aller directement à une page, une action ou une de ses communautés.
13. Présences par QR code. L'Institut affiche un seul code, imprimé depuis `/presences` (affiche A4 sur `/affiche-presence`). En le scannant, le participant arrive sur `/presence`, choisit l'un des événements du jour (heure de Lomé ; jamais un événement passé ou à venir) et indique son nom et sa tranche d'âge, avec son accord. La présence est rattachée à l'événement, donc à la communauté organisatrice. Sur la fiche de l'événement, le responsable et l'Institut voient la liste, retirent une présence erronée et reportent les décomptes dans le bilan d'un clic. Le code ne change pas, sauf si l'Institut le régénère.
14. Espace public sur `/public`, sans compte : chiffres de l'année (calculés en SQL sur les bilans validés), agenda à venir et passé, fiches des événements et annuaire des communautés. Rien n'y est visible par défaut : le responsable ou l'Institut clique « Publier » sur une fiche communauté ou un événement. Un visiteur arrivant sur `/` est dirigé vers cet espace.
15. Affiche et photos d'un événement. Sur la fiche d'un événement, le responsable ou l'Institut ajoute une affiche (facultative, une seule, remplaçable) et jusqu'à 30 photos, avec une légende facultative et la confirmation que les personnes reconnaissables ont donné leur accord. Les images sont réduites dans le navigateur puis réencodées par le serveur. Dans l'espace public, l'affiche illustre l'agenda et la page de l'événement, et les photos forment ses archives : galerie « Retour en images », section « En images » de l'accueil et des fiches communauté, page `/public/archives`.
16. Calendriers. Chaque événement public à venir propose « Ajouter à mon agenda » (fichier `.ics` pour Google Agenda, Outlook ou le calendrier du téléphone) et un lien direct vers Google Agenda. L'agenda public se suit aussi par abonnement : `/public/agenda.ics` contient les événements publiés à venir et ceux du dernier mois, et le calendrier de la personne se met à jour seul.
17. Inscriptions du public. Sur la fiche d'un événement, le responsable ou l'Institut ouvre les inscriptions et fixe, s'il le souhaite, un nombre de places. Sur la page publique de l'événement, le visiteur indique son nom, son adresse e-mail, sa tranche d'âge et, s'il le souhaite, son téléphone (indicatif du pays, enregistré au format international), avec son accord. Une adresse ne compte qu'une fois par événement, le formulaire se ferme au début de l'événement et affiche « Complet » quand les places sont prises. L'organisateur voit la liste, retire une inscription et l'exporte en CSV (téléphone compris) pour prévenir les inscrits. Sur la fiche, la liste des inscrits comme celle des présences s'affiche par pages de dix, avec une recherche par nom, adresse ou numéro dès qu'elle dépasse une page.
18. Carte des communautés. Sur sa fiche, une communauté est placée d'un clic sur une carte OpenStreetMap, à l'échelle du quartier (même droit que le champ « lieu »). L'annuaire public `/public/communautes` montre la carte des communautés publiées, avec un lien vers chaque fiche.
19. Navigation entre les deux espaces. Dans l'espace de travail, la barre latérale a un bloc « Portail public » (accueil, agenda, annuaire et carte, archives), l'en-tête un bouton « Portail public », et la palette `Ctrl K` les propose aussi. Sur le portail, l'en-tête reste visible en haut, marque la page courante et se replie en menu sur téléphone ; les fiches d'événement et de communauté ont un fil d'Ariane qui ramène à l'accueil.
20. Portail vivant. L'agenda public se filtre pendant la saisie (recherche, type, communauté), côté serveur, et les filtres restent dans l'adresse pour être partagés. L'annuaire se filtre sur place par nom, quartier ou domaine. L'accueil affiche le délai avant le prochain rendez-vous, des accès directs par type d'événement et des chiffres qui défilent à l'écran (sauf si l'on a demandé moins d'animations).
21. Image de l'Institut. Le logo de l'IFT accompagne la marque en haut du portail, de la barre latérale et de la page de connexion, et dans le pied de page. Les photos du bâtiment, de l'entrée, de la médiathèque, de la scène et d'une conférence illustrent l'accueil, les en-têtes de l'agenda, de l'annuaire et des archives, la connexion, la demande d'accès et le tableau de bord ; un événement sans affiche reçoit l'une d'elles, toujours la même pour un événement donné. Les images sont servies par le site lui-même, optimisées par `next/image`.
22. Événements plus vivants. Sur l'accueil, une frise des deux prochaines semaines filtre les rendez-vous par jour, un carrousel présente les événements passés et une mosaïque montre les lieux de l'Institut (médiathèque, espace jeux, espace jeunesse, scène, Campus France). L'agenda est découpé par mois avec un intertitre qui reste visible. Un événement sans affiche reçoit une photo qui correspond à son type. Un événement passé affiche son nombre de participants, seulement une fois le bilan validé par l'Institut. L'administrateur remplit la vitrine de démonstration d'un clic, depuis la page Communautés (action journalisée, communautés réelles non touchées).
23. Logo des communautés. Sur la fiche d'une communauté, son responsable ou l'Institut ajoute, remplace ou retire le logo (PNG, JPEG ou WebP ; un PNG à fond transparent rend le mieux). Le logo remplace les initiales partout où la communauté apparaît : liste et fiche de l'espace de travail, fiche d'événement, accueil, annuaire et fiche du portail public. Sans logo, ou si l'image ne se charge pas, les initiales reviennent.

## Variables d'environnement

`DATABASE_URL` et `BETTER_AUTH_SECRET` sont obligatoires. `BETTER_AUTH_URL` indique l'adresse publique de l'application. `DATABASE_POOL_MAX` règle la taille du pool (1 avec PGlite). Les variables `S3_*` ne servent que si `STORAGE_DRIVER=s3`. Les variables IA sont facultatives : sans clé, la fonction IA est affichée comme non configurée, elle n'est jamais simulée. Pour l'activer, créer une clé sur Google AI Studio, puis renseigner `AI_PROVIDER=gemini` et `GEMINI_API_KEY` (`AI_MODEL` vaut `gemini-3.1-flash-lite` par défaut). Attention : sur l'offre gratuite de Google AI Studio, Google peut utiliser les contenus reçus pour améliorer ses produits ; l'application n'envoie que des données minimisées, mais une clé d'un projet facturé est préférable en production. Une configuration incohérente fait échouer la première requête avec un message qui nomme la variable à corriger.

`CRON_SECRET` (facultative, 32 caractères au moins) protège `/api/reveil`, appelée chaque matin par la tâche planifiée de Vercel (`vercel.json`) : une requête SQL et un petit dépôt de fichier gardent Neon et Supabase actifs. Vercel transmet ce secret tout seul à la tâche ; sans lui, la route répond 503 « non configuré ».

## Sécurité, état actuel

1. Toutes les règles d'accès sont des fonctions pures dans `src/lib/authz/politiques.ts`. Les services de `src/server/` les appellent eux-mêmes : une action serveur appelée directement, sans passer par l'interface, est refusée de la même façon.
2. Le rôle, le statut et les rattachements sont relus en base à chaque requête (`src/server/session.ts`). Désactiver un compte supprime aussi ses sessions.
3. Une ressource hors de portée répond « introuvable » avec un vrai statut HTTP 404, et le refus est inscrit au journal d'audit.
4. La connexion renvoie le même message pour un compte inconnu, désactivé ou un mauvais mot de passe. Les inscriptions publiques sont fermées : seuls les administrateurs créent des comptes, directement ou en acceptant une demande d'accès. Le formulaire de demande ne révèle pas si une adresse a déjà un compte, ne conserve aucune adresse IP et comporte un champ piège contre les robots.
5. Les mots de passe temporaires sont tirés au hasard cryptographique, hachés, jamais journalisés ni stockés en clair.
6. Les pièces jointes sont stockées hors du dossier public et ne sont servies que par `/api/pieces/[id]`, après contrôle de la session et de la communauté. Le type réel est lu dans le contenu (signature), l'extension doit correspondre, 4 Mo au plus, et la réponse interdit toute exécution (`sandbox`, `nosniff`).
7. Le journal d'audit est en ajout seul, imposé par un déclencheur PostgreSQL. Les métadonnées sont nettoyées avant écriture (`src/lib/audit-metadonnees.ts`).
8. L'IA ne reçoit que des données relues par le serveur dans la portée de la personne : le texte d'un compte rendu, coordonnées masquées, ou des indicateurs agrégés. Jamais de convention, de nom de compte, d'adresse ni de liste d'événements. La clé reste côté serveur et part dans un en-tête, la réponse doit respecter un schéma validé, 20 générations par heure et par personne au plus, et chaque demande est tracée sans son contenu.
9. L'espace public ne lit que `src/server/publication.ts`, dont chaque requête choisit ses colonnes une à une : ni contact, ni effectif, ni chiffre par événement, ni compte rendu, ni présence, ni convention. Les présences du QR code exigent le jeton secret du code affiché (comparé en temps constant) et ne conservent aucune adresse IP (le compteur anti-abus ne garde qu'une empreinte). L'e-mail et le téléphone sont facultatifs, donnés avec l'accord de la personne, validés (téléphone au format international, avec choix de l'indicatif, Togo par défaut) et effacés un an après l'événement ; une seconde déclaration complète des coordonnées manquantes mais n'écrase jamais celles déjà données. La liste nominative suit les règles de portée de l'événement. L'export (`/api/evenements/[id]/presences` pour un événement, `/api/presences/export` pour toute la portée) existe en CSV brut et en classeur Excel mis en forme avec `?format=xlsx` (logos, indicateurs, tableau bordé et filtrable, prêt à imprimer, `src/server/presences-excel.ts`) ; il est journalisé avec le format et le nombre de lignes seulement. Les logos du classeur sont générés par `node scripts/logos-export.mjs`, et `scripts/apercu-excel-presences.ts` produit un classeur d'exemple aux données fictives.
10. Les images d'événements sont toujours réencodées en WebP par le serveur (sharp), ce qui retire les métadonnées EXIF, dont la position GPS, et neutralise un fichier piégé : seules les signatures PNG, JPEG et WebP sont acceptées, 50 mégapixels au plus. La route `/api/medias/[id]` ne les sert sans session que si l'événement est publié ; sinon, la portée de l'événement s'applique. Les logos de communauté suivent le même traitement : marges vides (transparentes ou blanches) rognées quand les quatre coins sont vides, proportions d'origine gardées, 640 x 320 px au plus, transparence conservée ; le cadre d'affichage prend la forme du logo. `npm run logos:recadrer`, lancé à chaque déploiement, remet au format les logos plus anciens sans toucher aux autres. Seul le responsable de la communauté ou l'Institut peut les changer, jamais sur une communauté archivée ; chaque dépôt et chaque retrait est journalisé et l'ancien fichier est effacé. `/api/communautes/[id]/logo` ne les sert sans session que si la fiche est publiée ; le portail les désigne par l'adresse publique de la communauté, jamais par son identifiant interne.
11. Les inscriptions du public passent par `src/server/inscriptions.ts` : événement publié, inscriptions ouvertes, pas encore commencé, places vérifiées sous verrou dans une transaction. Une adresse déjà inscrite reçoit la même réponse qu'une nouvelle, ce qui ne révèle rien. Champ piège, 20 inscriptions par heure et par réseau (seule une empreinte de l'adresse IP est conservée). La liste nominative suit les règles de portée de l'événement, son export est journalisé sans contenu, et elle est effacée un an après la fin de l'événement, à chaque inscription et à chaque consultation.
12. CSP stricte avec nonce par requête (`src/proxy.ts`), anti-clickjacking, nosniff, HSTS, cookies de session HttpOnly préfixés `cplus`, aucun secret dans le code. Seule exception aux ressources du site : les tuiles de carte de `tile.openstreetmap.org`.
13. Protection de la connexion (`src/server/connexion.ts`, `src/server/limitation.ts`) :
    * 5 tentatives par adresse e-mail et par quart d'heure, 20 par adresse et par 24 heures (contre les essais lents), 30 par réseau et par quart d'heure. Chaque blocage est journalisé.
    * Un compte inconnu ou désactivé déclenche quand même une vérification de mot de passe sur une empreinte factice : la durée de la réponse ne révèle pas quelles adresses existent.
    * Une session dure 12 heures sans activité et 24 heures au plus depuis la connexion, même utilisée en continu ; au-delà, elle est supprimée en base. Changer son mot de passe ferme les autres sessions ; cookies `Secure` en HTTPS, `SameSite=Lax`.
    * Le changement de mot de passe accepte 5 essais du mot de passe actuel par quart d'heure, ce qui limite l'usage d'une session laissée ouverte. Le nouveau mot de passe fait au moins 12 caractères avec lettres et chiffres, et il est refusé s'il repose sur une base trop courante (« azerty », « motdepasse », le nom du projet…), répète un même caractère ou contient l'adresse e-mail.

## Accessibilité

Toutes les pages ont été passées à axe-core (règles WCAG 2.2 A et AA et bonnes pratiques), en administrateur, en responsable, déconnecté et sur un écran de téléphone : aucune violation restante. Lien d'évitement vers le contenu, navigation au clavier avec focus visible, repères de page (`main`, `nav`, `aside`), graphiques doublés de leurs valeurs en texte, langue du document en français. Ce contrôle automatique ne remplace pas un essai avec un lecteur d'écran, qui reste à faire.

## Mise en production

Le portail est en ligne sur https://communautes-plus.vercel.app : Vercel pour l'application, Neon pour PostgreSQL et un bucket privé Supabase Storage, compatible S3, pour les fichiers (Cloudflare R2 ou AWS S3 conviennent aussi). Le guide `docs/deploiement.md` détaille chaque étape : création de la base, migrations, premier administrateur, vérification du bucket, variables à renseigner dans Vercel et contrôles après le premier déploiement. `vercel.json` applique les migrations à chaque build et place les fonctions à Francfort, près de la base. `/api/health` répond `ok` quand l'application et la base fonctionnent, 503 sinon, sans aucun détail. Sur GitHub, le workflow `.github/workflows/ci.yml` lance lint, typage et tests à chaque envoi.

Pour remettre la démonstration en vitrine sans rien effacer (publier les communautés « -demo », les placer sur la carte, publier leurs événements et ajouter un programme fictif à venir) : `npm run db:vitrine`. Contre la production, mettre `DATABASE_URL` dans un fichier `.env.vitrine` (ignoré par git) puis lancer `npx tsx --env-file=.env.vitrine --tsconfig tsconfig.json scripts/vitrine.ts`, ou plus simplement cliquer sur « Remplir la vitrine » en bas de la page Communautés, connecté en administrateur. Le script est relançable : rien n'est créé deux fois.

## Limites connues

Le QR code est fixe : une photo de l'affiche permet de se déclarer présent sans être sur place, d'où le bouton de régénération et le retrait d'une présence par le responsable. Les inscrits ne reçoivent aucun e-mail de confirmation : l'organisateur les contacte lui-même à partir de l'export. La carte charge son fond depuis les serveurs d'OpenStreetMap, qui voient donc l'adresse IP du visiteur ; leur service gratuit convient à un trafic modeste, un fournisseur de tuiles dédié serait à prévoir pour un usage intensif. Les positions des communautés existantes en production sont à placer depuis leur fiche (le jeu de démonstration en contient). Sur l'offre gratuite de Supabase, un projet se met en pause après une semaine sans activité ; la tâche de réveil quotidienne l'évite, à condition que `CRON_SECRET` soit renseignée dans Vercel. Les photos de l'Institut sont en basse définition (678 px de large) : des originaux plus grands rendraient mieux sur grand écran. Aucun e-mail n'est envoyé : l'administrateur transmet lui-même le mot de passe temporaire. La conformité à la loi togolaise n° 2019-014 et au RGPD est citée par le cahier des charges : les mesures techniques seront documentées, mais la validation juridique reste à faire par une personne compétente.
