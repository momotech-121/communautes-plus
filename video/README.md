# COMMUNAUTÉS+ · Vidéo de présentation

Vidéo motion design de 4 min 36 qui présente le portail COMMUNAUTÉS+ de l'Institut français du Togo. Elle est entièrement construite en code avec [Remotion](https://www.remotion.dev) (React et TypeScript), à partir de captures réelles du portail.

Ce dossier vit dans le dépôt du portail mais reste indépendant : il a ses propres dépendances (`npm install` dans `video/`) et il est exclu du build, du lint, des tests et du déploiement Vercel du portail.

Format : MP4 H.264, 1920 × 1080, 30 images par seconde, voix off française, sous-titres incrustés, musique et effets sonores.

## Livrables

| Fichier | Contenu |
|---|---|
| `out/COMMUNAUTES_PLUS_DEMO.mp4` | la vidéo finale |
| `out/miniature.png` | la miniature 1920 × 1080 |
| `docs/narration.md` | le texte de la voix off, validé |
| `docs/storyboard.md` | direction artistique, audit des fonctions montrées, storyboard et minutage final |
| `public/audio/voix/` | la voix off, une piste par scène |
| `public/audio/musique.mp3` | la musique, piste Pixabay non versionnée : sa licence interdit de la redistribuer seule. Pour refaire un rendu, replacez la piste à cet endroit (3 min 10, la vidéo la reboucle). |
| `public/audio/sfx/` | les effets sonores, synthétisés par `scripts/effets-sonores.mjs` (aucun son tiers) |
| `public/captures/` | les 35 captures du portail utilisées |

## Ce que montre la vidéo, et ce qu'elle ne montre pas

Chaque écran est une capture du portail, faite en local avec les comptes de démonstration et les données fictives du jeu de démonstration (communautés suffixées « Démo »). Les scènes qui montrent des chiffres portent la mention « Données fictives de démonstration ».

Les deux démonstrations d'IA sont de vraies générations Gemini, sur un compte rendu fictif qui ne contient aucun nom de personne : le résumé d'un compte rendu et le brouillon de rapport annuel. L'analyse des tendances, qui n'existe pas encore dans le portail, n'apparaît que sur une carte « Perspective · pas encore disponible ». Aucun envoi d'e-mail n'est évoqué.

Le seul écran préparé pour l'image est le formulaire « Nouvelle communauté », rempli puis jamais envoyé : aucune donnée n'a été créée.

## Organisation du code

```
src/
  Root.tsx              compositions : CommunautesPlus (la vidéo) et Miniature (image fixe)
  Composition.tsx       enchaînement des scènes, voix, musique et effets sonores
  narration.ts          texte de la voix off, scène par scène et phrase par phrase
  calage.ts             durées des scènes et temps des sous-titres, lus dans voix-calage.json
  voix-calage.json      horodatage de chaque phrase, écrit par scripts/voix.mjs
  captures.json         dimensions des captures, écrit par scripts/captures.mjs
  theme.ts              couleurs et police (DM Sans) du portail
  composants/           fond, réseau animé, écran de navigateur avec caméra, textes, sous-titres
  scenes/               les neuf scènes
  miniature.tsx         la miniature
scripts/
  captures.mjs          captures du portail en local (Chrome sans interface)
  voix.mjs              voix off ElevenLabs avec horodatage
  alignement.mjs        temps de chaque mot de la voix, pour les sous-titres
  effets-sonores.mjs    synthèse des effets sonores
  apercus.mjs           images de contrôle, une toutes les 8 secondes
```

La vidéo se cale sur la voix : `scripts/voix.mjs` génère une piste par scène et relève le début et la fin de chaque phrase. `calage.ts` en déduit la durée de chaque scène et le moment d'affichage de chaque sous-titre ; dans chaque scène, les mouvements de caméra sont exprimés par rapport au début des phrases. Modifier le texte puis régénérer la voix suffit donc à tout recaler.

## Commandes

```powershell
npm install
npm run dev                                   # Remotion Studio pour prévisualiser
npx remotion render CommunautesPlus out/rendu.mp4 --crf=18
# GitHub refuse les fichiers de plus de 100 Mo : la version versionnée est réencodée (environ 68 Mo).
npx remotion ffmpeg -i out/rendu.mp4 -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart -c:a copy out/COMMUNAUTES_PLUS_DEMO.mp4
npx remotion still Miniature out/miniature.png
```

Si le portail tourne aussi en local sur le port 3000, lancez Studio sur un autre port : `npx remotion studio --port 3001`.

### Refaire les captures

Le portail doit tourner en local (`npm run start` à la racine du dépôt, base de démonstration chargée). Le script refuse toute adresse autre que localhost.

```powershell
$env:CAPTURE_MOT_DE_PASSE = "<mot de passe des comptes de démonstration>"
node scripts/captures.mjs                     # tout, ou une section : public preparer admin ia qr responsable
```

### Refaire la voix

La clé ElevenLabs se place dans un fichier `.env` à la racine de ce dossier (exclu de git), jamais dans le code :

```
ELEVENLABS_API_KEY=...
ELEVENLABS_VOICE_ID=nPczCjzI2devNBz1zQrb
```

```powershell
node scripts/voix.mjs --voix                  # voix disponibles
node scripts/voix.mjs --essai                 # extrait de l'ouverture
node scripts/voix.mjs                         # les neuf scènes et src/voix-calage.json
node scripts/alignement.mjs                   # horodatage mot par mot, pour les sous-titres
```

Les sous-titres sont affichés par segments d'une ligne (huit mots au plus), et le mot prononcé s'allume. Les temps de chaque mot viennent de l'alignement forcé d'ElevenLabs, appliqué à la voix déjà générée : relancer `alignement.mjs` après chaque nouvelle génération de la voix.

Voix utilisée : Brian, voix intégrée d'ElevenLabs, modèle `eleven_multilingual_v2`, vitesse 0,85. Les voix françaises natives de la bibliothèque ElevenLabs demandent un abonnement payant ; avec un tel abonnement, il suffit de changer `ELEVENLABS_VOICE_ID` et de relancer le script.

## Licences

* Remotion : gratuit pour un particulier ou une équipe de trois personnes au plus ([licence Remotion](https://www.remotion.dev/license)).
* Musique : piste fournie depuis Pixabay, utilisable sous la licence de contenu Pixabay.
* Voix : générée avec ElevenLabs ; l'usage commercial des voix générées suppose un abonnement payant, l'offre gratuite demandant de citer ElevenLabs.
* Police DM Sans : licence SIL Open Font.
* Effets sonores : synthétisés pour ce projet.
* Photos et logo de l'Institut français du Togo : ceux du portail.
