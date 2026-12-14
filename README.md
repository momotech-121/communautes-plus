# COMMUNAUTÉS+

Portail de suivi des communautés technologiques de Lomé partenaires de l'Institut français du Togo : communautés, responsables, événements, conventions confidentielles, statistiques et rapports.

Projet réalisé pour le hackathon du Portail des Communautés. Les données de démonstration sont fictives et marquées comme telles.

## Où en est le projet

Étape 1 sur 12 terminée : le socle technique (Next.js, TypeScript, Tailwind, outils de contrôle, validation de la configuration). Il n'y a pas encore de base de données ni de connexion : elles arrivent aux étapes 2 à 4. Le détail du plan est dans `docs/decisions.md`.

## Prérequis

Node.js 20.9 ou plus récent (testé avec Node 22) et npm.

## Installation

```
npm install
cp .env.example .env
```

Renseigner ensuite `.env` (voir les commentaires dans `.env.example`). Le secret d'authentification se génère avec `openssl rand -base64 32`.

## Commandes

```
npm run dev         serveur de développement
npm run build       build de production
npm run lint        analyse du code
npm run typecheck   vérification TypeScript
npm test            tests unitaires
```

## Variables d'environnement

`DATABASE_URL` et `BETTER_AUTH_SECRET` sont obligatoires. `BETTER_AUTH_URL` indique l'adresse publique de l'application. Les variables `S3_*` ne servent que si `STORAGE_DRIVER=s3`. Les variables IA sont facultatives : sans clé, la fonction IA est affichée comme non configurée, elle n'est jamais simulée. L'application refuse de démarrer avec une configuration incohérente et indique quelle variable corriger.

## Sécurité, état actuel

En-têtes HTTP de base en place (anti-clickjacking, nosniff, HSTS). Aucun secret dans le code. Les contrôles d'accès, l'isolation des communautés et le journal d'audit seront livrés avec les étapes 3, 7 et 8, chacun avec ses tests.

## Limites connues

Le visiteur public (priorité P3 du cahier des charges) n'est pas prévu dans le MVP. La conformité à la loi togolaise n° 2019-014 et au RGPD est citée par le cahier des charges : les mesures techniques seront documentées, mais la validation juridique reste à faire par une personne compétente.
