// Prépare public/modeles/rover.glb à partir du modèle de la NASA : 17 pièces, et une seule forme par pièce et par matière.
// Chaque forme en moins est un dessin de moins par image : c'est ce qui décide de la fluidité sur un téléphone.
//
//   npm i --no-save @gltf-transform/{core,extensions,functions}@4.5.0 meshoptimizer sharp
//   node outils/modele.mjs 25042_Perseverance.glb public/modeles/rover.glb
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { clearNodeParent, clearNodeTransform, dedup, join, meshopt, palette, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

/** Les pièces de src/pieces.ts, et les nœuds du modèle d'origine qui les composent. */
const PIECES = {
  foreuse: ['corring_drill'],
  supercam: ['head', 'lens'],
  roues: ['Wheels_objs'],
  generateur: ['rtg'],
  bras: ['arm.001', 'arm.003', 'arm.002', 'arm', 'arm.004', 'arm_cable_etc'],
  antennes: ['antenna_uhf', 'antenna_hg', 'antenna_lg'],
  corps: [
    'Body', 'Body_Parts', 'Body_Parts.001', 'Body.002', 'Body.003', 'box', 'Name_Chips', 'pan_end cover', 'calibration_target',
    'calibration_target_bracket', 'part_01', 'Up_Look_Camera', 'Down_Look_Camera', 'arm_01_pivot', 'arm_01', 'arm_01_joint',
    'arm_02_pivot', 'arm_02', 'arm_02.001', 'arm_02_joint', 'lab', 'microphones',
  ],
  suspension: ['suspension'],
  tourelle: ['turret_obj', 'turret_obj.002', 'turret_obj.004', 'turret_obj.006', 'turret_parts', 'cover_02', 'cover_03'],
  mastcamz: ['Mastcam_Z_cams'],
  rimfax: ['RIMFAX'],
  mat: ['bottom', 'bottom.002', 'bottom.003', 'probe.001', 'top', 'base', 'bottom.001'],
  pixl: ['PIXL', 'hinge', 'PIXL_cover_01'],
  sherloc: ['WATSON'],
  navcams: ['NavCams'],
  hazcams: ['hazcams_front', 'hazcams_front_cover', 'hazcams_rear', 'hazcams_rear_cover_l', 'hazcams_rear_cover_r', 'hazcams_rear_wiring'],
  microphones: ['microphones.001'],
};
const OEIL = 'lens'; // l'objectif de SuperCam s'allume quand le rover parle : il garde sa propre forme

const [source, sortie, taille = '512'] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const modele = await io.read(source);
const racine = modele.getRoot();
const scene = racine.listScenes()[0];
const bilan = () => {
  const formes = racine.listNodes().flatMap((n) => n.getMesh()?.listPrimitives() ?? []);
  const triangles = formes.reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
  return `${formes.length} dessins, ${racine.listMaterials().length} matières, ${Math.round(triangles)} triangles`;
};
console.log('avant :', bilan());

const noeuds = new Map(racine.listNodes().map((n) => [n.getName(), n]));
const formes = [...noeuds.values()].filter((n) => n.getMesh()).map((n) => n.getName());
assert.deepEqual(Object.values(PIECES).flat().sort(), formes.sort(), 'chaque forme du modèle va dans une pièce, et une seule');

// Les verres des caméras sont livrés en métal blanc : ici, du verre noir.
for (const m of racine.listMaterials().filter((m) => /glass/.test(m.getName())))
  m.setBaseColorTexture(null).setBaseColorFactor([0.003, 0.004, 0.005, 1]).setMetallicFactor(0).setRoughnessFactor(0.08).setAlphaMode('OPAQUE');

await modele.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: 0.0003 }));

for (const nom of formes) clearNodeParent(noeuds.get(nom)); // d'abord tous : une pièce peut contenir le parent d'une autre
for (const [id, noms] of Object.entries(PIECES)) {
  const piece = modele.createNode(id);
  scene.addChild(piece);
  for (const nom of noms) {
    const n = clearNodeTransform(noeuds.get(nom));
    n.setName(nom === OEIL ? 'oeil' : '').getMesh().setName('');
    piece.addChild(n);
  }
}

await modele.transform(
  palette({ min: 2 }),
  join({ keepNamed: true }), // les formes sans nom fusionnent dans leur pièce ; l'œil, nommé, reste à part
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', pattern: /^(?!Palette)/, resize: [+taille, +taille], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
);
console.log('après :', bilan(), '; textures', racine.listTextures().map((t) => `${t.getName() || t.getURI()} ${t.getSize()?.join('x')}`).join(', '));
await io.write(sortie, modele);
