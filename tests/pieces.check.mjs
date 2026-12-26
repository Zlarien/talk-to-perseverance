// npm run check : le modèle contient les 17 pièces, chacune visible, et assez peu de formes pour un téléphone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN, t } from '../src/langue.ts';
import { CONFIG } from '../src/personnage.ts';
import { MAIN, PIECES, TETE } from '../src/pieces.ts';
import { DITS } from '../src/repliques.ts';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url));
const glb = lire('public/modeles/rover.glb');
const { nodes, meshes, scenes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
const ids = PIECES.map((p) => p.id);

assert.equal(new Set(ids).size, 17);
assert.deepEqual(scenes[0].nodes.map((i) => nodes[i].name).sort(), [...ids].sort(), 'le modèle et pieces.ts n’ont pas les mêmes pièces');

const formes = (n) => (n.mesh === undefined ? 0 : meshes[n.mesh].primitives.length) + (n.children ?? []).reduce((s, e) => s + formes(nodes[e]), 0);
const dessins = ids.map((id) => formes(nodes.find((n) => n.name === id)));
const total = dessins.reduce((s, n) => s + n, 0);
assert.ok(dessins.every((n) => n > 0), 'une pièce n’a aucune forme');
assert.ok(total <= 90, `${total} formes à dessiner : le modèle est à repasser dans outils/modele.mjs`);

const contient = (n, nom) => n.name === nom || (n.children ?? []).some((e) => contient(nodes[e], nom));
assert.ok(contient(nodes.find((n) => n.name === 'supercam'), 'oeil'), 'l’œil qui s’allume a disparu');

assert.deepEqual([...TETE, ...MAIN].filter((id) => !ids.includes(id)), []);
assert.deepEqual(CONFIG.tools[0].functionDeclarations[1].parametersJsonSchema.properties.piece.enum, ids);
for (const p of PIECES) {
  assert.ok(p.simple && p.fait && p.expert && p.origine, `${p.id} : un niveau est vide`);
  assert.doesNotMatch(p.simple, /\d/, `${p.id} : pas de chiffre pour un débutant`);
  assert.ok(p.sources.length && p.sources.every(([site, page]) => site && page.startsWith('https://')), `${p.id} : source absente`);
}

// La page « Pourquoi » cite ces mesures et montre un extrait du code : ils doivent rester vrais.
const nom = t('pourquoi.html', 'why.html');
const page = lire(nom).toString().replaceAll('&nbsp;', ' ');
const poids = (glb.length / 1e6).toLocaleString(t('fr-FR', 'en-US'), { maximumFractionDigits: 1 });
const mesures = EN
  ? [`split into ${ids.length} parts`, `weighs ${poids} MB`, `takes ${total} draw calls`, `The ${DITS.length} recorded answers`]
  : [`découpé en ${ids.length} pièces`, `pèse ${poids} Mo`, `se dessine en ${total} fois`, `Les ${DITS.length} réponses`];
for (const phrase of mesures) assert.ok(page.includes(phrase), `${nom} ne dit pas « ${phrase} »`);
const extrait = [...page.matchAll(/<span>(\w+: .*)<\/span>/g)].map(([, ligne]) => ligne);
const code = lire('src/pieces.ts').toString() + (EN ? lire('src/anglais.ts') : '');
assert.ok(extrait.length && extrait.every((ligne) => code.includes(ligne)), `l’extrait de ${nom} n’est plus dans le code`);
const main = PIECES.find((p) => p.id === 'tourelle');
for (const dit of [main.surnom, main.simple, main.indice]) assert.ok(page.includes(`<dd>${dit}</dd>`), `${nom} ne dit plus « ${dit} »`);
for (const niveau of ['simple', 'precis', 'expert']) assert.equal(page.split(`<div class="${niveau}">`).length, 4, `${nom} : trois questions au niveau ${niveau}`);

console.log(`Modèle : 17 pièces, ${total} formes, ${(glb.length / 1e6).toFixed(2)} Mo.`);
