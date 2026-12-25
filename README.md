# Talk to Perseverance

<p align="center"><img src="docs/demo.webp" width="90%" alt="The Perseverance rover on Mars shows its drill, turned around with a finger, then comes apart into 17 named pieces."/></p>

[Français 🇫🇷](./README.fr.md)

[![tests](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml/badge.svg)](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml)
![three.js](https://img.shields.io/badge/three.js-0.188-black)
![WebXR](https://img.shields.io/badge/AR-WebXR-1b5c92)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

> NASA's Perseverance rover in your browser. You talk to it and it answers out loud. It comes apart into 17 named pieces, brings you the one you asked about, and stands in your living room in augmented reality.

The page and the voice are in French.

| You say | It does |
| --- | --- |
| "Démonte-toi." (Take yourself apart) | Its 17 parts drift away from the body, with labels |
| "Montre-moi ta foreuse." (Show me your drill) | The turret comes to you and the rover explains what the drill does |
| "Fais-moi écouter ton laser." (Let me hear your laser) | You hear the real recording, made on Mars, and its eye lights up with every shot |
| "Mets-toi à taille réelle." (Go full size, in AR) | It grows from 39 cm to 2.7 m wide, on your floor |
| "Combien d'échantillons as-tu ?" (How many samples do you have?) | It says it doesn't have the number. It never makes one up |

## Two ways to talk

- **Recorded answers**, for everyone. You pick a line and the rover replies with a voice recorded once. No key, no server, no request to any other site.
- **Live voice**, on your own machine. You speak freely: Gemini Live listens, answers and triggers the actions over a single connection. Google asks for a [paid plan](https://aistudio.google.com/docs/terms) before you open it to other people in Europe, so it stays on your machine.

## In your living room

- **Android**: Chrome opens AR on phones that support ARCore. The rover stands on your floor, talks, comes apart and grows to full size.
- **iPhone**: Safari gives web pages no AR of their own, so the same button hands a 39 cm model to Apple's viewer. It stands on your floor, silent and in one piece.

## How it works

- **Small enough for a phone.** `outils/modele.mjs` regroups NASA's model by part: 11.7 MB become 1.8 MB, and 249 draw calls become 77. When nothing moves, nothing is redrawn.
- **It stays where you put it.** The rover follows its ARCore anchor when the phone corrects its map of the room. If the phone loses track, the rover disappears instead of sliding along with the screen, and the page tells you where to look.
- **Facts are read, not guessed.** `src/pieces.ts` ties each part to a fact from NASA's website and to the address it came from. When the rover shows a part, the action hands it that fact to tell. A test fails if a recorded answer contains a number, written in digits, that is not in the rover's instructions.
- **One set of actions.** The live voice, the suggested lines and the buttons all go through the same few functions in `src/main.ts`.
- **A clean model for the iPhone.** `outils/iphone.py` shrinks NASA's file and fixes what OpenUSD's ARKit checker finds in it: 249 undeclared materials, 10 normal maps read as colors, 8 shapes nested in others. It fails if anything is left.
- **The key never leaves the server.** `server/jeton.ts` hands the browser a single-use token. It opens one session within a minute, for 30 minutes at most, tied to this model and these instructions. Without an access code, it only answers the machine it runs on.
- **The background is a real place.** It comes from the panorama the rover took of Jezero crater three days after landing. `outils/decor.py` wraps it around the scene.

## Run it

Node 22.18 or later.

```bash
npm install
npm run dev
```

That is enough for the 3D page and the recorded answers. For the live voice, copy `.env.example` to `.env` and paste a [Gemini key](https://aistudio.google.com/apikey) after `GEMINI_KEY=`. The free plan gives 20 connections a day. Outside the EEA, Switzerland and the UK, Google may use what you say on it to improve its products, and people may review it: say nothing private.

| Command | What it does |
| --- | --- |
| `npm run check` | Types, model, recordings, AR logic with a simulated phone, access to the voice. No key needed |
| `npm run voix` | A real five-line conversation: the three commands trigger the right actions, the other two answers invent no number. Uses one connection |
| `npm run telephone` | A temporary public link with its QR code, locked by a random code, closed after two hours. Needs `cloudflared` |
| `npm run enregistrer` | Records again the answers whose text changed. Needs `ffmpeg` and a key |

Add `?diag` to the address to see frame rate, microphone level and received actions.

## What is tested, and what is not

Checked on December 25, 2026. On a real Android phone: placing the rover and the live voice. On a PC and in a WebXR emulator only: coming apart, showing a part, full size, recorded answers in AR. In WebKit, Safari's engine, on a PC: the 3D page. Nothing has been tried on a real iPhone yet.

- The rover only knows the facts written in the code. It does not follow mission news.
- In AR, your furniture and walls do not hide it.

## Credits

- 3D model: NASA/JPL-Caltech, [`25042_Perseverance.glb`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb) and, for the iPhone, [`25042_Perseverance.usdz`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/usdz_files/25042_Perseverance.usdz).
- Mars panorama: NASA/JPL-Caltech/MSSS/ASU, [PIA24264](https://science.nasa.gov/photojournal/mastcam-zs-first-360-degree-panorama/). Partial view, mirrored to close the circle, ground retouched, brightened.
- Laser sound: [first acoustic recording of laser shots on Mars](https://www.nasa.gov/sounds-from-beyond/), NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero. Excerpt, volume raised.
- Facts: NASA's [Rover Components](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) and [Science Instruments](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/) pages.
- Voice: synthetic, made with Gemini.
- Font: B612, The B612 Project Authors, OFL 1.1.
- Libraries: their licenses come with the built page, in `licences.txt`.

The code is under the [MIT license](./LICENSE). It does not cover the model, the panorama and the laser sound, which follow [NASA's guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/), nor the recordings and the font.

Student project, not affiliated with NASA. Made by [Mohamed-Zayim Ahamada Soilihi](https://portfolio.buildaitoday.dev), computer science student in Paris, looking for a three-month internship from April 2027.
