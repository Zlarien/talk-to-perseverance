// npm run check : le modèle contient les 17 pièces, chacune visible, et assez peu de formes pour un téléphone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONFIG } from '../src/personnage.ts';
import { MAIN, PIECES, TETE } from '../src/pieces.ts';

const glb = readFileSync(new URL('../public/modeles/rover.glb', import.meta.url));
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
for (const p of PIECES) assert.match(p.source, /^https:\/\/science\.nasa\.gov\//, p.id);

console.log(`Modèle : 17 pièces, ${total} formes, ${(glb.length / 1e6).toFixed(2)} Mo.`);
