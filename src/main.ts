import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { arDisponible, entrerEnAR } from './ar.ts';
import { ACCUEIL } from './personnage.ts';
import { PIECES, ROVER } from './pieces.ts';
import { creerReperes } from './reperes.ts';
import { chargerRover, MAQUETTE } from './rover.ts';
import './style.css';
import { creerVoix } from './voix.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const interfaceDom = $('interface');
const consigne = (texte: string) => void ($('consigne').textContent = texte);
/** « 27 mm », « combien ? » : à la française, ces espaces ne se coupent pas en fin de ligne. */
const insecable = (texte: string) => texte.replace(/(?<=[\d«]) | (?=[»:;?!])/g, '\u00a0');

// --- Scène ---

const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), alpha: true, antialias: true });
renderer.xr.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping; // garde le blanc du rover blanc
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
const orbite = new OrbitControls(camera, renderer.domElement);
orbite.enableDamping = true;
orbite.enablePan = false;
orbite.maxPolarAngle = 1.55;

consigne('Chargement du rover');
const rover = await chargerRover((ratio) => consigne(`Chargement du rover, ${Math.round(ratio * 100)} %`)).catch((e) => {
  consigne('Le rover n’a pas pu se charger. Vérifie ta connexion, puis recharge la page.');
  throw e;
});
scene.add(rover.objet);
const reperes = await creerReperes(rover.pieces);
scene.add(reperes.groupe);

/** La distance qui fait tenir à l'écran une demi-hauteur et une demi-largeur, en mètres. */
const distancePour = (hauteur: number, largeur: number) => Math.max(hauteur, largeur / camera.aspect) / Math.tan(THREE.MathUtils.degToRad(16));

/** Recule assez pour voir tout le rover, dans la partie de l'écran que le cartouche laisse libre. */
function cadrer(replacer = false) {
  if (renderer.xr.isPresenting) return;
  const { innerWidth: l, innerHeight: h } = window;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(l, h, false);
  camera.fov = 32;
  camera.aspect = l / h;
  const etroit = l < 832;
  camera.setViewOffset(l, h, etroit ? 0 : l * 0.1, etroit ? h * 0.14 : 0, l, h);
  if (!replacer) return;
  const distance = distancePour(2.15, 2.2);
  orbite.target.set(0, 1.15, 0);
  camera.position.set(-0.62, 0.34, 0.8).normalize().multiplyScalar(distance).add(orbite.target);
  orbite.minDistance = 2.5;
  orbite.maxDistance = distance * 1.8;
  orbite.update();
}
cadrer(true);
addEventListener('resize', () => cadrer());

// --- Actions : les mêmes pour la voix et pour les boutons ---

const enAR = () => interfaceDom.dataset.mode === 'ar';

const actions: Record<string, (args: Record<string, unknown>) => Record<string, unknown>> = {
  demonter({ ouvert }) {
    rover.demonter(ouvert === true);
    return { etat: ouvert === true ? 'démonté, toutes les pièces flottent autour du corps' : 'remonté, en un seul morceau' };
  },
  montrer_piece({ piece }) {
    const trouvee = PIECES.find((p) => p.id === piece);
    if (!trouvee) return { erreur: 'Cette pièce n’existe pas.', pieces: PIECES.map((p) => p.id) };
    rover.montrer(trouvee.id, camera);
    return { piece: trouvee.nom, fait: trouvee.fait };
  },
  changer_taille({ taille }) {
    if (!enAR()) return { erreur: 'La taille réelle ne se voit qu’en réalité augmentée, dans Chrome sur un téléphone Android.' };
    rover.dimensionner(taille === 'reelle' ? 1 : MAQUETTE, camera);
    return { etat: taille === 'reelle' ? 'taille réelle, 2,7 m de large' : 'maquette, 39 cm de large' };
  },
};

function agir(nom: string, args: Record<string, unknown>) {
  const resultat = actions[nom]?.(args) ?? { erreur: 'Action inconnue.' };
  rafraichir();
  return resultat;
}

function rafraichir() {
  const piece = PIECES.find((p) => p.id === rover.montree) ?? ROVER;
  interfaceDom.dataset.piece = rover.montree ?? '';
  interfaceDom.dataset.demonte = String(rover.demonte);
  $('nom').textContent = piece.nom;
  $('fait').textContent = insecable(piece.fait);
  $<HTMLAnchorElement>('source').href = piece.source;
  $<HTMLSelectElement>('choix').value = rover.montree ?? '';
  $('demonter').textContent = rover.montree ? 'Ranger la pièce' : rover.demonte ? 'Remonter' : 'Démonter';
  $('taille').textContent = rover.echelle === 1 ? 'Maquette' : 'Taille réelle';
  $('echelle').textContent = rover.echelle === 1 ? 'Échelle 1:1' : 'Échelle 1:7';
}

$('choix').append(new Option('Choisir', ''), ...PIECES.map((p) => new Option(p.nom, p.id)));
$('choix').onchange = () => {
  const { value } = $<HTMLSelectElement>('choix');
  if (value) agir('montrer_piece', { piece: value });
  else agir('demonter', { ouvert: false });
};
$('demonter').onclick = () => agir('demonter', { ouvert: rover.montree ? rover.demonte : !rover.demonte });
$('taille').onclick = () => agir('changer_taille', { taille: rover.echelle === 1 ? 'table' : 'reelle' });

function toucher(rayon: THREE.Raycaster) {
  const piece = rover.toucher(rayon);
  if (piece && piece !== rover.montree) agir('montrer_piece', { piece });
  else if (rover.montree) agir('demonter', { ouvert: rover.demonte });
}

// Un clic, pas la fin d'une rotation.
let appui = [0, 0];
renderer.domElement.addEventListener('pointerdown', (e) => (appui = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) > 6) return;
  const rayon = new THREE.Raycaster();
  rayon.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  toucher(rayon);
});

// --- Voix ---

// Le code d'accès arrive dans le lien, après le #, puis disparaît de la barre d'adresse.
const code = new URLSearchParams(location.hash.slice(1)).get('code') ?? sessionStorage.getItem('code') ?? '';
if (code) sessionStorage.setItem('code', code);
if (location.hash) history.replaceState(null, '', location.pathname + location.search);

let salue = false;
let erreurVoix = '';
/** Le rover dit bonjour une fois : dès que la voix est ouverte et qu'il est visible, donc posé si on est en AR. */
function saluer() {
  if (salue || voix.etat !== 'ouverte' || !rover.objet.visible) return;
  salue = true;
  voix.dire(ACCUEIL);
}

const voix = creerVoix({
  code,
  agir,
  surTexte: (qui, texte) => void ($(`texte-${qui}`).textContent = insecable(texte)),
  surEtat(etat, message) {
    const bouton = $('micro');
    bouton.textContent = { fermee: 'Parler', connexion: 'Connexion', ouverte: 'Couper le micro' }[etat];
    bouton.setAttribute('aria-pressed', String(etat === 'ouverte'));
    erreurVoix = message ?? '';
    if (message) consigne(message);
    else if (!enAR()) consigne(etat === 'connexion' ? 'Autorise le micro si ton navigateur le demande.' : '');
    if (etat === 'fermee') salue = false;
    saluer();
  },
});
$('micro').onclick = () => (voix.etat === 'fermee' ? voix.ouvrir() : voix.fermer());

// --- Réalité augmentée ---

let ar: Awaited<ReturnType<typeof entrerEnAR>> | null = null;

const GUIDE = {
  cherche: 'Vise le sol ou une table, et bouge lentement.',
  sol: 'Touche l’écran pour poser le rover.',
  perdu: 'Ton téléphone a perdu ses repères. Vise l’endroit où était le rover.',
  fin: '',
};

$('ar').onclick = async () => {
  try {
    await voix.ouvrir(); // le micro se demande avant : impossible une fois en AR
    ar = await entrerEnAR({
      renderer,
      scene,
      objet: rover.objet,
      dessus: interfaceDom,
      surToucher: toucher,
      surEtat(etat, avant) {
        const pose = etat === 'pose';
        const arrivee = pose && avant !== 'perdu';
        consigne(pose ? erreurVoix : GUIDE[etat]);
        rover.objet.userData.ar = etat !== 'fin';
        $('cartouche').hidden = etat === 'cherche' || etat === 'sol';
        if (arrivee || etat === 'fin') rover.arriver(arrivee ? MAQUETTE : 1);
        if (pose) saluer();
        if (etat === 'fin') {
          ar = null;
          interfaceDom.dataset.mode = '3d';
          cadrer(true);
        }
        rafraichir();
      },
    });
    interfaceDom.dataset.mode = 'ar';
  } catch (e) {
    // La demande de micro a pu durer trop longtemps : le navigateur exige alors un nouveau toucher.
    consigne((e as Error).name === 'NotSupportedError' ? 'Ce téléphone ne gère pas la réalité augmentée.' : 'Touche encore « Poser chez moi » pour entrer.');
  }
};
$('quitter').onclick = () => ar?.quitter();
// Un bouton touché en AR ne doit pas toucher aussi le rover derrière lui.
for (const id of ['cartouche', 'quitter', 'diag']) $(id).addEventListener('beforexrselect', (e) => e.preventDefault());

void arDisponible().then((oui) => {
  $('ar').hidden = $('intro-ar').hidden = !oui;
  $('intro-3d').hidden = oui;
});

// --- Boucle ---

const diag = new URLSearchParams(location.search).has('diag') ? $('diag') : null;
if (diag) {
  diag.hidden = false;
  diag.onclick = () => (diag.hidden = true); // un toucher le range, pour filmer
}
let avant = 0;
let images = 0;
let depuis = 0;

rafraichir();
await rover.prechauffer(renderer, scene, camera);
consigne('');
$<HTMLButtonElement>('micro').disabled = $<HTMLButtonElement>('demonter').disabled = false;

renderer.setAnimationLoop((t, image) => {
  const dt = Math.min((t - avant) / 1000, 0.05);
  avant = t;
  const k = 1 - 2 ** (-dt / 0.16);
  if (image && ar) {
    renderer.xr.updateCamera(camera);
    ar.image(image, camera);
  } else {
    // Démonté, il prend plus de place : on élargit le champ et on vise plus haut.
    const zoom = rover.demonte ? distancePour(2.15, 2.2) / distancePour(2.9, 3.1) : 1;
    const montee = ((rover.demonte ? 1.75 : 1.15) - orbite.target.y) * k;
    camera.zoom += (zoom - camera.zoom) * k;
    camera.updateProjectionMatrix();
    orbite.target.y += montee;
    camera.position.y += montee;
    orbite.update();
    camera.updateMatrixWorld(); // sinon les repères ont une image de retard
  }

  rover.animer(dt, camera, voix.niveauRover);
  scene.updateMatrixWorld();
  reperes.suivre(camera, rover.objet.visible ? rover.aNommer.slice(0, innerWidth < 600 ? 10 : 17) : [], k);
  $('micro').style.setProperty('--niveau', voix.niveauMicro.toFixed(2));
  renderer.render(scene, camera);

  images++;
  if (diag && t - depuis > 1000) {
    const { envoyes, recus, actions: faites, coupures, derniere } = voix.mesures;
    diag.textContent = [
      `${Math.round((images * 1000) / (t - depuis))} images/s, ${renderer.info.render.calls} dessins, ${Math.round(renderer.info.render.triangles / 1000)} k triangles`,
      `AR : ${ar?.bilan ?? 'non'}`,
      `rover : ${$('echelle').textContent}, ${rover.montree ?? (rover.demonte ? 'démonté' : 'entier')}`,
      `micro : niveau ${voix.niveauMicro.toFixed(2)}, ${envoyes} envoyés`,
      `voix : ${voix.etat}, ${recus} reçus, ${faites} actions, ${coupures} coupures`,
      derniere,
    ].join('\n');
    // Pendant `npm run telephone`, le panneau est recopié sur le PC.
    if (code) void fetch('/api/journal', { method: 'POST', headers: { 'x-code': code }, body: diag.textContent }).catch(() => {});
    images = 0;
    depuis = t;
  }
});
