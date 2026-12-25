import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { arDisponible, entrerEnAR } from './ar.ts';
import { creerDecor, creerReflets } from './decor.ts';
import { ACCUEIL } from './personnage.ts';
import { PIECES, ROVER } from './pieces.ts';
import { ARRIVEE, REPLIQUES, type Replique } from './repliques.ts';
import { creerReperes } from './reperes.ts';
import { calme, chargerRover, MAQUETTE, souffler } from './rover.ts';
import './style.css';
import { creerVoix } from './voix.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const interfaceDom = $('interface');
/** « 27 mm », « combien ? » : à la française, ces espaces ne se coupent pas en fin de ligne. */
const insecable = (texte: string) => texte.replace(/(?<=[\d«]) | (?=[»:;?!])/g, '\u00a0');

let effacement: ReturnType<typeof setTimeout>;
/** Un mot d'aide ou d'erreur. `duree` : en secondes, pour une aide qui laisse ensuite la place. */
function consigne(texte: string, duree = 0) {
  clearTimeout(effacement);
  $('consigne').textContent = insecable(texte);
  if (duree) effacement = setTimeout(consigne, duree * 1000, '');
}

// --- Phrases à choisir ---

const dites = new Set<Replique>();
const phrases = REPLIQUES.map((replique) => {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.disabled = true;
  bouton.textContent = insecable(replique.question);
  bouton.onclick = () => {
    dites.add(replique);
    const improvise = voix.etat === 'ouverte' && !replique.son; // en direct, c'est lui qui répond et qui agit ; un vrai son ne s'improvise pas
    if (improvise) voix.dire(replique.question, true);
    else void voix.reciter(replique);
    if (replique.action && (!improvise || replique.id === 'auteur')) agir(...replique.action);
    proposer();
  };
  return { replique, bouton };
});
$('repliques').append(...phrases.map((p) => p.bouton));

/** Met en avant la première phrase que tu n'as pas encore dite. */
function proposer() {
  const possibles = phrases.filter(({ replique: r }) => !r.lieu || r.lieu === interfaceDom.dataset.mode);
  const suivante = possibles.find((p) => !dites.has(p.replique));
  for (const p of phrases) {
    p.bouton.hidden = !possibles.includes(p);
    p.bouton.className = p === suivante ? 'suivante' : dites.has(p.replique) ? 'dite' : '';
  }
  if (dites.size) suivante?.bouton.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calme ? 'auto' : 'smooth' });
}
proposer();

// --- Scène ---

function ouvrirRendu() {
  try {
    return new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), alpha: true, antialias: true });
  } catch (e) {
    consigne('Ton navigateur n’affiche pas la 3D. Essaie avec Chrome, Edge ou Firefox, à jour.');
    throw e;
  }
}

const renderer = ouvrirRendu();
renderer.xr.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping; // garde le blanc du rover blanc
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.environment = creerReflets();
scene.environmentIntensity = 1.2;
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 250);
const orbite = new OrbitControls(camera, renderer.domElement);
orbite.enableDamping = true;
orbite.enablePan = false;
orbite.maxPolarAngle = 1.55;

/** Entier, puis démonté : la hauteur à viser, et la place qu'il prend à l'écran autour de ce point, en mètres. */
const ENTIER = { vise: 1.15, dessus: 1.2, dessous: 1.7, cote: 2.2 };
const DEMONTE = { vise: 1.85, dessus: 2.8, dessous: 3, cote: 3.1 };
let cadre = ENTIER;
let distance = 0; // du rover à l'œil, avant que tu ne zoomes
let decalage = 0; // de combien l'image monte, en pixels

/** Ce que l'interface laisse libre, en pixels : du titre aux phrases, ou au sous-titre quand il parle. `droite` : la place du cartouche, s'il est sur le côté. */
const libre = { haut: 0, phrases: 0, bas: 0, droite: 0 };
function mesurer() {
  const { left } = $('cartouche').getBoundingClientRect();
  libre.haut = Math.max(12, document.querySelector('header')!.getBoundingClientRect().bottom); // une marge quand le titre s'efface
  libre.phrases = $('repliques').getBoundingClientRect().top;
  libre.bas = $('sous-titres').getBoundingClientRect().top;
  libre.droite = left > innerWidth / 3 ? innerWidth - left : 0;
}
const vigie = new ResizeObserver(mesurer);
for (const id of ['sous-titres', 'repliques', 'cartouche']) vigie.observe($(id));

/** Le zoom et la hauteur d'image qui font tenir le rover, ou la pièce montrée, dans cette place. */
function viser(piece: boolean) {
  const { innerWidth: l, innerHeight: h } = window;
  const place = Math.max(libre.phrases - libre.haut, h / 4); // un texte très agrandi peut tout prendre : le rover garde un quart de l'écran
  const metre = Math.min(place / (cadre.dessus + cadre.dessous), l / (2 * cadre.cote)); // en pixels
  const dessus = piece ? 0.22 * Math.min(l, h) : cadre.dessus * metre; // une pièce garde la même taille sur tous les écrans
  const dessous = piece ? dessus : cadre.dessous * metre;
  const axe = Math.max(libre.haut + dessus, (libre.haut + libre.bas + dessus - dessous) / 2); // jamais le haut sous le titre ou hors de l'écran
  return { recul: h / 2 / metre / Math.tan(THREE.MathUtils.degToRad(16)), monte: h / 2 - axe };
}

/** Règle l'image sur la fenêtre. `replacer` : remet aussi le rover de face, en entier. */
function cadrer(replacer = false) {
  if (renderer.xr.isPresenting) return;
  const { innerWidth: l, innerHeight: h } = window;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(l, h, false);
  mesurer();
  if (replacer) {
    cadre = ENTIER;
    camera.fov = 32;
    camera.zoom = 1;
    ({ recul: distance, monte: decalage } = viser(false));
    orbite.target.set(0, cadre.vise, 0);
    camera.position.set(-0.62, 0.09, 0.8).normalize().multiplyScalar(distance).add(orbite.target);
    orbite.minDistance = 2.5;
    orbite.maxDistance = distance * 1.8;
    orbite.update();
  }
  decaler();
  renderer.render(scene, camera);
}
/** Cartouche à droite, le rover se range à gauche, sans lui céder toute la place : il peut passer derrière. */
const decaler = () => camera.setViewOffset(innerWidth, innerHeight, 0.34 * libre.droite, decalage, innerWidth, innerHeight);
cadrer(true);
addEventListener('resize', () => cadrer());

consigne('Chargement du rover');
const [decor, rover] = await Promise.all([
  creerDecor().then((mars) => {
    scene.add(mars);
    renderer.render(scene, camera); // Mars d'abord : le rover s'assemble dessus
    return mars;
  }),
  chargerRover((ratio) => consigne(`Chargement du rover${ratio ? `, ${Math.round(ratio * 100)} %` : ''}`)),
]).catch((e) => {
  consigne('Le rover n’a pas pu se charger. Vérifie ta connexion, puis recharge la page.');
  throw e;
});

await souffler();
scene.add(rover.objet);
const reperes = await creerReperes(rover.pieces);
scene.add(reperes.groupe);

// --- Actions : les mêmes pour la voix, les phrases et les boutons ---

const enAR = () => interfaceDom.dataset.mode === 'ar';
let ficheAuteur = false;

const actions: Record<string, (args: Record<string, unknown>) => Record<string, unknown>> = {
  demonter({ ouvert }) {
    rover.demonter(ouvert === true);
    return { etat: ouvert === true ? 'démonté, toutes les pièces flottent autour du corps' : 'remonté, en un seul morceau' };
  },
  montrer_piece({ piece }) {
    const trouvee = PIECES.find((p) => p.id === piece);
    if (!trouvee) return { erreur: 'Cette pièce n’existe pas.', pieces: PIECES.map((p) => p.id) };
    rover.montrer(trouvee.id, camera, enAR() ? ENTIER.vise : cadre.vise);
    return { piece: trouvee.nom, fait: trouvee.fait };
  },
  changer_taille({ taille }) {
    if (!enAR()) return { erreur: 'La taille réelle ne se voit qu’en réalité augmentée, dans Chrome sur un téléphone Android.' };
    rover.dimensionner(taille === 'reelle' ? 1 : MAQUETTE, camera);
    return { etat: taille === 'reelle' ? 'taille réelle, 2,7 m de large' : 'maquette, 39 cm de large' };
  },
  regarder_mars() {
    rover.demonter(false);
    ailleurs = performance.now() + 5500;
    return { etat: 'tourné vers l’horizon' };
  },
  presenter_auteur() {
    rover.demonter(false);
    return { etat: 'la fiche de l’auteur est affichée' };
  },
};

function agir(nom: string, args: Record<string, unknown>) {
  const resultat = actions[nom]?.(args) ?? { erreur: 'Action inconnue.' };
  ficheAuteur = nom === 'presenter_auteur';
  if (nom !== 'regarder_mars') ailleurs = 0;
  rafraichir();
  return resultat;
}

/** N'écrit que ce qui change : un lecteur d'écran relirait le reste. */
function ecrire(id: string, texte: string) {
  if ($(id).textContent !== texte) $(id).textContent = texte;
}

function rafraichir() {
  const piece = PIECES.find((p) => p.id === rover.montree) ?? ROVER;
  interfaceDom.dataset.fiche = ficheAuteur ? 'auteur' : (rover.montree ?? '');
  interfaceDom.dataset.demonte = String(rover.demonte);
  $('fiche-piece').hidden = ficheAuteur;
  $('fiche-auteur').hidden = !ficheAuteur;
  $('fiche-piece').ariaLive = voix.raconte ? 'off' : 'polite'; // le lecteur d'écran lit la fiche, sauf quand le rover la raconte
  ecrire('nom', piece.nom);
  ecrire('fait', insecable(piece.fait));
  $<HTMLAnchorElement>('source').href = piece.source;
  $<HTMLSelectElement>('choix').value = rover.montree ?? '';
  ecrire('demonter', rover.montree ? 'Ranger la pièce' : rover.demonte ? 'Remonter' : 'Démonter');
  ecrire('taille', rover.echelle === 1 ? 'Maquette' : 'Taille réelle');
  ecrire('echelle', rover.echelle === 1 ? 'Échelle 1:1' : 'Échelle 1:7');
  mesurer(); // le titre a pu s'effacer
}

/** Un geste à l'écran, pas une phrase : le rover cesse de raconter autre chose. */
function geste(nom: string, args: Record<string, unknown>) {
  voix.couper();
  agir(nom, args);
}

$('choix').append(...PIECES.map((p) => new Option(p.nom, p.id)));
$('choix').onchange = () => {
  const { value } = $<HTMLSelectElement>('choix');
  if (value) geste('montrer_piece', { piece: value });
  else geste('demonter', { ouvert: false });
};
$('demonter').onclick = () => geste('demonter', { ouvert: rover.montree ? rover.demonte : !rover.demonte });
$('taille').onclick = () => geste('changer_taille', { taille: rover.echelle === 1 ? 'table' : 'reelle' });

function toucher(rayon: THREE.Raycaster) {
  const piece = rover.toucher(rayon);
  if (piece && piece !== rover.montree) geste('montrer_piece', { piece });
  else if (rover.montree || ficheAuteur) geste('demonter', { ouvert: rover.demonte }); // à côté : on range
}

const surEcran = (e: PointerEvent) => new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);

// Un clic, pas la fin d'une rotation ni d'un pincement.
let appui = [0, 0];
renderer.domElement.addEventListener('pointerdown', (e) => (appui = e.isPrimary ? [e.clientX, e.clientY] : [Infinity, 0]));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (e.button || Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) > 6) return;
  const rayon = new THREE.Raycaster();
  rayon.setFromCamera(surEcran(e), camera);
  toucher(rayon);
});

// Au clavier : les flèches tournent autour du rover, + et - rapprochent et éloignent.
const TOUCHES: Record<string, () => void> = {
  ArrowLeft: () => orbite.rotateLeft(-0.12),
  ArrowRight: () => orbite.rotateLeft(0.12),
  ArrowUp: () => orbite.rotateUp(0.08),
  ArrowDown: () => orbite.rotateUp(-0.08),
  '+': () => orbite.dollyIn(0.9),
  '-': () => orbite.dollyOut(0.9),
};
renderer.domElement.addEventListener('keydown', (e) => {
  if (!TOUCHES[e.key] || e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl et + agrandit toujours la page
  e.preventDefault();
  TOUCHES[e.key]();
});

// La tête suit ta souris. Au doigt, ou en réalité augmentée, elle te regarde toi.
const HORIZON = new THREE.Vector3(-60, 8, -40);
let ailleurs = 0; // l'heure à laquelle elle cesse de regarder l'horizon
let souris: THREE.Vector2 | null = null;
addEventListener('pointermove', (e) => (souris = e.pointerType === 'mouse' && !calme ? surEcran(e) : null));
document.documentElement.addEventListener('mouseleave', () => (souris = null));
const regarde = new THREE.Vector3();
const vers = new THREE.Vector3();
function regarder() {
  if (performance.now() < ailleurs) return HORIZON;
  camera.getWorldPosition(regarde);
  if (!souris || ar) return regarde;
  vers.set(souris.x, souris.y, 0).unproject(camera).sub(regarde).normalize();
  return regarde.addScaledVector(vers, 0.6 * regarde.distanceTo(orbite.target));
}

// --- Voix ---

// Le code d'accès arrive dans le lien, après le #, puis disparaît de la barre d'adresse.
let code = new URLSearchParams(location.hash.slice(1)).get('code') ?? '';
try {
  code ||= sessionStorage.getItem('code') ?? '';
  if (code) sessionStorage.setItem('code', code);
} catch {} // stockage interdit par le navigateur : le code ne survit pas à un rechargement
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/** La conversation en direct : avec un code, ou sur la machine qui fait tourner la page. Pour les autres, les réponses enregistrées. */
const direct = Boolean(code) || local;
$('micro').hidden = !direct;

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
    ecrire('micro', { fermee: 'Parler', connexion: 'Connexion', ouverte: 'Couper le micro' }[etat]);
    interfaceDom.dataset.voix = etat;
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
let arPossible = false;
void arDisponible().then((oui) => (arPossible = oui));

const GUIDE = {
  cherche: 'Vise le sol ou une table, et bouge lentement.',
  sol: 'Touche l’écran pour poser le rover.',
  perdu: 'Ton téléphone a perdu ses repères. Vise l’endroit où était le rover.',
  pose: '',
  fin: '',
};

async function poser() {
  try {
    if (direct) await voix.ouvrir(); // le micro se demande avant : impossible une fois en AR
    else voix.preparer();
    ar = await entrerEnAR({
      renderer,
      scene,
      objet: rover.objet,
      dessus: interfaceDom,
      surToucher: toucher,
      surEtat(etat, avant) {
        const arrivee = etat === 'pose' && avant !== 'perdu';
        consigne(GUIDE[etat] || erreurVoix);
        rover.objet.userData.ar = etat !== 'fin';
        interfaceDom.dataset.vise = String(etat === 'cherche' || etat === 'sol');
        if (arrivee || etat === 'fin') rover.arriver(arrivee ? MAQUETTE : 1);
        if (arrivee) {
          ficheAuteur = false; // lue avant d'entrer, elle ne prend pas l'écran ici
          if (!erreurVoix) consigne(voix.etat === 'fermee' ? 'Choisis une phrase, ou touche une pièce.' : 'Dis « démonte-toi », ou touche une pièce.', 6);
          if (voix.etat === 'fermee') void voix.reciter(ARRIVEE);
          else saluer();
        }
        if (etat === 'fin') {
          ar = null;
          interfaceDom.dataset.mode = '3d';
          proposer();
          cadrer(true);
          $('ar').focus(); // le bouton « Quitter » vient de disparaître : au clavier, on repart d'ici
        }
        rafraichir();
      },
    });
    interfaceDom.dataset.mode = 'ar';
    proposer();
    $('quitter').focus();
  } catch (e) {
    // Un refus arrive ici sous le nom « NotSupportedError ». Sinon, la demande de micro a duré trop longtemps : le navigateur exige un nouveau toucher.
    consigne(`${(e as Error).name === 'NotSupportedError' ? 'La réalité augmentée ne s’est pas ouverte. Autorise-la pour ce site, puis touche' : 'Touche'} encore « Poser chez moi ».`);
  }
}

const android = /Android/.test(navigator.userAgent);
const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const lienApple = $<HTMLAnchorElement>('iphone');
/** L'iPhone n'ouvre pas la réalité augmentée aux pages, mais il pose une maquette avec son propre outil. Safari l'annonce, les autres non : on suit la liste de <model-viewer>. */
const outilApple = iphone && (lienApple.relList.supports('ar') || /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent));

function poserSurIphone() {
  lienApple.click();
  consigne('Le rover s’ouvre dans l’outil d’Apple. Si rien ne vient, ouvre cette page dans Safari.', 10);
}

/** Sans réalité augmentée ici : dit où elle marche. Sur un ordinateur, avec un code à scanner. */
async function expliquer() {
  $('poser-texte').textContent = insecable(
    local
      ? 'Cette page tourne sur ton ordinateur. Lance « npm run telephone » pour l’ouvrir sur ton téléphone.'
      : android
        ? 'Ouvre cette page dans Chrome. Si tu y es déjà, ton téléphone n’est pas compatible avec la réalité augmentée de Google (ARCore).'
        : iphone
          ? 'Ouvre cette page dans Safari : c’est lui qui pose le rover chez toi.'
          : 'Scanne ce code avec ton téléphone. Ouvre la page dans Chrome sur Android, dans Safari sur iPhone.',
  );
  if (!local && !android && !iphone) {
    const { renderSVG } = await import('uqr');
    $('qr').innerHTML = renderSVG(location.origin + location.pathname + (code && `#code=${code}`), { border: 0 });
  }
  $<HTMLDialogElement>('poser').showModal();
}

$('ar').onclick = () => (arPossible ? poser() : outilApple ? poserSurIphone() : expliquer());
$('fermer').onclick = () => $<HTMLDialogElement>('poser').close();
$('quitter').onclick = () => ar?.quitter();
$('replacer').onclick = () => ar?.replacer();
// Un bouton touché en AR ne doit pas toucher aussi le rover derrière lui.
for (const id of ['cartouche', 'repliques', 'sortie', 'diag']) $(id).addEventListener('beforexrselect', (e) => e.preventDefault());

// --- Boucle ---

const diag = new URLSearchParams(location.search).has('diag') ? $('diag') : null;
if (diag) {
  diag.hidden = false;
  diag.onclick = () => (diag.hidden = true); // un toucher le range, pour filmer
}
let avant = 0;
let images = 0;
let depuis = 0;

/** Faux quand cette image serait la même que la précédente : on ne la dessine pas, et le téléphone reste froid. */
let empreinte = 0;
function aChange() {
  const precedente = empreinte;
  empreinte = 0;
  const noter = (x: number) => void (empreinte = (Math.imul(empreinte, 31) + Math.round(x * 1e4)) | 0); // au dixième de millimètre
  camera.projectionMatrix.elements.forEach(noter);
  camera.matrixWorld.elements.forEach(noter);
  scene.traverseVisible((o) => {
    o.matrixWorld.elements.forEach(noter);
    const { material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (material) [material.opacity, material.emissiveIntensity ?? 0].forEach(noter);
  });
  return empreinte !== precedente;
}
// La carte graphique a tout oublié, souvent après un long passage en arrière-plan : on repart de zéro.
renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());

rafraichir();
await souffler();
await rover.prechauffer(renderer, scene, camera);
consigne('');
for (const commande of interfaceDom.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('button, select')) commande.disabled = false;

renderer.setAnimationLoop((t, image) => {
  const dt = Math.min((t - avant) / 1000, 0.05);
  avant = t;
  const k = 1 - 2 ** (-dt / 0.16);
  decor.visible = !image; // chez toi, le décor est le tien
  if (image && ar) {
    renderer.xr.updateCamera(camera);
    ar.image(image, camera);
  } else {
    cadre = rover.demonte ? DEMONTE : ENTIER;
    const { recul, monte } = viser(rover.montree !== null);
    camera.zoom += (distance / recul - camera.zoom) * k;
    decalage += (monte - decalage) * k;
    decaler();
    const montee = (cadre.vise - orbite.target.y) * k;
    orbite.target.y += montee;
    camera.position.y += montee;
    orbite.update();
    camera.updateMatrixWorld(); // sinon les repères ont une image de retard
  }

  rover.animer(dt, regarder(), voix.niveauRover);
  scene.updateMatrixWorld();
  reperes.suivre(camera, rover.objet.visible ? rover.aNommer.slice(0, Math.min(innerWidth < 600 ? 10 : 17, innerHeight / 38)) : [], k);
  $('micro').style.setProperty('--niveau', voix.niveauMicro.toFixed(2));
  if (image || aChange()) renderer.render(scene, camera);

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
