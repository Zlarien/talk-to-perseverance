import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { arDisponible, entrerEnAR } from './ar.ts';
import { creerDecor, creerReflets } from './decor.ts';
import { $, ecrire, insecable, memoire } from './dom.ts';
import { comprendre, creerEcoute } from './ecoute.ts';
import { duree } from './jeu.ts';
import { EN, t } from './langue.ts';
import { heureDeMars, trajet } from './mars.ts';
import { creerParcours } from './parcours.ts';
import { ACCUEIL } from './personnage.ts';
import { type Niveau, nommer, PIECES, ROVER } from './pieces.ts';
import { APARTES, ARRIVEE, DE_PIECE, REPLIQUES, type Replique } from './repliques.ts';
import { creerReperes } from './reperes.ts';
import { calme, chargerRover, MAQUETTE, souffler } from './rover.ts';
import './style.css';
import { creerVoix } from './voix.ts';

const interfaceDom = $('interface');

let effacement: ReturnType<typeof setTimeout> | undefined;
/** Un mot d'aide ou d'erreur. `duree` : en secondes, pour une aide qui laisse ensuite la place. */
function consigne(texte: string, duree = 0) {
  clearTimeout(effacement);
  $('consigne').textContent = insecable(texte);
  effacement = duree ? setTimeout(consigne, duree * 1000, '') : undefined;
}

// --- Phrases à choisir ---

interface Choix {
  id: string;
  question: string;
  lieu?: '3d' | 'ar';
  faire: () => void;
}

const dites = new Set<string>();
const CHOIX: Choix[] = [
  { id: 'jeu', question: t('Je te remonte.', 'I’ll rebuild you.'), faire: () => parcours.jouer() },
  { id: 'visite', question: t('Je n’y connais rien, explique.', 'I’m new to this. Explain.'), lieu: '3d', faire: () => void parcours.visiter() },
  ...REPLIQUES.map((r) => ({ ...r, faire: () => demander(r) })),
];
const phrases = CHOIX.map((choix) => {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.disabled = true;
  bouton.textContent = insecable(choix.question);
  bouton.onclick = () => {
    dites.add(choix.id);
    if (effacement) consigne(''); // l'aide passagère a servi
    choix.faire();
    proposer();
    if (bouton.hidden && !interfaceDom.dataset.panneau) enAvant?.focus({ preventScroll: true }); // « Démonte-toi » s'efface : au clavier, on passe à la suivante
  };
  bouton.onfocus = () => {
    if (bouton.matches(':focus-visible')) bouton.scrollIntoView({ inline: 'center', block: 'nearest' }); // au clavier, elle resterait à moitié hors de l'écran
  };
  return { ...choix, bouton };
});
$('repliques').append(...phrases.map((p) => p.bouton));

/** Tu lui poses une question de la liste, au doigt ou à la voix. `question` : avec tes mots à toi. */
function demander(replique: Replique, question = replique.question) {
  const improvise = voix.etat === 'ouverte' && !replique.son; // en direct, c'est lui qui répond et qui agit ; un vrai son ne s'improvise pas
  if (improvise) voix.dire(question, true);
  else void voix.reciter(replique, { question });
  if (replique.action && (!improvise || ['auteur', 'message'].includes(replique.id))) agir(...replique.action);
}

let enAvant: HTMLElement | undefined;
/** Met en avant la première phrase que tu n'as pas encore dite. Démonté, il se remonte ; entier, il se démonte. */
function proposer() {
  const { mode, demonte } = interfaceDom.dataset;
  for (const p of phrases) {
    const aSaPlace = p.id === 'jeu' ? demonte === 'true' : p.id !== 'demonte' || demonte !== 'true';
    p.bouton.hidden = !aSaPlace || Boolean(p.lieu && p.lieu !== mode);
  }
  const suivante = phrases.find((p) => !p.bouton.hidden && !dites.has(p.id))?.bouton;
  for (const p of phrases) p.bouton.className = p.bouton === suivante ? 'suivante' : dites.has(p.id) ? 'dite' : '';
  if (dites.size && suivante !== enAvant) suivante?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calme ? 'auto' : 'smooth' });
  enAvant = suivante;
}
proposer();

// --- Scène ---

function ouvrirRendu() {
  try {
    return new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('scene'), alpha: true, antialias: true });
  } catch (e) {
    consigne(t('Ton navigateur n’affiche pas la 3D. Essaie avec Chrome, Edge, Firefox ou Safari, à jour.', 'Your browser can’t show 3D. Try an up-to-date Chrome, Edge, Firefox or Safari.'));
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

/** Entier, puis démonté : la hauteur à viser, et la place qu'il prend à l'écran autour de ce point, en mètres.
 *  `avance` : de combien le bras dépasse d'un seul côté. `cede` : la part du cartouche qu'il évite ; entier, il peut passer derrière, démonté, chaque pièce reste sous le doigt. */
const ENTIER = { vise: 1.15, dessus: 1.2, dessous: 1.7, cote: 2.2, avance: 0, cede: 0.34 };
const DEMONTE = { vise: 1.85, dessus: 2.8, dessous: 3, cote: 3.25, avance: 0.3, cede: 0.5 };
let cadre = ENTIER;
let distance = 0; // du rover à l'œil, avant que tu ne zoomes
let decalage = 0; // de combien l'image monte, en pixels
let glisse = 0; // et de combien elle va vers la gauche

/** Ce que l'interface laisse libre, en pixels : du titre à `bas`, ou à `parle` quand un sous-titre est affiché. `droite` : la place du cartouche, s'il est sur le côté. */
const libre = { haut: 0, bas: 0, parle: 0, droite: 0 };
function mesurer() {
  const { left } = $('cartouche').getBoundingClientRect();
  libre.haut = Math.max(12, document.querySelector('header')!.getBoundingClientRect().bottom); // une marge quand le titre s'efface
  ({ top: libre.parle, bottom: libre.bas } = $('sous-titres').getBoundingClientRect());
  libre.droite = left > innerWidth / 3 ? innerWidth - left : 0;
}
const vigie = new ResizeObserver(mesurer);
for (const id of ['sous-titres', 'repliques', 'cartouche']) vigie.observe($(id));

/** Le zoom et la hauteur d'image qui font tenir le rover, ou la pièce montrée, dans cette place. */
function viser(piece: boolean) {
  const { innerWidth: l, innerHeight: h } = window;
  const place = Math.max(libre.bas - libre.haut, h / 4); // un texte très agrandi peut tout prendre : le rover garde un quart de l'écran
  const metre = Math.min(place / (cadre.dessus + cadre.dessous), (l - 2 * cadre.cede * libre.droite) / (2 * cadre.cote)); // en pixels
  const dessus = piece ? 0.22 * Math.min(l, h) : cadre.dessus * metre; // une pièce garde la même taille sur tous les écrans
  const dessous = piece ? dessus : cadre.dessous * metre;
  const axe = Math.max(libre.haut + dessus, (libre.haut + libre.parle + dessus - dessous) / 2); // jamais le haut sous le titre ou hors de l'écran
  const gauche = cadre.cede * libre.droite + (piece ? 0 : cadre.avance * metre);
  return { recul: h / 2 / metre / Math.tan(THREE.MathUtils.degToRad(16)), monte: h / 2 - axe, gauche };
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
    ({ recul: distance, monte: decalage, gauche: glisse } = viser(false));
    orbite.target.set(0, cadre.vise, 0);
    camera.position.set(-0.62, 0.09, 0.8).normalize().multiplyScalar(distance).add(orbite.target);
    orbite.minDistance = 2.5;
    orbite.maxDistance = distance * 1.8;
    orbite.update();
  }
  decaler();
  renderer.render(scene, camera);
}
const decaler = () => camera.setViewOffset(innerWidth, innerHeight, glisse, decalage, innerWidth, innerHeight);
cadrer(true);
const ELAN = calme ? 0 : 1.1; // radians : l'image tourne vers le rover pendant qu'il s'assemble
camera.position.sub(orbite.target).applyAxisAngle(camera.up, ELAN).add(orbite.target);
orbite.update();
renderer.render(scene, camera);
addEventListener('resize', () => cadrer());

const CHARGEMENT = t('Chargement du rover', 'Loading the rover');
consigne(CHARGEMENT);
const [decor, rover] = await Promise.all([
  creerDecor().then((mars) => {
    scene.add(mars);
    renderer.render(scene, camera); // Mars d'abord : le rover s'assemble dessus
    return mars;
  }),
  chargerRover((ratio) => consigne(CHARGEMENT + (ratio ? `, ${Math.round(ratio * 100)}${t(' %', '%')}` : ''))),
]).catch((e) => {
  consigne(
    t(
      'Le rover n’a pas pu se charger. Vérifie ta connexion et recharge la page, ou ouvre-la dans Chrome ou Safari.',
      'The rover could not load. Check your connection and reload the page, or open it in Chrome or Safari.',
    ),
  );
  throw e;
});

await souffler();
scene.add(rover.objet);
const NIVEAUX: Record<string, 'simple' | 'fait' | 'expert'> = { simple: 'simple', precis: 'fait', expert: 'expert' };
let niveau: Niveau = (memoire.lire('niveau') ?? '') in NIVEAUX ? (memoire.lire('niveau') as Niveau) : 'simple';
const reperes = await creerReperes(rover.pieces, niveau);
scene.add(reperes.groupe);

// --- Actions : les mêmes pour la voix, les phrases et les boutons ---

const enAR = () => interfaceDom.dataset.mode === 'ar';
let ficheAuteur = false;
let avecFiche = true; // la visite montre une pièce sans ouvrir sa fiche
let message = 0; // l'heure à laquelle ton message est parti vers la Terre
let touchee = false; // tu sais qu'une pièce se touche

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
  envoyer_message() {
    rover.demonter(rover.demonte); // range la pièce : une fiche ouverte cache le compte à rebours
    message = Date.now();
    consigne(t('Pour de faux, mais au vrai rythme.', 'Just pretend, but at the real speed.'), 9);
    relever();
    return { etat: 'le compte à rebours est affiché' };
  },
  presenter_auteur() {
    rover.demonter(false);
    return { etat: 'la fiche de l’auteur est affichée' };
  },
};

function agir(nom: string, args: Record<string, unknown>, fiche = true) {
  orbite.autoRotate = false; // le tour d'honneur s'arrête dès que tu passes à autre chose
  const resultat = actions[nom]?.(args) ?? { erreur: 'Action inconnue.' };
  ficheAuteur = nom === 'presenter_auteur';
  avecFiche = fiche;
  if (fiche && nom === 'demonter' && args.ouvert && !touchee) consigne(innerWidth < 600 ? t('Touche une pièce.', 'Tap a part.') : t('Touche une pièce : il te dit à quoi elle sert.', 'Pick a part: it tells you what it’s for.'), 8);
  touchee ||= rover.montree !== null || nom === 'demonter';
  if (nom !== 'regarder_mars') ailleurs = 0;
  rafraichir();
  return resultat;
}

function rafraichir() {
  const piece = PIECES.find((p) => p.id === rover.montree);
  const sujet = piece ?? ROVER;
  interfaceDom.dataset.fiche = ficheAuteur ? 'auteur' : (avecFiche && rover.montree) || '';
  interfaceDom.dataset.demonte = String(rover.demonte);
  interfaceDom.dataset.niveau = niveau;
  $('fiche-piece').hidden = ficheAuteur;
  $('fiche-auteur').hidden = !ficheAuteur;
  $('fiche-piece').ariaLive = voix.raconte ? 'off' : 'polite'; // le lecteur d'écran lit la fiche, sauf quand le rover la raconte
  ecrire('nom', nommer(sujet, niveau));
  ecrire('fait', sujet[NIVEAUX[niveau]]);
  $('savoir').hidden = !piece;
  ecrire('origine', piece?.origine ?? '');
  ecrire('terre', piece?.terre ?? '');
  $('sur-terre').hidden = !piece?.terre;
  if ($('credit').dataset.de !== sujet.nom) {
    $('credit').dataset.de = sujet.nom;
    const liens = sujet.sources.map(([textContent, href]) => Object.assign(document.createElement('a'), { textContent, href, target: '_blank', rel: 'noopener' }));
    $('credit').replaceChildren(t('Lu sur : ', 'From: '), ...liens.flatMap((lien, i) => (i ? [t('\u00a0; ', '; '), lien] : [lien])));
  }
  $<HTMLSelectElement>('choix').value = rover.montree ?? '';
  if (ficheAuteur) ecrire('demonter', t('Fermer la fiche', 'Close the card'));
  else if (rover.montree) ecrire('demonter', t('Ranger la pièce', 'Put it back'));
  else ecrire('demonter', rover.demonte ? t('Remonter', 'Reassemble') : t('Démonter', 'Take apart'));
  ecrire('taille', rover.echelle === 1 ? t('Maquette', 'Model size') : t('Taille réelle', 'Full size'));
  ecrire('echelle', `${t('Échelle', 'Scale')} ${rover.echelle === 1 ? '1:1' : '1:7'}`);
  $('micro').hidden = !direct && (!ecoute || enAR()); // en réalité augmentée, l'écoute du navigateur n'est pas prouvée
  proposer();
  mesurer(); // le titre a pu s'effacer
}

/** Au niveau débutant, c'est lui qui lit la fiche de la pièce. En direct, il la raconte déjà. */
function lire(piece: string) {
  if (niveau === 'simple' && voix.etat === 'fermee') void voix.reciter(DE_PIECE[piece], { muet: true });
}

/** Un geste à l'écran, pas une phrase : le rover cesse de raconter autre chose. */
function geste(nom: string, args: Record<string, unknown>) {
  voix.couper();
  if (nom === 'montrer_piece') lire(args.piece as string);
  agir(nom, args);
}

for (const bouton of document.querySelectorAll<HTMLInputElement>('#niveaux input')) {
  bouton.checked = bouton.value === niveau;
  bouton.onchange = () => {
    niveau = bouton.value as Niveau;
    memoire.ecrire('niveau', niveau);
    reperes.nommer(niveau);
    nommerChoix();
    voix.couper();
    if (rover.montree) lire(rover.montree);
    rafraichir();
  };
}

function nommerChoix() {
  $('choix').replaceChildren($<HTMLSelectElement>('choix').options[0], ...PIECES.map((p) => new Option(nommer(p, niveau), p.id)));
}
nommerChoix();
$('choix').onchange = () => {
  const { value } = $<HTMLSelectElement>('choix');
  if (parcours.enJeu) return; // « Répondre » s'en charge
  if (value) geste('montrer_piece', { piece: value });
  else geste('demonter', { ouvert: false });
};
$('choisir').onsubmit = (e) => {
  e.preventDefault();
  const { value } = $<HTMLSelectElement>('choix');
  if (value && parcours.enJeu) parcours.essayer([value]);
};
$('demonter').onclick = () => geste('demonter', { ouvert: rover.montree || ficheAuteur ? rover.demonte : !rover.demonte });
$('taille').onclick = () => geste('changer_taille', { taille: rover.echelle === 1 ? 'table' : 'reelle' });
$('qui').onclick = () => geste('presenter_auteur', {});

/** `marge` : ce qu'on pardonne à un doigt, en pixels. */
function toucher(rayon: THREE.Raycaster, marge = 28) {
  const etiquettes = reperes.toucher(rayon, camera, marge);
  const pixel = 2 / (camera.projectionMatrix.elements[5] * innerHeight); // vu à un mètre
  const touchees = etiquettes.map((e) => e.id);
  if (!etiquettes.some((e) => e.plaque)) touchees.push(...rover.toucher(rayon, marge * pixel));
  if (parcours.enJeu) return parcours.essayer(touchees);
  const [piece] = touchees;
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
  toucher(rayon, e.pointerType === 'mouse' ? 0 : 28);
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
/** La conversation en direct, en français seulement : avec un code, ou sur la machine qui fait tourner la page. Pour les autres, les réponses enregistrées. */
const direct = !EN && (Boolean(code) || local);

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
  surRecit: () => ecoute?.oublier(),
  surTexte: (qui, texte) => void ($(`texte-${qui}`).textContent = insecable(texte)),
  surEtat(etat, message) {
    ecrire('micro', { fermee: t('Parler', 'Talk'), connexion: 'Connexion', ouverte: 'Couper le micro' }[etat]);
    interfaceDom.dataset.voix = etat;
    erreurVoix = message ?? '';
    if (message) consigne(message);
    else if (!enAR()) consigne(etat === 'connexion' ? 'Autorise le micro si ton navigateur le demande.' : '');
    if (etat === 'fermee') salue = false;
    saluer();
  },
});

const parcours = creerParcours({
  voix,
  rover,
  agir: (nom, args) => void agir(nom, args, false),
  nom: (id) => nommer(PIECES.find((p) => p.id === id)!, niveau),
  poser: () => $('ar').click(),
  feter() {
    if (calme || enAR()) return;
    orbite.autoRotate = true;
    setTimeout(() => (orbite.autoRotate = false), 5000);
  },
});
orbite.autoRotateSpeed = 12; // un tour en cinq secondes
orbite.addEventListener('start', () => (orbite.autoRotate = false)); // tu reprends la main

/** Pour tout le monde : le navigateur écrit ce que tu dis, la page y cherche une question qu'elle connaît. */
const ecoute = direct
  ? null
  : creerEcoute({
      surTexte(texte, fini) {
        $('texte-toi').textContent = insecable(texte);
        if (fini) repondre(texte);
      },
      surEtat(actif, erreur) {
        ecrire('micro', actif ? t('J’écoute', 'Listening') : t('Parler', 'Talk'));
        interfaceDom.dataset.ecoute = String(actif);
        if (!erreur) return;
        $('texte-toi').textContent = ''; // le début de phrase qu'il avait écrit
        consigne(erreur, 9);
      },
    });

let incompris = 0;
function repondre(question: string) {
  const [genre, id] = comprendre(question) ?? ['dit', `incompris-${(incompris++ % 2) + 1}`];
  const replique = REPLIQUES.find((r) => r.id === id);
  if (genre === 'piece') {
    void voix.reciter(DE_PIECE[id], { question });
    agir('montrer_piece', { piece: id });
  } else if (id === 'visite') void parcours.visiter();
  else if (id === 'jeu') parcours.jouer();
  else if (id === 'remonter') geste('demonter', { ouvert: false });
  else if (id === 'stop') voix.couper();
  else if (replique) demander(replique, question);
  else void voix.reciter(APARTES.find((a) => a.id === id)!, { question });
}

$('micro').onclick = () => {
  if (!ecoute) return voix.etat === 'fermee' ? voix.ouvrir() : voix.fermer();
  if (ecoute.active) return ecoute.arreter();
  const texte = t(
    'Ton navigateur va demander le micro. Il écrit ce que tu dis, souvent en passant par Google ou Apple. Cette page ne garde rien.',
    'Your browser will ask for the microphone. It writes down what you say, often through Google or Apple. This page keeps nothing.',
  );
  prevenir('micro', t('Parle au rover', 'Talk to the rover'), texte, () => {
    voix.couper(); // sinon il s'entendrait lui-même
    voix.preparer('auto'); // dans la foulée du toucher : plus tard, Safari refuse le son de la réponse
    ecoute.ecouter();
  });
};

// --- Réalité augmentée ---

let ar: Awaited<ReturnType<typeof entrerEnAR>> | null = null;
let arPossible = false;
void arDisponible().then((oui) => (arPossible = oui));

const GUIDE = {
  cherche: t('Vise le sol ou une table, et bouge lentement.', 'Point at the floor or a table, and move slowly.'),
  sol: t('Touche l’écran pour poser le rover.', 'Tap the screen to place the rover.'),
  perdu: t('Ton téléphone a perdu ses repères. Vise l’endroit où était le rover.', 'Your phone has lost track. Point at the spot where the rover was.'),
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
        const arrivee = etat === 'pose' && avant !== 'perdu' && !parcours.enJeu; // « Replacer » en pleine partie ne fait que déplacer le rover
        consigne(GUIDE[etat] || erreurVoix);
        rover.objet.userData.ar = etat !== 'fin';
        interfaceDom.dataset.vise = String(etat === 'cherche' || etat === 'sol');
        if (arrivee || etat === 'fin') {
          parcours.fermer();
          rover.arriver(arrivee ? MAQUETTE : 1);
        }
        if (arrivee) {
          ficheAuteur = false; // lue avant d'entrer, elle ne prend pas l'écran ici
          if (!erreurVoix) consigne(voix.etat === 'fermee' ? t('Choisis une phrase, ou touche une pièce.', 'Pick a line, or tap a part.') : 'Dis « démonte-toi », ou touche une pièce.', 6);
          if (voix.etat === 'fermee') void voix.reciter(ARRIVEE);
          else saluer();
        }
        if (etat === 'fin') {
          ar = null;
          voix.couper(); // « Chez toi, je… » n'a plus de sens sur Mars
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
    const refus = (e as Error).name === 'NotSupportedError';
    consigne(
      refus
        ? t('La réalité augmentée ne s’est pas ouverte. Autorise-la pour ce site, puis touche encore « Poser chez moi ».', 'Augmented reality did not open. Allow it for this site, then tap “View in room” again.')
        : t('Touche encore « Poser chez moi ».', 'Tap “View in room” again.'),
    );
  }
}

const POSER = t('Pose le rover chez toi', 'Put the rover in your room');
const android = /Android/.test(navigator.userAgent);
const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const lienApple = $<HTMLAnchorElement>('iphone');
/** L'iPhone n'ouvre pas la réalité augmentée aux pages, mais il pose une maquette avec son propre outil. Safari l'annonce, les autres non : on suit la liste de <model-viewer>. */
const outilApple = iphone && (lienApple.relList.supports('ar') || /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent));

function poserSurIphone() {
  lienApple.click();
  consigne(t('Le rover s’ouvre dans l’outil d’Apple. Si rien ne vient, ouvre cette page dans Safari.', 'The rover opens in Apple’s viewer. If nothing shows up, open this page in Safari.'), 10);
}

/** La fenêtre par-dessus la page. `faire` : ce que lance son second bouton. */
function ouvrirFenetre(titre: string, texte: string, faire?: () => void, bouton = t('C’est parti', 'Let’s go')) {
  ecrire('poser-titre', titre);
  ecrire('poser-texte', texte);
  $('qr').replaceChildren();
  $('ouvrir').hidden = !faire;
  $('ouvrir').textContent = bouton;
  $('ouvrir').onclick = () => {
    $<HTMLDialogElement>('poser').close();
    faire?.();
  };
  $<HTMLDialogElement>('poser').showModal();
}

/** La première fois, on dit ce qui va se passer : une page qui demande la caméra ou le micro, ça inquiète. */
function prevenir(cle: string, titre: string, texte: string, faire: () => void) {
  if (memoire.lire(cle)) return faire();
  ouvrirFenetre(titre, texte, () => {
    memoire.ecrire(cle, '1');
    faire();
  });
}

/** Sans réalité augmentée ici : dit où elle marche. Sur un ordinateur, avec un code à scanner. Sur un téléphone, avec l'adresse à copier : LinkedIn, par exemple, ouvre les liens dans un navigateur à lui. */
async function expliquer() {
  const telephone = !local && (android || iphone);
  const uqr = !local && !telephone && (await import('uqr'));
  const cible = android ? 'Chrome' : 'Safari';
  const copier = () =>
    void navigator.clipboard.writeText(location.href).then(
      () => consigne(t(`L’adresse est copiée. Colle-la dans ${cible}.`, `Address copied. Paste it into ${cible}.`), 10),
      () => consigne(t(`Dans ${cible}, écris ${location.host}`, `In ${cible}, type ${location.host}/en`), 30),
    );
  ouvrirFenetre(
    POSER,
    local
      ? t('Cette page tourne sur ton ordinateur. Lance « npm run telephone » pour l’ouvrir sur ton téléphone.', 'This page runs on your computer. Run “npm run telephone” to open it on your phone.')
      : android
        ? t('Ouvre cette page dans Chrome. Si tu y es déjà, ton téléphone n’est pas compatible avec la réalité augmentée de Google (ARCore).', 'Open this page in Chrome. If you’re already there, your phone doesn’t support Google’s augmented reality (ARCore).')
        : iphone
          ? t('Ouvre cette page dans Safari : c’est lui qui pose le rover chez toi.', 'Open this page in Safari: that’s what puts the rover in your room.')
          : t('Scanne ce code avec ton téléphone. Ouvre la page dans Chrome sur Android, dans Safari sur iPhone.', 'Scan this code with your phone. Open the page in Chrome on Android, in Safari on iPhone.'),
    telephone ? copier : undefined,
    t('Copier l’adresse', 'Copy the address'),
  );
  if (uqr) $('qr').innerHTML = uqr.renderSVG(location.origin + location.pathname + (code && `#code=${code}`), { border: 0 });
}

$('ar').onclick = () => {
  if (arPossible)
    prevenir(
      'prevenu',
      POSER,
      t(
        'Pour voir le rover dans ta pièce, ton téléphone va demander la caméra : elle sert à trouver le sol. Cette page ne reçoit aucune image. C’est gratuit, sans compte. Google peut proposer d’installer son outil de réalité augmentée : c’est lui qui repère le sol, tu peux accepter.',
        'To show the rover in your room, your phone will ask for the camera: that’s how it finds the floor. This page receives no images. It’s free, no account needed. Google may offer to install its augmented reality tool: it’s the one that finds the floor, so you can accept.',
      ),
      poser,
    );
  else if (outilApple)
    prevenir(
      'prevenu',
      POSER,
      t(
        'L’outil d’Apple va s’ouvrir et poser une maquette de 39 cm chez toi. Elle ne parle pas et ne se démonte pas : pour ça, reviens sur cette page.',
        'Apple’s viewer will open and put a 39 cm model in your room. It doesn’t talk or come apart: for that, come back to this page.',
      ),
      poserSurIphone,
    );
  else void expliquer();
};
$('fermer').onclick = () => $<HTMLDialogElement>('poser').close();
$('quitter').onclick = () => ar?.quitter();
$('replacer').onclick = () => ar?.replacer();
// Un bouton touché en AR ne doit pas toucher aussi le rover derrière lui.
for (const id of ['cartouche', 'repliques', 'sortie', 'diag']) $(id).addEventListener('beforexrselect', (e) => e.preventDefault());

// --- Mars, en ce moment ---

function relever() {
  const maintenant = Date.now();
  const { sol, minutes } = heureDeMars(maintenant);
  const reste = message ? message / 1000 + trajet(message) - maintenant / 1000 : 0; // en secondes
  if (message && reste <= 0) {
    message = 0;
    consigne(t('La lumière vient d’arriver sur Terre. Ton message aurait mis ce temps-là.', 'The light just reached Earth. Your message would have taken that long.'), 9);
  }
  interfaceDom.dataset.envoi = String(message > 0); // téléphone couché : ces cases ne se montrent que pour ça
  ecrire('sol', sol.toLocaleString(t('fr-FR', 'en-US')));
  ecrire('heure', [minutes / 60, minutes % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'));
  ecrire('trajet-titre', message ? t('Arrivée dans', 'Arrives in') : t('Un message y met', 'A message takes'));
  ecrire('trajet', duree(Math.round(message ? reste : trajet(maintenant))));
}
relever();
setInterval(relever, 1000);

// --- Boucle ---

const diag = location.search.includes('diag') ? $('diag') : null;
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
orbite.rotateLeft(ELAN);

// Un défi reçu : ?defi=41, un nombre de secondes et rien d'autre.
const params = new URLSearchParams(location.search);
const [defi] = params.get('defi')?.match(/^[1-9]\d{0,3}$/) ?? [];
if (defi) parcours.relever(Number(defi), params.has('dur'));

renderer.setAnimationLoop((t, image) => {
  const dt = Math.min((t - avant) / 1000, 0.05);
  avant = t;
  const k = calme ? 1 : 1 - 2 ** (-dt / 0.16); // mouvement réduit : l'image se cadre d'un coup, sans glisser
  decor.visible = !image; // chez toi, le décor est le tien
  if (image && ar) {
    renderer.xr.updateCamera(camera);
    ar.image(image, camera);
  } else {
    cadre = rover.demonte ? DEMONTE : ENTIER;
    const { recul, monte, gauche } = viser(rover.montree !== null);
    camera.zoom += (distance / recul - camera.zoom) * k;
    decalage += (monte - decalage) * k;
    glisse += (gauche - glisse) * k;
    decaler();
    const montee = (cadre.vise - orbite.target.y) * k;
    orbite.target.y += montee;
    camera.position.y += montee;
    orbite.update(dt);
    camera.updateMatrixWorld(); // sinon les repères ont une image de retard
  }

  parcours.animer();
  rover.animer(dt, regarder(), voix.niveauRover);
  scene.updateMatrixWorld();
  const aNommer = !rover.objet.visible ? [] : parcours.enJeu ? parcours.aNommer : rover.aNommer.slice(0, Math.min(innerWidth < 600 ? 10 : 17, innerHeight / 38));
  reperes.suivre(camera, aNommer, k, libre.droite);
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
