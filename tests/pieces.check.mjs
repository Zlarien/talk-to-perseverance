// npm run check : chaque pièce existe dans le modèle, et chaque maillage du modèle appartient à une seule pièce.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAIN, PIECES, TETE } from '../src/pieces.ts';
import { CONFIG } from '../src/personnage.ts';

const glb = readFileSync(new URL('../public/modeles/rover.glb', import.meta.url));
const { nodes, asset } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
const noms = new Set(nodes.map((n) => n.name));
// La compression ajoute des enfants sans nom : c'est le parent nommé qui compte.
const maillages = nodes.filter((n) => 'mesh' in n && n.name).map((n) => n.name);
for (const n of nodes) for (const e of n.children ?? []) if (!nodes[e].name && 'mesh' in nodes[e]) maillages.push(n.name);

const cites = PIECES.flatMap((p) => p.noeuds);
assert.deepEqual(cites.filter((n) => !noms.has(n)), [], 'nœuds cités mais absents du modèle');
assert.deepEqual(cites.filter((n, i) => cites.indexOf(n) !== i), [], 'nœuds présents dans deux pièces');
assert.deepEqual(maillages.filter((n) => !cites.includes(n)), [], 'maillages oubliés');

const ids = PIECES.map((p) => p.id);
assert.equal(new Set(ids).size, 17);
assert.deepEqual([...TETE, ...MAIN].filter((id) => !ids.includes(id)), []);
assert.deepEqual(CONFIG.tools[0].functionDeclarations[1].parametersJsonSchema.properties.piece.enum, ids);
for (const p of PIECES) assert.match(p.source, /^https:\/\/science\.nasa\.gov\//, p.id);

console.log(`17 pièces, ${maillages.length} maillages tous rattachés une seule fois (glTF ${asset.version}).`);
