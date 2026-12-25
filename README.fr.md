# Parle à Perseverance

<p align="center"><img src="docs/demo.webp" width="90%" alt="Le rover Perseverance, sur Mars, montre sa foreuse, qu'un doigt fait tourner, puis se démonte en 17 pièces nommées."/></p>

[English 🇬🇧](./README.md)

[![tests](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml/badge.svg)](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml)
![three.js](https://img.shields.io/badge/three.js-0.188-black)
![WebXR](https://img.shields.io/badge/AR-WebXR-1b5c92)
![Licence : MIT](https://img.shields.io/badge/licence-MIT-green)

> Le rover Perseverance de la NASA dans ton navigateur. Tu lui parles, il te répond à voix haute. Il se démonte en 17 pièces nommées, t'apporte celle que tu demandes, et se pose dans ton salon en réalité augmentée.

| Tu dis | Il fait |
| --- | --- |
| « Démonte-toi. » | Ses 17 pièces s'écartent autour du corps, avec des étiquettes |
| « Montre-moi ta foreuse. » | La tourelle vient devant toi et il raconte à quoi sert la foreuse |
| « Fais-moi écouter ton laser. » | Tu entends le vrai enregistrement, fait sur Mars, et son œil s'allume à chaque tir |
| « Mets-toi à taille réelle. » (en réalité augmentée) | Il passe de 39 cm à 2,7 m de large, sur ton sol |
| « Combien d'échantillons as-tu ? » | Il dit qu'il n'a pas le chiffre. Il n'en invente jamais |

## Deux façons de parler

- **Les réponses enregistrées**, pour tout le monde. Tu choisis une phrase, il répond avec une voix enregistrée une fois. Ni clé, ni serveur, ni requête vers un autre site.
- **La voix en direct**, sur ta machine. Tu parles librement : Gemini Live écoute, répond et déclenche les actions, sur une seule connexion. Google demande un [forfait payant](https://aistudio.google.com/docs/terms) pour l'ouvrir à d'autres personnes en Europe : la page publique s'en passe.

## Lancer

Il faut Node 22.18 ou plus récent.

```bash
npm install
npm run dev
```

Cela suffit pour la page en 3D et les réponses enregistrées. Pour la voix en direct, copie `.env.example` vers `.env` et écris une [clé Gemini](https://aistudio.google.com/apikey) après `GEMINI_KEY=`. Le palier gratuit donne 20 connexions par jour.

| Commande | Rôle |
| --- | --- |
| `npm run check` | Types, modèle, enregistrements, réalité augmentée avec un faux téléphone, accès à la voix. Sans clé |
| `npm run voix` | Une vraie conversation de cinq phrases : bonnes actions, aucun nombre inventé. Prend une connexion |
| `npm run telephone` | Un lien public temporaire et son QR code, protégé par un code tiré au hasard, fermé au bout de deux heures. Demande `cloudflared` |
| `npm run enregistrer` | Réenregistre les réponses dont le texte a changé. Demande `ffmpeg` et une clé |

Ajoute `?diag` à l'adresse pour voir la fluidité, le niveau du micro et les actions reçues.

**Sur un téléphone** : la réalité augmentée demande Chrome sur un Android compatible ARCore. Les navigateurs de l'iPhone ne la proposent pas aux pages web, ils montrent donc la page en 3D.

## Comment ça marche

- **Un seul jeu d'actions.** La voix en direct, les phrases proposées et les boutons passent par les mêmes fonctions de `src/main.ts`.
- **Des faits lus, pas devinés.** `src/pieces.ts` relie chaque pièce à un fait du site de la NASA et à l'adresse de sa source. Quand le rover montre une pièce, l'action lui donne ce fait à raconter. Un test échoue si une réponse enregistrée contient un nombre absent de la liste.
- **Il reste où tu l'as posé.** Le rover suit son ancre ARCore quand le téléphone corrige son plan de la pièce. Si le téléphone se perd, le rover s'efface au lieu de glisser avec l'écran, et la page dit où regarder.
- **La clé ne quitte pas le serveur.** `server/jeton.ts` donne au navigateur un jeton à usage unique, valable une minute, limité à ce modèle et à cette consigne. Sans code d'accès, il ne répond qu'à la machine qui le fait tourner.
- **Assez léger pour un téléphone.** `outils/modele.mjs` regroupe le modèle de la NASA par pièce : 11,7 Mo deviennent 1,8 Mo, et 249 formes à dessiner deviennent 77. Quand rien ne bouge, rien n'est redessiné.
- **Le décor est un vrai lieu.** C'est le panorama du cratère Jezero pris par le rover trois jours après son arrivée, enroulé autour de la scène par `outils/decor.py`.

## Ce qui est testé, et ce qui ne l'est pas

Vérifié le 25 décembre 2026. Sur un vrai téléphone Android : la pose du rover et la voix en direct. Sur PC et dans un émulateur WebXR seulement : le démontage, la vue d'une pièce, la taille réelle, les réponses enregistrées en réalité augmentée. La page n'a pas été essayée sur un vrai iPhone.

- Le rover ne connaît que ce qui est écrit dans `src/pieces.ts`. Il ne suit pas l'actualité de la mission.
- En réalité augmentée, tes meubles et tes murs ne le cachent pas.

## Crédits

- Modèle 3D : NASA/JPL-Caltech, [`25042_Perseverance.glb`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb).
- Panorama de Mars : NASA/JPL-Caltech/MSSS/ASU, [PIA24264](https://science.nasa.gov/photojournal/mastcam-zs-first-360-degree-panorama/).
- Son du laser : [premier enregistrement acoustique de tirs laser sur Mars](https://www.nasa.gov/sounds-from-beyond/), NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero. Extrait, volume augmenté.
- Faits : pages [Rover Components](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) et [Science Instruments](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/) de la NASA.
- Voix : de synthèse, faite avec Gemini.
- Police : B612, The B612 Project Authors, OFL 1.1.

Le code est sous [licence MIT](./LICENSE). Elle ne couvre ni le modèle, ni le panorama, ni le son du laser, qui suivent [les règles de la NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/), ni les enregistrements, ni la police.

Projet étudiant, sans lien avec la NASA. Fait par [Mohamed-Zayim Ahamada Soilihi](https://portfolio.buildaitoday.dev), étudiant en informatique à Paris, qui cherche un stage de trois mois dès avril 2027.
