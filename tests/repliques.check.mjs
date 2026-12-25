// npm run check : chaque réponse enregistrée dit bien son texte, ne cite que des nombres vérifiés et lance une vraie action.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { CONFIG } from '../src/personnage.ts';
import { PIECES } from '../src/pieces.ts';
import { ARRIVEE, REPLIQUES } from '../src/repliques.ts';

const toutes = [...REPLIQUES, ARRIVEE];
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const nombres = (texte) => texte.match(/\d+(,\d+)?/g) ?? [];
const verifies = new Set(nombres(CONFIG.systemInstruction)); // la consigne ne contient que des faits lus sur le site de la NASA

for (const { id, question, reponse, action } of toutes) {
  const son = new URL(`../public/voix/${id}.mp3`, import.meta.url);
  // Le texte dit est rangé dans le fichier au moment de l'enregistrement.
  assert.ok(existsSync(son) && readFileSync(son).includes(reponse), `${id} : le son ne dit plus ce texte, lance npm run enregistrer`);
  assert.deepEqual(nombres(reponse).filter((n) => !verifies.has(n)), [], `${id} : nombre sans source`);
  if (!question) continue;
  const [nom, args] = action;
  assert.match(main, new RegExp(`^  ${nom}\\(`, 'm'), `${id} : l’action ${nom} n’existe pas`);
  if (nom === 'montrer_piece') assert.ok(PIECES.some((p) => p.id === args.piece), `${id} : pièce inconnue`);
}
assert.equal(new Set(toutes.map((r) => r.id)).size, toutes.length);
assert.deepEqual(readdirSync(new URL('../public/voix/', import.meta.url)).sort(), toutes.map((r) => `${r.id}.mp3`).sort(), 'un son ne sert plus');

console.log(`Phrases : ${toutes.length} réponses, chaque son dit son texte, aucun nombre sans source.`);
