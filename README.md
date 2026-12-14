# COMMUNAUTÉS+

Portail de suivi des communautés technologiques de Lomé partenaires de l'Institut français du Togo : communautés, responsables, événements, conventions confidentielles, statistiques et rapports.

Projet réalisé pour le hackathon du Portail des Communautés. Les données de démonstration sont fictives et marquées comme telles.

## Où en est le projet

Étapes 1 à 3 sur 12 terminées : socle technique, schéma de base de données avec migrations et données de démonstration, module d'autorisation avec tests d'isolation. L'écran de connexion, les communautés, les événements et les conventions arrivent aux étapes 4 à 7. Le détail du plan est dans `docs/decisions.md`.

## Prérequis

Node.js 20.9 ou plus récent (testé avec Node 22) et npm.

## Installation

```
npm install
cp .env.example .env
```

Renseigner ensuite `.env` (voir les commentaires dans `.env.example`). Le secret d'authentification se génère avec `openssl rand -base64 32`.

## Base de données

Créer une base PostgreSQL (Neon convient, avec l'URL « pooled »), renseigner `DATABASE_URL` dans `.env`, puis :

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
inactif@demo.communautes-plus.invalid        (compte désactivé)
```

Le mot de passe commun est celui de `SEED_PASSWORD`, ou `DemoIFT-2026!` par défaut. Ce mot de passe est public puisqu'il figure ici : il ne doit servir que sur une base de démonstration. Le seed refuse de s'exécuter quand `NODE_ENV=production`. Deux communautés démo n'ont volontairement pas de responsable, pour montrer l'attribution.

Pour modifier le schéma : changer les fichiers de `src/db/schema/`, lancer `npx drizzle-kit generate --name=ce_qui_change`, relire le SQL produit dans `drizzle/`, puis `npm run db:migrate`.

## Commandes

```
npm run dev         serveur de développement
npm run build       build de production
npm run lint        analyse du code
npm run typecheck   vérification TypeScript
npm test            tests (base PostgreSQL embarquée, aucune installation nécessaire)
```

## Variables d'environnement

`DATABASE_URL` et `BETTER_AUTH_SECRET` sont obligatoires. `BETTER_AUTH_URL` indique l'adresse publique de l'application. Les variables `S3_*` ne servent que si `STORAGE_DRIVER=s3`. Les variables IA sont facultatives : sans clé, la fonction IA est affichée comme non configurée, elle n'est jamais simulée. L'application refuse de démarrer avec une configuration incohérente et indique quelle variable corriger.

## Sécurité, état actuel

1. Toutes les règles d'accès sont des fonctions pures dans `src/lib/authz/politiques.ts`. Les requêtes sur des ressources rattachées à une communauté doivent ajouter `conditionPortee(acteur, colonne)`. Le rôle et le statut sont relus en base à chaque requête, un compte désactivé perd donc ses droits immédiatement.
2. Une ressource d'une autre communauté répond « introuvable » (404) et non « interdit » (403), pour ne pas confirmer qu'un identifiant existe.
3. Les conventions sont réservées à l'administrateur actif : `peutAccederAuxConventions`.
4. Le journal d'audit est en ajout seul, imposé par un déclencheur PostgreSQL : même l'application ne peut ni modifier ni supprimer une ligne. Les métadonnées sont nettoyées avant écriture (`src/lib/audit-metadonnees.ts`).
5. En-têtes HTTP de base (anti-clickjacking, nosniff, HSTS), aucun secret dans le code.

Les tests d'isolation tournent sur une vraie base PostgreSQL embarquée (PGlite) avec les vraies migrations et les données de démonstration. Un test de mutation a été fait à la main : casser volontairement la portée ou la règle des conventions fait échouer les tests.

## Limites connues

Le visiteur public (priorité P3 du cahier des charges) n'est pas prévu dans le MVP. La conformité à la loi togolaise n° 2019-014 et au RGPD est citée par le cahier des charges : les mesures techniques seront documentées, mais la validation juridique reste à faire par une personne compétente.
