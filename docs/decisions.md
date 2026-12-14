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

1 Socle (fait). 2 Schéma, migrations, seed fictif (fait). 3 Module d'autorisation et tests d'isolation (fait). 4 Connexion, utilisateurs, responsables. 5 Communautés. 6 Événements. 7 Conventions privées. 8 Journal d'audit. 9 Tableau de bord et statistiques SQL. 10 Rapports et export. 11 Fonctions IA. 12 Finitions, accessibilité, déploiement.

## Décisions des étapes 2 et 3

1. Identifiants en UUID partout. Better Auth sait les générer (`advanced.database.generateId`), à régler à l'étape 4.
2. Tables Better Auth nommées au pluriel (`users`, `sessions`, `accounts`, `verifications`) avec les champs métier `role`, `status` et `mustChangePassword` sur `users`. Le schéma est écrit à la main d'après les champs attendus par Better Auth : il sera confirmé par une vraie connexion à l'étape 4.
3. Statut des conventions : trois valeurs enregistrées (en préparation, active, résiliée). « Expire bientôt » et « expirée » sont déduits de la date d'expiration, pour ne pas dépendre d'une tâche planifiée qui pourrait ne pas tourner.
4. Archivage logique des communautés. Un responsable rattaché à une communauté archivée n'y a plus accès.
5. Un responsable ne modifie que la présentation et les contacts de sa communauté (description, logo, lieu, contacts, réseaux, effectif estimé). Le nom, l'identifiant public, le statut et les domaines restent à l'administrateur.
6. Un responsable corrige ses événements tant que l'administrateur ne les a pas validés.
7. Alertes de convention : seuils stockés dans `settings` (90, 30, 7 jours par défaut), modifiables par l'administrateur.
8. Le journal d'audit refuse UPDATE et DELETE au niveau de la base. La commande de remise à zéro de démonstration utilise TRUNCATE, qui n'est pas bloqué : c'est volontaire pour le développement, et elle est interdite en production.

## Ce qui est vérifié et ce qui ne l'est pas

Vérifié : migrations et seed avec le pilote `pg` de production contre un serveur PostgreSQL simulé par PGlite, migration rejouée sans erreur, refus du seed en production, 67 tests, dont l'isolation, sur une vraie base embarquée.

Non vérifié : aucun test sur Neon lui-même, ni sous Windows côté exécution des scripts, ni la connexion Better Auth (étape 4).
