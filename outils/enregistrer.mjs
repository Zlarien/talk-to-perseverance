// npm run enregistrer : fait dire à la voix du rover tout ce que contient src/repliques.ts, une fois pour toutes. En anglais : npm run enregistrer en
// Ne refait que les sons absents ou dont le texte a changé. Demande GEMINI_KEY dans .env, et ffmpeg.
// Le palier gratuit s'arrête à 10 demandes par jour et par modèle : MODELE=gemini-3.8-flash-lite-tts prend alors le relais, avec la même voix.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { CONFIG } from '../src/personnage.ts';
import { DITS, DOSSIER } from '../src/repliques.ts';

const MODELE = process.env.MODELE ?? 'gemini-3.8-flash-tts';
const PAR_DEMANDE = 7; // le palier gratuit compte les demandes, pas les phrases : on en groupe sept, séparées par de longs silences
const ATTENTE = 21_000; // et il en accepte trois par minute
const HZ = 24_000;

const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY, httpOptions: { apiVersion: 'v1beta' } });
for (const dossier of [`public/${DOSSIER}`, 'brut/voix']) mkdirSync(dossier, { recursive: true });
const attendre = (ms) => new Promise((suite) => setTimeout(suite, ms));

/** Le son brut est gardé dans brut/, hors du dépôt : recommencer le découpage ne coûte pas une demande de plus. */
const brut = (textes) => `brut/voix/${createHash('sha1').update(MODELE + textes.join('|')).digest('hex').slice(0, 12)}.pcm`;

async function dire(textes) {
  const { candidates } = await ia.models.generateContent({
    model: MODELE,
    contents: textes.join('\n\n[long pause]\n\n'), // rien d'autre : une consigne de ton serait lue à voix haute
    config: { responseModalities: ['AUDIO'], speechConfig: CONFIG.speechConfig },
  });
  const son = candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!son) throw new Error(`pas de son pour « ${textes[0]} »`);
  writeFileSync(brut(textes), Buffer.from(son.data, 'base64'));
}

function relire(textes) {
  const octets = readFileSync(brut(textes));
  return new Int16Array(octets.buffer.slice(octets.byteOffset, octets.byteOffset + octets.length));
}

/**
 * Coupe entre les phrases : aux silences longs, et de sorte que chaque morceau parle à la même allure que les autres.
 * Rien si l'un d'eux parlait bien plus vite ou plus lentement : la coupe serait au mauvais endroit.
 */
function decouper(pcm, textes) {
  const pas = HZ / 50;
  const silences = [];
  let depuis = -1;
  let parle = 0; // en secondes, sans les silences
  for (let i = 0; i + pas <= pcm.length; i += pas) {
    let somme = 0;
    for (let k = i; k < i + pas; k++) somme += pcm[k] ** 2;
    if (Math.sqrt(somme / pas) < 260) {
      if (depuis < 0) depuis = i; // sous -42 dB
      continue;
    }
    if (depuis > 0 && i - depuis > 0.3 * HZ) silences.push({ milieu: (depuis + i) >> 1, duree: (i - depuis) / HZ, parle });
    depuis = -1;
    parle += pas / HZ;
  }
  silences.push({ milieu: pcm.length, duree: 0, parle });
  const lettres = textes.map((x) => x.length);
  const moyenne = lettres.reduce((s, x) => s + x, 0) / parle; // lettres par seconde

  // La meilleure suite de coupes, phrase après phrase ; la dernière est la fin du son.
  let chemins = [{ note: 0, dernier: -1, coupes: [{ milieu: 0, parle: 0 }], allures: [] }];
  for (const [n, x] of lettres.entries()) {
    chemins = silences.flatMap((s, i) => {
      if ((n === lettres.length - 1) !== (i === silences.length - 1)) return [];
      const suites = chemins
        .filter((c) => c.dernier < i)
        .map((c) => {
          const allure = x / (s.parle - c.coupes.at(-1).parle) / moyenne;
          return { note: c.note + s.duree - 3 * Math.abs(Math.log(allure)), dernier: i, coupes: [...c.coupes, s], allures: [...c.allures, allure] };
        });
      return suites.sort((y, z) => z.note - y.note).slice(0, 1);
    });
  }
  const [chemin] = chemins;
  if (!chemin || chemin.allures.some((x) => x < 0.7 || x > 1.4)) return null;
  return textes.map((_, i) => pcm.slice(chemin.coupes[i].milieu, chemin.coupes[i + 1].milieu));
}

function ranger({ id, reponse, son: vrai }, pcm) {
  const fichier = `public/${DOSSIER}/${id}.mp3`;
  const blancs = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse';
  const voix = `[0]${blancs},${blancs},loudnorm=I=-16:TP=-1.5,aresample=24000`;
  // Un vrai son de la NASA vient après la voix, plus fort et sans autre retouche.
  const filtre = vrai
    ? `${voix},apad=pad_dur=0.4[v];[1]volume=${vrai.volume}dB,alimiter=limit=0.8:attack=0.1:release=5:level=0,aresample=24000,aformat=channel_layouts=mono[m];[v][m]concat=v=0:a=1`
    : voix;
  const { status, stderr } = spawnSync(
    'ffmpeg',
    ['-y', '-v', 'error', '-f', 's16le', '-ar', `${HZ}`, '-ac', '1', '-i', 'pipe:0', ...(vrai ? ['-t', `${vrai.secondes}`, '-i', vrai.adresse] : []),
      '-filter_complex', filtre, '-b:a', vrai ? '80k' : '48k', '-id3v2_version', '4', '-metadata', `title=${reponse}`, fichier],
    { input: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength) },
  );
  if (status !== 0) throw new Error(`${id} : ${stderr || 'ffmpeg est introuvable'}`);
  console.log(`${fichier} : ${(readFileSync(fichier).length / 1024).toFixed(0)} ko`);
}

const aJour = ({ id, reponse }) => {
  try {
    return readFileSync(`public/${DOSSIER}/${id}.mp3`).includes(reponse); // le texte dit est rangé dans le fichier
  } catch {
    return false; // pas encore enregistré
  }
};

let derniere = 0;
const file = [];
const reste = DITS.filter((d) => !aJour(d));
while (reste.length) file.push(reste.splice(0, PAR_DEMANDE));
for (let i = 0; i < file.length; i++) {
  const lot = file[i];
  const textes = lot.map((d) => d.reponse);
  if (!existsSync(brut(textes))) {
    await attendre(Math.max(0, derniere + ATTENTE - Date.now()));
    await dire(textes);
    derniere = Date.now();
  }
  const morceaux = decouper(relire(textes), textes);
  if (morceaux) lot.forEach((d, k) => ranger(d, morceaux[k]));
  else file.push(lot.slice(0, lot.length >> 1), lot.slice(lot.length >> 1)); // découpage douteux : en deux fois
}
