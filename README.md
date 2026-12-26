# Talk to Perseverance

<p align="center"><img src="docs/demo-en.webp" width="90%" alt="The Perseverance rover on Mars comes apart into 17 named pieces, then goes back together one piece at a time, against the clock."/></p>

[Français 🇫🇷](./README.fr.md)

[![tests](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml/badge.svg)](https://github.com/Zlarien/talk-to-perseverance/actions/workflows/tests.yml)
![three.js](https://img.shields.io/badge/three.js-0.188-black)
![WebXR](https://img.shields.io/badge/AR-WebXR-1b5c92)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

> NASA's Perseverance rover in your browser. It answers out loud, comes apart into 17 named pieces, lets you put it back together against the clock, and stands in your living room in augmented reality.

**[Try it](https://talk-to-perseverance.vercel.app/en)**, free, no account, nothing to install. In English, or [in French](https://talk-to-perseverance.vercel.app).

**[Why take a Mars robot apart in your living room?](https://talk-to-perseverance.vercel.app/why)** What it is, what it is good for in a company, what is proven and what is not, at three reading levels.

| You say | It does |
| --- | --- |
| "I'm new to this. Explain." | An eight-step tour in plain words: what a rover is, why Mars, why a robot, what all this is good for |
| "Take yourself apart." | Its 17 parts drift away from the body, with labels |
| "I'll rebuild you." | It says what a part does, you find it, the part snaps into place. At the end: your time, a secret about the rover, and a link to challenge someone |
| "Show me your drill." | The turret comes to you and the rover explains what the drill does |
| "Let me hear your laser." | You hear the real recording, made on Mars, and its eye lights up with every shot |
| "Go full size." (in AR) | It grows from 39 cm to 2.7 m wide, on your floor |
| "How many samples?" | Thirty, at NASA's last count, with eight tubes left. When it doesn't know, it says so |

## Three reading levels

Beginner, curious, expert. The same part is a "laser eye" to the first, "SuperCam" to the second, and a laser that heats rock to about 10,000 °C to the third. For a beginner, the rover reads the card out loud. Each card also says where the part comes from and, when it has one, its cousin on Earth.

## Three ways to talk

- **Pick a line.** The rover replies with a voice recorded once: 65 answers in each language. No key, no server, no request to any other site.
- **Say it.** Your browser writes down what you say, often through Google's or Apple's servers, and the page looks for a question it knows. When it finds none, the rover admits it.
- **Live voice**, in French, on your own machine. You speak freely: Gemini Live listens, answers and triggers the actions over a single connection. Google asks for a [paid plan](https://aistudio.google.com/docs/terms) before you open it to other people in Europe, so it stays on your machine.

## In your living room

- **Android**: Chrome opens AR on phones that support ARCore. The rover stands on your floor, talks, comes apart and grows to full size.
- **iPhone**: Safari gives web pages no AR of their own, so the same button hands a 39 cm model to Apple's viewer. It stands on your floor, silent and in one piece.

## How it works

- **Small enough for a phone.** `outils/modele.mjs` regroups NASA's model by part: 11.7 MB become 1.8 MB, and 249 draw calls become 77. When nothing moves, nothing is redrawn.
- **Mars, right now.** The Martian day, the time at Jezero crater and how long a radio message takes are computed in the page, from the formulas of NASA's Mars24 clock and JPL's orbital elements. The tests compare them with 5 photos taken by the rover and 6 dates from JPL.
- **It stays where you put it.** The rover follows its ARCore anchor when the phone corrects its map of the room. If the phone loses track, the rover disappears instead of sliding along with the screen, and the page tells you where to look.
- **Facts are read, not guessed.** `src/pieces.ts` ties each part to a fact from NASA's website and to the address it came from. When the rover shows a part, the action hands it that fact to tell. A test fails if a recorded answer contains a number, written in digits, that is neither in the rover's instructions nor given with its source.
- **Two languages, the same facts.** What the rover says in English sits in `src/anglais.ts`. A test fails if an answer or a part has no translation, or if the two versions, pages included, disagree on a figure.
- **One set of actions.** The live voice, the suggested lines and the buttons all go through the same few functions in `src/main.ts`.
- **A clean model for the iPhone.** `outils/iphone.py` shrinks NASA's file and fixes what OpenUSD's ARKit checker finds in it: 249 undeclared materials, 10 normal maps read as colors, 8 shapes nested in others. It fails if anything is left.
- **The key never leaves the server.** `server/jeton.ts` hands the browser a single-use token. It opens one session within a minute, for 30 minutes at most, tied to this model and these instructions. Without an access code, it only answers the machine it runs on.
- **The background is a real place.** It comes from the panorama the rover took of Jezero crater three days after landing. `outils/decor.py` wraps it around the scene.

## Run it

Node 22.18 or later.

```bash
git clone https://github.com/Zlarien/talk-to-perseverance.git
cd talk-to-perseverance
npm install
npm run dev
```

That is enough for the 3D page and the recorded answers. For the live voice, copy `.env.example` to `.env` and paste a [Gemini key](https://aistudio.google.com/apikey) after `GEMINI_KEY=`. The free plan gives 20 connections a day. Outside the EEA, Switzerland and the UK, Google may use what you say on it to improve its products, and people may review it: say nothing private.

| Command | What it does |
| --- | --- |
| `npm run check` | Types, model, recordings, game, Mars clock, AR logic with a simulated phone, access to the voice. No key needed |
| `npm run voix` | A real six-line conversation: the three commands trigger the right actions, the sample count is right, and the other two answers invent no number. Uses one connection |
| `npm run telephone` | A temporary public link with its QR code, locked by a random code, closed after two hours. Needs `cloudflared` |
| `npm run enregistrer` | Records again the French answers whose text changed; add `en` for the English ones. Needs `ffmpeg` and a key |

Add `?diag` to the address to see frame rate, microphone level and received actions.

## What is tested, and what is not

Checked on December 25 and 26, 2026. On a real Android phone: placing the rover and the live voice, in French. On a PC and in a WebXR emulator only: the English version, the tour, the game, coming apart, showing a part, full size, recorded answers in AR. In WebKit, Safari's engine, on a PC: both pages, in both languages. Nothing has been tried on a real iPhone yet.

- The rover only knows the facts written in the code. It does not follow mission news.
- In AR, your furniture and walls do not hide it.

## Who did what

The idea of mixing 3D, voice and augmented reality, the choice of the rover, the beginner mode and the tests on a real phone are mine. The code was written with [Claude Code](https://claude.com/claude-code), from my instructions. To read my own code: [my 71 exercises from the 42 Piscine](https://github.com/Zlarien/42ParisPiscineAout2026), in C, shell and git.

## Credits

- 3D model: NASA/JPL-Caltech, [`25042_Perseverance.glb`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb) and, for the iPhone, [`25042_Perseverance.usdz`](https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/usdz_files/25042_Perseverance.usdz).
- Mars panorama: NASA/JPL-Caltech/MSSS/ASU, [PIA24264](https://science.nasa.gov/photojournal/mastcam-zs-first-360-degree-panorama/). Partial view, mirrored to close the circle, ground retouched, brightened.
- Laser sound: [first acoustic recording of laser shots on Mars](https://www.nasa.gov/sounds-from-beyond/), NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero. Excerpt, volume raised.
- Facts: NASA's [Rover Components](https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/) and [Science Instruments](https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/) pages.
- Voice: synthetic, made with Gemini.
- Font: B612, The B612 Project Authors, OFL 1.1.
- Libraries: their licenses come with the built page, in `licences.txt`.

The code is under the [MIT license](./LICENSE). It does not cover the model, the panorama and the laser sound, which follow [NASA's guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/), nor the recordings and the font.

Student project, not affiliated with NASA. By [Mohamed-Zayim Ahamada Soilihi](https://portfolio.buildaitoday.dev), computer science student in Paris, looking for a three-month internship from April 2027.
