# Parle à Perseverance

Le rover Perseverance de la NASA, posé chez toi en réalité augmentée. Tu lui parles en français, il te répond à voix haute, il se démonte et il t'apporte la pièce que tu demandes.

| Tu dis | Il fait |
|---|---|
| « Démonte-toi » | Ses pièces s'écartent et flottent autour du corps, chacune avec son nom |
| « Montre-moi ta foreuse » | La tourelle vient devant toi, la foreuse allumée, et il raconte ce qu'elle fait |
| « Mets-toi à taille réelle » | Il passe de 39 cm à 2,7 m de large |
| « Combien d'échantillons as-tu ? » | Il répond qu'il ne sait pas, il n'invente pas de chiffre |

La réalité augmentée demande Chrome sur un téléphone Android compatible ARCore. Ailleurs, sur PC ou iPhone, la même page montre le rover en 3D, avec la voix.

**État au 25/12/2026** : la pose au sol et la voix marchent sur un vrai téléphone Android. Le démontage et la vue d’une pièce sont testés sur PC et dans un émulateur WebXR, pas encore sur téléphone.

## Lancer

Il faut Node (testé avec la version 26) et une [clé Gemini](https://aistudio.google.com/apikey), le palier gratuit suffit.

```
npm install
cp .env.example .env    # puis écris ta clé après GEMINI_KEY=
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run check` | Types, rattachement des 65 maillages aux 17 pièces, réalité augmentée avec un faux téléphone, accès à la voix |
| `npm run voix` | Une vraie conversation de cinq phrases : bonnes actions, aucun nombre inventé. Prend une connexion du palier gratuit |
| `npm run telephone` | Un lien public temporaire et son QR code, protégé par un code, fermé au bout de deux heures. Recopie le panneau `?diag` du téléphone dans `telephone.log`. Demande `cloudflared` |

Ajoute `?diag` à l'adresse pour voir la fluidité, le micro et les actions reçues. Un toucher range le panneau.

## Comment c'est fait

- **Une seule connexion pour la voix.** Gemini Live reçoit le micro et renvoie la voix, les sous-titres et les actions demandées. Les boutons déclenchent exactement les mêmes actions.
- **Des faits lus, pas devinés.** `src/pieces.ts` associe chaque pièce à un fait du site de la NASA et à l'adresse de sa source. Quand le rover montre une pièce, l'action lui renvoie ce fait à raconter.
- **La clé reste sur le serveur.** `server/jeton.ts` donne au navigateur un jeton à usage unique, valable une minute pour se connecter, limité à ce modèle et à cette consigne. Sans `CODE_ACCES` dans `.env`, il n'en donne qu'à la machine qui le fait tourner.
- **Le modèle reste en pièces.** La compression ne fusionne rien (11,7 Mo deviennent 2,5 Mo), et le regroupement se fait au chargement. Pour refaire le fichier depuis l'original :

```
npx @gltf-transform/cli@4.5.0 optimize 25042_Perseverance.glb public/modeles/rover.glb --flatten false --join false --instance false --palette false --texture-compress webp --texture-size 1024 --simplify-error 0.0003
```

## Limites

- Le palier gratuit de Gemini donne 20 connexions par jour, et Google peut utiliser ces conversations pour améliorer ses produits : ne dis rien de privé au rover.
- Le rover ne connaît que ce qui est écrit dans `src/pieces.ts`. Il ne suit pas l'actualité de la mission.
- En réalité augmentée, les meubles et les murs ne cachent pas le rover.

## Crédits

- Modèle 3D : NASA/JPL-Caltech, fichier [`25042_Perseverance.glb`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb).
- Faits : pages [Rover Components](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) et [Science Instruments](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/) de la NASA.
- Police : B612, The B612 Project Authors, licence OFL 1.1.

Projet étudiant, sans lien avec la NASA.
