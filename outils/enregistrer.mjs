// npm run enregistrer : fait dire à la voix du rover les réponses de src/repliques.ts, une fois pour toutes.
// Ne refait que les sons absents ou dont le texte a changé. Demande GEMINI_KEY dans .env, et ffmpeg.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { CONFIG } from '../src/personnage.ts';
import { ARRIVEE, REPLIQUES } from '../src/repliques.ts';

const MODELE = 'gemini-3.8-flash-tts';
const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY, httpOptions: { apiVersion: 'v1beta' } });
mkdirSync('public/voix', { recursive: true });
let demandes = 0;

for (const { id, reponse, son: vrai } of [...REPLIQUES, ARRIVEE]) {
  const fichier = `public/voix/${id}.mp3`;
  try {
    if (readFileSync(fichier).includes(reponse)) continue; // le texte dit est rangé dans le fichier
  } catch {
    // pas encore enregistré
  }
  if (demandes++) await new Promise((suite) => setTimeout(suite, 21_000)); // le palier gratuit accepte 3 sons par minute
  const { candidates } = await ia.models.generateContent({
    model: MODELE,
    contents: reponse, // seul : une consigne de ton serait lue à voix haute
    config: { responseModalities: ['AUDIO'], speechConfig: CONFIG.speechConfig },
  });
  const son = candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!son) throw new Error(`${id} : pas de son`);
  const blancs = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse';
  const voix = `[0]${blancs},${blancs},loudnorm=I=-16:TP=-1.5,aresample=24000`;
  // Un vrai son de la NASA vient après la voix, plus fort et sans autre retouche.
  const filtre = vrai
    ? `${voix},apad=pad_dur=0.4[v];[1]volume=${vrai.volume}dB,alimiter=limit=0.8:attack=0.1:release=5:level=0,aresample=24000,aformat=channel_layouts=mono[m];[v][m]concat=v=0:a=1`
    : voix;
  const { status, stderr } = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', ...(vrai ? ['-t', `${vrai.secondes}`, '-i', vrai.adresse] : []),
      '-filter_complex', filtre, '-b:a', vrai ? '80k' : '48k', '-id3v2_version', '4', '-metadata', `title=${reponse}`, fichier],
    { input: Buffer.from(son.data, 'base64') },
  );
  if (status !== 0) throw new Error(`${id} : ${stderr || 'ffmpeg est introuvable'}`);
  console.log(`${fichier} : ${(readFileSync(fichier).length / 1024).toFixed(0)} ko`);
}
