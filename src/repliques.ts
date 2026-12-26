// Tout ce que le rover dit sans micro : enregistré une fois, avec sa voix, dans public/voix/<id>.mp3, et en anglais dans public/voix/en/.
// Après une retouche, `npm run enregistrer` refait les sons (en anglais : `npm run enregistrer en`) ; `npm run check` échoue tant qu'un son ne dit plus son texte.
import { DITS_EN } from './anglais.ts';
import { EN, t } from './langue.ts';
import { PIECES } from './pieces.ts';

export const DOSSIER = t('voix', 'voix/en');

/** Une phrase du rover. */
export interface Dit {
  id: string;
  reponse: string;
  /** Un vrai son de la NASA, à la suite de sa voix : on n'y touche que le volume, en décibels. */
  son?: { adresse: string; secondes: number; volume: number };
  /** Là où c'est écrit, quand la phrase affirme quelque chose que les fiches des pièces ne disent pas. */
  source?: string;
}

/** Une question, et sa réponse. */
export interface Replique extends Dit {
  question: string;
  /** Ce qu'il fait en répondant : le nom d'une action de main.ts, et ses réglages. */
  action?: [nom: string, args: Record<string, unknown>];
  /** Là où la phrase a un sens : sur Mars (la vue 3D) ou chez toi (la réalité augmentée). Absent : les deux. */
  lieu?: '3d' | 'ar';
}

const MISSION = 'https://science.nasa.gov/mission/mars-2020-perseverance/';
const COMPOSANTS = `${MISSION}rover-components/`;

/** Dans la langue de la page : les mêmes actions et les mêmes sources, avec d'autres mots. */
const traduire = <T extends Dit>(dits: T[]): T[] => (EN ? dits.map((d) => ({ ...d, ...DITS_EN[d.id] })) : dits);

export const REPLIQUES = traduire<Replique>([
  {
    id: 'demonte',
    question: 'Démonte-toi.',
    reponse: 'Voilà, dix-sept morceaux. Retiens bien l’ordre : c’est toi qui me remontes.',
    action: ['demonter', { ouvert: true }],
  },
  {
    id: 'taille',
    question: 'Mets-toi à taille réelle.',
    reponse: 'Voilà : 3 mètres de long. Recule un peu, ou pousse la table.',
    action: ['changer_taille', { taille: 'reelle' }],
    lieu: 'ar',
  },
  {
    id: 'laser',
    question: 'Fais-moi écouter ton laser.',
    reponse: 'Le vrai son, enregistré sur Mars : moi contre une roche. Elle a perdu.',
    action: ['montrer_piece', { piece: 'supercam' }],
    son: { adresse: 'https://www.nasa.gov/wp-content/uploads/2024/05/scam-mic-sol012-run001.wav', secondes: 6, volume: 24 },
    source: 'https://www.nasa.gov/sounds-from-beyond/',
  },
  {
    id: 'vie',
    question: 'Tu as trouvé de la vie ?',
    reponse: 'Des indices dans une roche, rien de prouvé. La NASA veut plus de données, et moi, je n’invente rien.',
    action: ['montrer_piece', { piece: 'sherloc' }],
    source: MISSION,
  },
  {
    id: 'ou',
    question: 'Où es-tu ?',
    reponse: 'Dans le cratère Jezero. La photo derrière moi est de moi : je l’ai prise trois jours après mon arrivée.',
    action: ['regarder_mars', {}],
    lieu: '3d',
    source: 'https://www.jpl.nasa.gov/news/nasas-perseverance-rover-gives-high-definition-panoramic-view-of-landing-site/',
  },
  {
    id: 'oeil',
    question: 'C’est quoi, ton gros œil ?',
    reponse: 'Une caméra et un laser. À environ 7 mètres, j’analyse un point gros comme une pointe de crayon. Souris.',
    action: ['montrer_piece', { piece: 'supercam' }],
  },
  {
    id: 'message',
    question: 'Envoie un message à la Terre.',
    reponse: 'C’est parti, à la vitesse de la lumière. En bas, tu vois le temps qu’il lui reste.',
    action: ['envoyer_message', {}],
    lieu: '3d',
  },
  {
    id: 'foreuse',
    question: 'Montre-moi ta foreuse.',
    reponse: 'Elle découpe des carottes de roche et laisse des trous de 27 millimètres. Dans ton salon, je me retiens.',
    action: ['montrer_piece', { piece: 'foreuse' }],
  },
  {
    id: 'vitesse',
    question: 'Tu roules vite ?',
    reponse: '152 mètres en une heure, au mieux. À pied, tu fais pareil en deux minutes.',
    action: ['montrer_piece', { piece: 'roues' }],
    source: COMPOSANTS,
  },
  {
    id: 'energie',
    question: 'D’où vient ton énergie ?',
    reponse: 'De la chaleur du plutonium 238. Mon générateur est prévu pour tenir 14 ans. Et ton téléphone ?',
    action: ['montrer_piece', { piece: 'generateur' }],
  },
  {
    id: 'echantillons',
    question: 'Combien d’échantillons as-tu ?',
    reponse: 'Trente, au dernier compte de la NASA. Il me reste huit tubes libres. Tu as un beau caillou ?',
    action: ['montrer_piece', { piece: 'corps' }],
    source: `${MISSION}mars-rock-samples/`,
  },
  {
    id: 'auteur',
    question: 'Qui t’a construit ?',
    reponse: 'Moi, la NASA. Cette page, un étudiant en informatique. Il cherche un stage, et lui, il répond aux messages.',
    action: ['presenter_auteur', {}],
  },
]);

/** « Explique-moi tout » : une minute pour quelqu'un qui n'y connaît rien. Une question à la fois, sans un mot savant. */
export const VISITE = traduire<Replique>([
  {
    id: 'visite-rover',
    question: 'C’est quoi, un rover ?',
    reponse: 'Un robot à roues, gros comme une voiture. La NASA m’a envoyé sur Mars, et une équipe me commande depuis la Terre.',
    action: ['demonter', { ouvert: false }],
    source: COMPOSANTS,
  },
  {
    id: 'visite-mars',
    question: 'Pourquoi sur Mars ?',
    reponse: 'Parce qu’ici, il y a très longtemps, il y avait un lac. Une vie minuscule y a peut-être existé. Je cherche ses traces.',
    action: ['regarder_mars', {}],
    source: MISSION,
  },
  {
    id: 'visite-robot',
    question: 'Pourquoi un robot, et pas quelqu’un ?',
    reponse: 'Si je casse, personne n’est blessé. Et je n’ai besoin ni de manger, ni de dormir, ni de rentrer.',
    action: ['demonter', { ouvert: false }],
    source: 'https://spaceplace.nasa.gov/space-robots/en/',
  },
  {
    id: 'visite-journee',
    question: 'Tu fais quoi de tes journées ?',
    reponse: 'Mes yeux repèrent un caillou, mon bras s’en approche, et ma perceuse en garde un petit bout dans un tube.',
    action: ['montrer_piece', { piece: 'tourelle' }],
    source: COMPOSANTS,
  },
  {
    id: 'visite-conduite',
    question: 'On te conduit avec une manette ?',
    reponse: 'Non : Mars est si loin que l’ordre arriverait des minutes trop tard. On m’envoie le plan, et je contourne les rochers tout seul.',
    action: ['montrer_piece', { piece: 'antennes' }],
    source: 'https://www.nasa.gov/solar-system/nasas-self-driving-perseverance-mars-rover-takes-the-wheel/',
  },
  {
    id: 'visite-demonter',
    question: 'Pourquoi te démonter ?',
    reponse: 'Parce que fermé, je suis une grosse boîte. Ouvert, tu vois chaque pièce, et tu la touches pour savoir à quoi elle sert.',
    action: ['demonter', { ouvert: true }],
  },
  {
    id: 'visite-salon',
    question: 'Pourquoi te poser chez moi ?',
    reponse: 'Parce qu’une photo ne dit pas ma taille. Ton téléphone filme ton sol, et me dessine dessus. C’est ça, la réalité augmentée.',
    action: ['demonter', { ouvert: false }],
  },
  {
    id: 'visite-usine',
    question: 'Et dans une entreprise, ça sert à quoi ?',
    reponse: 'À connaître une machine avant d’y toucher : où est la pièce, à quoi elle sert, comment on la remonte. Sans rien casser.',
    action: ['demonter', { ouvert: true }],
  },
]);

/** Ce qu'il répond quand tu lui parles pour de vrai, et qu'aucune phrase de la page ne correspond. */
export const APARTES = traduire<Dit>([
  { id: 'bonjour', reponse: 'Bonjour. Ici Mars. Pose-moi une question, ou démonte-moi.' },
  { id: 'merci', reponse: 'De rien. C’est calme, ici. Ça me fait de la visite.' },
  { id: 'blague', reponse: 'Je cherche de la vie depuis des années. Et c’est toi qui me trouves.' },
  { id: 'grand', reponse: '3 mètres de long, et plus d’une tonne. Pose-moi chez toi, tu verras.' },
  { id: 'incompris-1', reponse: 'Ça, je ne l’ai pas en mémoire. Choisis une phrase, ou demande-moi une pièce.' },
  { id: 'incompris-2', reponse: 'Je n’ai pas compris. Sur Mars, la réception est mauvaise.' },
]);

/** ARRIVEE : une fois posé chez toi, en réalité augmentée. GAGNE : le jeu est fini, il remercie, puis il lâche un secret, un nouveau à chaque victoire. */
export const [ARRIVEE, GAGNE] = traduire<Dit>([
  { id: 'arrivee', reponse: 'Bien arrivé. Chez toi, c’est plus petit que Mars.' },
  { id: 'gagne', reponse: 'Tout est à sa place. Si je tombe en panne, je t’appelle.' },
]);
export const SECRETS = traduire<Dit & { source: string }>([
  {
    id: 'secret-parachute',
    reponse: 'Un secret : mon parachute portait un message codé, en zéros et en uns. Il disait : ose de grandes choses.',
    source: 'https://science.nasa.gov/resource/mars-decoder-ring/',
  },
  {
    id: 'secret-noms',
    reponse: 'Un secret : je transporte près de onze millions de noms, gravés sur trois puces grandes comme un ongle.',
    source: 'https://www.nasa.gov/solar-system/10-9-million-names-now-aboard-nasas-perseverance-mars-rover/',
  },
  {
    id: 'secret-astronautes',
    reponse: 'Un secret : je porte un message pour les astronautes qui viendront. Il commence par : sommes-nous seuls ?',
    source: 'https://mastcamz.asu.edu/where-science-meets-art-the-mastcam-z-calibration-target',
  },
  {
    id: 'secret-detective',
    reponse: 'Un secret : l’adresse de Sherlock Holmes est gravée sur une de mes plaques de réglage.',
    source: 'https://www.jpl.nasa.gov/images/pia24261-sherlocs-calibration-target-aboard-the-perseverance-mars-rover/',
  },
  {
    id: 'secret-famille',
    reponse: 'Un secret : je roule avec une photo de famille. Une plaque montre les rovers venus avant moi.',
    source: 'https://science.nasa.gov/resource/rover-evolution-plate-artwork',
  },
]);

/** Au niveau simple, il lit la fiche de la pièce que tu touches. */
export const DE_PIECE: Record<string, Dit> = Object.fromEntries(PIECES.map((p) => [p.id, { id: `piece-${p.id}`, reponse: p.simple }]));
/** Au jeu, il dit à quoi sert la pièce qu'il attend. */
export const INDICE: Record<string, Dit> = Object.fromEntries(PIECES.filter((p) => p.indice).map((p) => [p.id, { id: `indice-${p.id}`, reponse: p.indice! }]));

/** Tout ce qui s'enregistre. */
export const DITS: Dit[] = [...REPLIQUES, ...VISITE, ...APARTES, ARRIVEE, GAGNE, ...SECRETS, ...Object.values(DE_PIECE), ...Object.values(INDICE)];
