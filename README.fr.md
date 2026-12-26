# Parle à Perseverance

<p align="center"><img src="docs/demo.webp" width="90%" alt="Le rover Perseverance, sur Mars, se démonte en 17 pièces nommées, puis se remonte pièce après pièce, contre la montre."/></p>

[English 🇬🇧](./README.md)

[![tests](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml/badge.svg)](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml)
![three.js](https://img.shields.io/badge/three.js-0.188-black)
![WebXR](https://img.shields.io/badge/AR-WebXR-1b5c92)
![Licence : MIT](https://img.shields.io/badge/licence-MIT-green)

> Le rover Perseverance de la NASA dans ton navigateur. Il te répond à voix haute, se démonte en 17 pièces nommées, se remonte contre la montre, et se pose dans ton salon en réalité augmentée.

**[Essaie-le](https://talk-to-perseverance.vercel.app)**, gratuit, sans compte et sans rien installer. Elle existe aussi [en anglais](https://talk-to-perseverance.vercel.app/en).

**[Pourquoi démonter un robot martien dans ton salon ?](https://talk-to-perseverance.vercel.app/pourquoi)** Ce que c'est, à quoi ça sert dans une entreprise, ce qui est vérifié et ce qui ne l'est pas, à trois niveaux de lecture.

| Tu dis | Il fait |
| --- | --- |
| « Je n'y connais rien, explique. » | Une visite en huit étapes, sans mot savant : ce qu'est un rover, pourquoi Mars, pourquoi un robot, à quoi tout ça sert |
| « Démonte-toi. » | Ses 17 pièces s'écartent autour du corps, avec des étiquettes |
| « Je te remonte. » | Il dit à quoi sert une pièce, tu la trouves, elle claque en place. À la fin : ton temps, un secret sur le rover, et un lien pour défier quelqu'un |
| « Montre-moi ta foreuse. » | La tourelle vient devant toi et il raconte à quoi sert la foreuse |
| « Fais-moi écouter ton laser. » | Tu entends le vrai enregistrement, fait sur Mars, et son œil s'allume à chaque tir |
| « Mets-toi à taille réelle. » (en réalité augmentée) | Il passe de 39 cm à 2,7 m de large, sur ton sol |
| « Combien d'échantillons as-tu ? » | Trente, au dernier compte de la NASA, et il lui reste huit tubes. Quand il ne sait pas, il le dit |

## Trois niveaux de lecture

Débutant, curieux, expert. La même pièce est un « œil laser » pour le premier, « SuperCam » pour le deuxième, et un laser qui chauffe la roche à environ 10 000 °C pour le troisième. Au débutant, le rover lit la fiche à voix haute. Chaque fiche dit aussi d'où vient la pièce et, quand elle en a une, sa cousine sur Terre.

## Trois façons de parler

- **Choisir une phrase.** Il répond avec une voix enregistrée une fois : 65 réponses dans chaque langue. Ni clé, ni serveur, ni requête vers un autre site.
- **La dire.** Ton navigateur écrit ce que tu dis, souvent en passant par Google ou Apple, et la page cherche une question qu'elle connaît. Si elle n'en trouve pas, le rover l'avoue.
- **La voix en direct**, en français, sur ta machine. Tu parles librement : Gemini Live écoute, répond et déclenche les actions, sur une seule connexion. Google demande un [forfait payant](https://aistudio.google.com/docs/terms) pour l'ouvrir à d'autres personnes en Europe : elle reste donc sur ta machine.

## Dans ton salon

- **Android** : Chrome ouvre la réalité augmentée sur les téléphones compatibles ARCore. Le rover se pose sur ton sol, parle, se démonte et passe à taille réelle.
- **iPhone** : Safari n'ouvre pas la sienne aux pages web. Le même bouton confie donc une maquette de 39 cm à l'outil d'Apple. Elle se pose sur ton sol, muette et en un seul morceau.

## Comment ça marche

- **Assez léger pour un téléphone.** `outils/modele.mjs` regroupe le modèle de la NASA par pièce : 11,7 Mo deviennent 1,8 Mo, et 249 appels de dessin deviennent 77. Quand rien ne bouge, rien n'est redessiné.
- **Mars, en ce moment.** Le jour martien, l'heure au cratère Jezero et le temps que met un message radio sont calculés dans la page, avec les formules de l'horloge Mars24 de la NASA et les éléments d'orbite du JPL. Les tests les comparent à 5 photos prises par le rover et à 6 dates du JPL.
- **Il reste où tu l'as posé.** Le rover suit son ancre ARCore quand le téléphone corrige son plan de la pièce. Si le téléphone se perd, le rover s'efface au lieu de glisser avec l'écran, et la page dit où regarder.
- **Des faits lus, pas devinés.** `src/pieces.ts` relie chaque pièce à un fait du site de la NASA et à l'adresse de sa source. Quand le rover montre une pièce, l'action lui donne ce fait à raconter. Un test échoue si une réponse enregistrée contient un nombre, écrit en chiffres, qui n'est ni dans la consigne du rover, ni accompagné de sa source.
- **Deux langues, les mêmes faits.** Ce que le rover dit en anglais tient dans `src/anglais.ts`. Un test échoue si une réponse ou une pièce n'a pas sa traduction, ou si les deux versions, pages comprises, ne donnent pas les mêmes chiffres.
- **Un seul jeu d'actions.** La voix en direct, les phrases proposées et les boutons passent par les mêmes fonctions de `src/main.ts`.
- **Une maquette propre pour l'iPhone.** `outils/iphone.py` allège le fichier de la NASA et corrige ce qu'y trouve le contrôle d'OpenUSD pour ARKit : 249 matières non déclarées, 10 reliefs lus comme des couleurs, 8 formes rangées dans d'autres. Il échoue s'il en reste.
- **La clé ne quitte pas le serveur.** `server/jeton.ts` donne au navigateur un jeton à usage unique. Il ouvre une seule session, dans la minute, pour 30 minutes au plus, limitée à ce modèle et à cette consigne. Sans code d'accès, le serveur ne répond qu'à la machine qui le fait tourner.
- **Le décor est un vrai lieu.** Il vient du panorama du cratère Jezero pris par le rover trois jours après son arrivée. `outils/decor.py` l'enroule autour de la scène.

## Lancer

Il faut Node 22.18 ou plus récent.

```bash
git clone https://github.com/Zlarien/talk-to-perseverance.git
cd talk-to-perseverance
npm install
npm run dev
```

Cela suffit pour la page en 3D et les réponses enregistrées. Pour la voix en direct, copie `.env.example` vers `.env` et colle une [clé Gemini](https://aistudio.google.com/apikey) après `GEMINI_KEY=`. Le palier gratuit donne 20 connexions par jour. Hors de l'Espace économique européen, de la Suisse et du Royaume-Uni, Google peut utiliser ce que tu lui dis pour améliorer ses produits, et des personnes peuvent le relire : ne dis rien de privé.

| Commande | Rôle |
| --- | --- |
| `npm run check` | Types, modèle, enregistrements, jeu, horloge de Mars, réalité augmentée avec un faux téléphone, accès à la voix. Sans clé |
| `npm run voix` | Une vraie conversation de six phrases : les trois ordres déclenchent la bonne action, le nombre d'échantillons est le bon, et les deux autres réponses n'inventent aucun nombre. Prend une connexion |
| `npm run telephone` | Un lien public temporaire et son QR code, protégé par un code tiré au hasard, fermé au bout de deux heures. Demande `cloudflared` |
| `npm run enregistrer` | Réenregistre les réponses dont le texte a changé ; ajoute `en` pour les anglaises. Demande `ffmpeg` et une clé |

Ajoute `?diag` à l'adresse pour voir la fluidité, le niveau du micro et les actions reçues.

## Ce qui est testé, et ce qui ne l'est pas

Vérifié les 25 et 26 décembre 2026. Sur un vrai téléphone Android : la pose du rover et la voix en direct. Sur PC et dans un émulateur WebXR seulement : la version anglaise, la visite, le jeu, le démontage, la vue d'une pièce, la taille réelle, les réponses enregistrées en réalité augmentée. Dans WebKit, le moteur de Safari, sur PC : les deux pages, dans les deux langues. Rien n'a encore été essayé sur un vrai iPhone.

- Le rover ne connaît que les faits écrits dans le code. Il ne suit pas l'actualité de la mission.
- En réalité augmentée, tes meubles et tes murs ne le cachent pas.

## Qui a fait quoi

L'idée de mêler 3D, voix et réalité augmentée, le choix du rover, le mode débutant et les essais sur un vrai téléphone sont de moi. Le code est écrit avec [Claude Code](https://claude.com/claude-code), à partir de mes consignes. Pour lire mon code à moi : [mes 71 exercices de la Piscine de 42](https://github.com/Zlarien/42ParisPiscineAout2026), en C, shell et git.

## Crédits

- Modèle 3D : NASA/JPL-Caltech, [`25042_Perseverance.glb`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb) et, pour l'iPhone, [`25042_Perseverance.usdz`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/usdz_files/25042_Perseverance.usdz).
- Panorama de Mars : NASA/JPL-Caltech/MSSS/ASU, [PIA24264](https://science.nasa.gov/photojournal/mastcam-zs-first-360-degree-panorama/). Vue partielle, complétée en miroir pour fermer le tour, sol retouché, image éclaircie.
- Son du laser : [premier enregistrement acoustique de tirs laser sur Mars](https://www.nasa.gov/sounds-from-beyond/), NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero. Extrait, volume augmenté.
- Faits : pages [Rover Components](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) et [Science Instruments](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/) de la NASA.
- Voix : de synthèse, faite avec Gemini.
- Police : B612, The B612 Project Authors, OFL 1.1.
- Bibliothèques : leurs licences accompagnent la page construite, dans `licences.txt`.

Le code est sous [licence MIT](./LICENSE). Elle ne couvre ni le modèle, ni le panorama, ni le son du laser, qui suivent [les règles de la NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/), ni les enregistrements, ni la police.

Projet étudiant, sans lien avec la NASA. Par [Mohamed-Zayim Ahamada Soilihi](https://portfolio.buildaitoday.dev), étudiant en informatique à Paris, qui cherche un stage de trois mois dès avril 2027.
