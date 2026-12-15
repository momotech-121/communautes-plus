# Mise en production : Vercel, Neon et stockage S3

Ce guide suit l'ordre dans lequel les choses doivent exister : la base, le bucket, puis l'application. Compter une heure la première fois. Aucun identifiant n'est fourni avec le projet : chaque service se crée avec le compte de l'Institut ou de l'équipe qui l'exploitera.

## 1. Base PostgreSQL sur Neon

1. Créer un projet Neon dans la région `AWS Europe Central 1 (Frankfurt)`. Les fonctions Vercel sont réglées sur Francfort (`fra1` dans `vercel.json`) : application et base restent proches, chaque requête SQL coûte quelques millisecondes au lieu d'un aller et retour transatlantique.
2. Copier l'URL de connexion **pooled** (l'hôte contient `-pooler`). Elle se termine par `?sslmode=require` : remplacer `require` par `verify-full`, qui est le comportement actuel du pilote `pg` et le restera dans sa prochaine version majeure (sans ce changement, chaque commande affiche un avertissement).
3. Depuis un poste de l'équipe, appliquer les migrations sur cette base :

   ```
   DATABASE_URL="postgresql://…-pooler…/neondb?sslmode=require" npm run db:migrate
   ```

   Sous PowerShell : `$env:DATABASE_URL="…"; npm run db:migrate`.

4. Choisir le contenu de départ :
   * **démonstration** (jury, essais) : `npm run db:seed` avec la même variable, et un `SEED_PASSWORD` propre à ce déploiement. Le mot de passe par défaut est public puisqu'il figure dans le README ; ne jamais le laisser sur une base accessible depuis Internet ;
   * **exploitation réelle** : aucun seed. Créer le premier administrateur :

     ```
     npm run admin:creer -- "Prénom Nom" adresse@institutfrancais-togo.org
     ```

     Le mot de passe temporaire s'affiche une seule fois et doit être changé à la première connexion. La commande refuse de s'exécuter si un administrateur actif existe déjà ; les autres comptes se créent ensuite depuis `/utilisateurs`.

Pour les déploiements de prévisualisation, l'intégration Neon de Vercel crée une branche de base par branche Git : les migrations d'une prévisualisation ne touchent alors jamais la base de production. Sans cette intégration, ne pas renseigner `DATABASE_URL` pour l'environnement « Preview ».

## 2. Bucket privé pour les fichiers

Sur Vercel, le disque des fonctions est éphémère : les pièces jointes et les conventions doivent aller dans un stockage compatible S3. Trois fournisseurs conviennent. **Supabase Storage** : offre gratuite de 1 Go sans moyen de paiement, c'est celui retenu pour la démonstration ; le projet gratuit se met en pause après une semaine sans activité et se réactive d'un clic. **Cloudflare R2** : 10 Go gratuits, mais un moyen de paiement est exigé pour l'activer. **AWS S3** : facturé à l'usage.

1. Créer un bucket **privé**, sans accès public ni domaine public. L'application relit chaque fichier elle-même après contrôle des droits ; aucune URL de fichier n'est jamais donnée au navigateur.
2. Créer une clé d'API limitée à ce seul bucket, en lecture et écriture.
3. Noter les valeurs. Pour Supabase (Storage, Settings, S3 Connection, protocole S3 activé) : `S3_ENDPOINT=https://<identifiant-du-projet>.storage.supabase.co/storage/v1/s3` et `S3_REGION` égale à la région du projet, par exemple `eu-central-1`. Pour R2 : `S3_ENDPOINT=https://<identifiant-de-compte>.r2.cloudflarestorage.com` et `S3_REGION=auto`. Pour AWS : `S3_ENDPOINT=https://s3.<région>.amazonaws.com` et la région correspondante.
4. Vérifier le bucket depuis un poste, avant tout déploiement :

   ```
   STORAGE_DRIVER=s3 S3_ENDPOINT=… S3_REGION=… S3_BUCKET=… S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… npm run stockage:verifier
   ```

   La commande dépose un fichier de test, le relit à l'identique, vérifie qu'une lecture **anonyme** est refusée (bucket bien privé), le supprime puis confirme qu'il a disparu. Chaque étape affiche `OK` ou la cause de l'échec.

## 3. Application sur Vercel

1. Importer le dépôt Git dans Vercel. Le framework Next.js est détecté. `vercel.json` fixe la commande de build (`npm run build:vercel`, qui applique les migrations avant `next build`) et la région `fra1`.
2. Renseigner les variables d'environnement (Settings, Environment Variables), pour l'environnement « Production » :

   | Variable | Valeur |
   |---|---|
   | `DATABASE_URL` | l'URL pooled de Neon |
   | `DATABASE_POOL_MAX` | `5` |
   | `BETTER_AUTH_SECRET` | 32 octets aléatoires : `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
   | `BETTER_AUTH_URL` | l'adresse publique exacte, par exemple `https://communautes-plus.vercel.app` |
   | `STORAGE_DRIVER` | `s3` |
   | `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | les valeurs de l'étape 2 |
   | `AI_PROVIDER`, `GEMINI_API_KEY`, `AI_MODEL` | facultatives ; sans elles, l'IA s'affiche comme non configurée |
   | `CRON_SECRET` | facultative mais conseillée : au moins 32 caractères aléatoires. Elle active le réveil quotidien de la base et du stockage |

   Aucune variable ne doit porter le préfixe `NEXT_PUBLIC_` : rien de tout cela ne doit atteindre le navigateur. Pour l'environnement « Preview », reprendre les mêmes noms avec un `BETTER_AUTH_SECRET` différent et `BETTER_AUTH_URL` sur l'adresse de prévisualisation.
3. Déployer. La configuration est validée à la première requête : si une variable manque ou est incohérente, les pages échouent et le journal de la fonction dans Vercel nomme la variable à corriger.

## 4. Vérifications après le premier déploiement

1. `https://<adresse>/api/health` répond `{"statut":"ok"}` : l'application tourne et la base répond. Un code 503 signale une base injoignable, sans autre détail.
2. Se connecter avec le compte administrateur, changer le mot de passe temporaire si demandé.
3. Créer un événement de test, y joindre une image, la rouvrir, la supprimer : le stockage S3 est en service depuis l'application.
4. Ouvrir `/journal` : la connexion, la création et le dépôt y figurent.
5. Si l'IA est configurée, demander un résumé sur un compte rendu fictif et vérifier que le panneau affiche bien une proposition (et non « IA non configurée »). C'est le seul endroit où l'appel réel à Gemini est vérifié.
6. Contrôler les en-têtes de sécurité, par exemple sur securityheaders.com : CSP avec nonce, HSTS, `X-Frame-Options: DENY`, `nosniff`.

## 5. Exploitation courante

* **Nouvelle version du schéma** : les migrations s'appliquent seules au build suivant. Relire le SQL produit dans `drizzle/` avant de fusionner : une suppression de colonne ou de table s'appliquerait telle quelle à la production.
* **Sauvegardes** : Neon garde un historique qui permet de restaurer la base à un instant donné (durée selon l'offre). Pour le bucket, activer le versionnage d'objets si l'offre le permet.
* **Rotation des secrets** : changer `BETTER_AUTH_SECRET` déconnecte tout le monde, sans autre effet. Une clé S3 ou Gemini se remplace dans Vercel puis par un redéploiement.
* **Vitrine de démonstration** : `npx tsx --env-file=.env.vitrine --tsconfig tsconfig.json scripts/vitrine.ts` publie les données « -demo » et complète l'agenda à venir, sans rien effacer. Le relancer toutes les quelques semaines garde l'agenda rempli.
* **Surveillance** : brancher un service de disponibilité sur `/api/health`. Les erreurs serveur apparaissent dans les journaux Vercel, sans mot de passe, jeton ni contenu de convention.
