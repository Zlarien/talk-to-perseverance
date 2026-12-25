// npm run check : la réalité augmentée, avec un faux téléphone. Ni navigateur, ni caméra.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { entrerEnAR } from '../src/ar.ts';

let horloge = 5000;
performance.now = () => horloge;

/** Une pose WebXR : un point, un cap autour de la verticale, et une inclinaison (un quart de tour : un mur). */
function pose(x, y, z, cap = 0, inclinaison = 0) {
  const matrice = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(inclinaison, cap, 0, 'YXZ')).setPosition(x, y, z);
  return { transform: { position: { x, y, z }, matrix: matrice.elements } };
}

// Ce que voit le faux téléphone, à changer entre deux images.
const tel = { vise: null, suivi: true, ancre: null, lenteur: null };
let supprimees = 0;
async function createAnchor() {
  const espace = (tel.ancre = { pose: tel.vise });
  await tel.lenteur;
  return { anchorSpace: espace, delete: () => supprimees++ };
}
const image = {
  getViewerPose: () => (tel.suivi ? pose(0, 1.4, 0) : null),
  getHitTestResults: () => (tel.vise ? [{ getPose: () => tel.vise, createAnchor }] : []),
  getPose: (espace) => ('pose' in espace ? espace.pose : pose(0, 1.4, 0)),
};
const session = Object.assign(new EventTarget(), { requestReferenceSpace: async () => ({}), requestHitTestSource: async () => ({}) });
Object.defineProperty(globalThis, 'navigator', { value: { xr: { requestSession: async () => session } }, configurable: true });

const objet = new THREE.Group();
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, 1.4, 0);
let etats = [];
let touches = 0;
const options = {
  renderer: { xr: { setReferenceSpaceType() {}, setSession: async () => {}, getReferenceSpace: () => ({}) } },
  scene: new THREE.Scene(),
  objet,
  dessus: null,
  surEtat: (etat, avant) => etats.push(`${avant} > ${etat}`),
  surToucher: () => touches++,
};
const ar = await entrerEnAR(options);
async function images(n) {
  for (; n > 0; n--, horloge += 16) {
    ar.image(image, camera);
    await null; // l'ancre arrive entre deux images
  }
}
const toucher = () => session.dispatchEvent(Object.assign(new Event('select'), { frame: image, inputSource: { targetRaySpace: {} } }));
const lire = () => etats.splice(0).join(', ');
const enPlace = (x, y, z) => assert.deepEqual(objet.position.toArray(), [x, y, z]);

// Rien en vue, puis un mur : on cherche encore, et toucher ne pose rien.
await images(2);
tel.vise = pose(0, 1, -2, 0, Math.PI / 2);
toucher();
await images(2);
assert.equal(lire(), 'null > cherche');
assert.equal(objet.visible, false);

// Le sol : un toucher pose le rover, là où on vise.
tel.vise = pose(0.2, 0, -1.3, 0.3);
await images(1);
toucher();
await images(3);
assert.equal(lire(), 'cherche > sol, sol > pose');
assert.equal(objet.visible, true);
enPlace(0.2, 0, -1.3);
const cap = objet.rotation.y;

// Un double toucher à la pose ne choisit pas une pièce ; un toucher plus tard, si.
toucher();
assert.equal(touches, 0);
horloge += 1000;
toucher();
assert.equal(touches, 1);

// ARCore recale son monde : le rover suit la place et le cap de son ancre. Ancre perdue : il ne bouge plus.
tel.ancre.pose = pose(0.25, 0.01, -1.2, 0.3 + 0.5);
await images(1);
enPlace(0.25, 0.01, -1.2);
assert.ok(Math.abs(objet.rotation.y - cap - 0.5) < 1e-6);
tel.ancre.pose = null;
await images(1);
enPlace(0.25, 0.01, -1.2);

// Le téléphone perd ses repères : une image ne se voit pas ; plus longtemps, le rover s'efface au lieu de suivre l'écran.
tel.suivi = false;
await images(1);
assert.equal(objet.visible, true);
await images(20);
assert.equal(objet.visible, false);
tel.suivi = true;
await images(1);
assert.equal(objet.visible, true);
assert.equal(lire(), 'pose > perdu, perdu > pose');

// Replacer, deux fois de suite : l'ancre de la pose abandonnée arrive en retard, et ne ramène pas le rover en arrière.
let livrer;
tel.lenteur = new Promise((r) => (livrer = r));
for (const x of [1, -1]) {
  ar.replacer();
  tel.vise = pose(x, 0, -2, 0.7 * x);
  await images(2);
  assert.equal(objet.visible, false); // il attend ton toucher
  toucher();
  await images(1);
  const avant = objet.rotation.y;
  await images(3);
  enPlace(x, 0, -2);
  assert.ok(Math.abs(objet.rotation.y - avant) < 1e-6); // le cap de sa nouvelle ancre ne le fait pas tourner
  if (x === 1) tel.lenteur = null;
}
livrer();
await new Promise((r) => setImmediate(r));
await images(3);
enPlace(-1, 0, -2);
assert.equal(supprimees, 2); // celle qu'on quitte, et celle arrivée trop tard
assert.equal(lire(), 'pose > cherche, cherche > sol, sol > pose, pose > cherche, cherche > sol, sol > pose');

// Sortie : retour au centre de la vue 3D.
session.dispatchEvent(new Event('end'));
assert.equal(lire(), 'pose > fin');
enPlace(0, 0, 0);

// Ressortir pendant que tout s'ouvre encore : l'entrée échoue, et le rover est de nouveau sur Mars.
const breve = Object.assign(new EventTarget(), {
  requestReferenceSpace: async () => ({}),
  async requestHitTestSource() {
    breve.dispatchEvent(new Event('end'));
    throw new Error('session finie');
  },
});
navigator.xr.requestSession = async () => breve;
await assert.rejects(entrerEnAR(options));
assert.equal(objet.visible, true);

console.log('AR : mur, double toucher, ancre recalée, repères perdus et rover replacé, il reste où tu l’as mis.');
