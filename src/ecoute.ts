// « Parler », pour tout le monde : le navigateur écrit ce que tu dis, et la page cherche quoi répondre. Ni clé, ni serveur à nous.
// L'intelligence est modeste, et c'est voulu : une phrase qu'elle ne reconnaît pas est avouée, jamais devinée.

import { REGLES_EN } from './anglais.ts';
import { EN, t } from './langue.ts';

/** Ce que tu veux : une phrase du rover, une pièce, ou une commande de la page. */
export type Compris = ['dit' | 'piece' | 'faire', string];

const aplatir = (texte: string) =>
  texte
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// L'ordre compte : la première règle qui reconnaît la phrase l'emporte.
const FRANCAISES: [RegExp, ...Compris][] = [
  [/\b(jeu|jouer|joue|jouons|defi)\b|\bje (te|vais te|veux te) (remonte|reconstrui)|on te remonte/, 'faire', 'jeu'],
  [/\b(stop|arrete|tais toi|chut|silence)/, 'faire', 'stop'],
  [/remonte|referme|rassemble|range|recolle|remets toi/, 'faire', 'remonter'],
  [/demont|ouvre toi|eclat|en (mille )?(morceaux|pieces)|deshabille|tes pieces/, 'dit', 'demonte'],
  [/explique|connais rien|comprends rien|visite|depuis le debut|un rover|(qui|quoi) (es tu|tu es|t es)|tu es (qui|quoi)|perseverance c est|presente toi/, 'faire', 'visite'],
  [/qui t a|t a (construit|fabrique|cree|fait)|createur|auteur|developpeur|stage|etudiant/, 'dit', 'auteur'],
  [/laser|pew|tire/, 'dit', 'laser'],
  [/\bvies?\b|vivant|extra ?terrestre|alien|martiens?\b|microbe|bacterie/, 'dit', 'vie'],
  [/gros oeil|supercam|super cam/, 'dit', 'oeil'],
  [/foreuse|perceuse|perce|foret/, 'dit', 'foreuse'],
  [/message|signal|appelle la terre|telephone maison/, 'dit', 'message'],
  [/energie|batterie|\bpile\b|courant|electri|plutonium|nucleaire|recharge|generateur/, 'dit', 'energie'],
  [/echantillon|cailloux?\b|tubes?\b|roches?\b|pierres?\b/, 'dit', 'echantillons'],
  [/\brayons? x\b|pixl|pixel/, 'piece', 'pixl'],
  [/radar|rimfax|sous le sol|sous terre/, 'piece', 'rimfax'],
  [/loupe|sherlo|watson|detective/, 'piece', 'sherloc'],
  [/anti ?chocs?|evitement|hazcam/, 'piece', 'hazcams'],
  [/camera/, 'piece', 'navcams'],
  [/\byeux\b|zoom|mastcam|mast cam|photo/, 'piece', 'mastcamz'],
  [/suspension|jambes?|amortisseur/, 'piece', 'suspension'],
  [/tourelle|\bmains?\b|outils?/, 'piece', 'tourelle'],
  [/\bbras\b/, 'piece', 'bras'],
  [/antenne|radio|parles? a la terre/, 'piece', 'antennes'],
  [/\bcou\b|\bmat\b|\btete\b/, 'piece', 'mat'],
  [/oreille|micro|entends/, 'piece', 'microphones'],
  [/cerveau|ordinateur|\bcorps\b|ventre/, 'piece', 'corps'],
  [/vite|vitesse|roules?\b|avances?\b|kilometre|conduire/, 'dit', 'vitesse'],
  [/\broues?\b|pneu/, 'piece', 'roues'],
  [/taille|grand|gros|pese|poids|lourd|mesures?/, 'dit', 'grand'],
  [/\bou\b|jezero|cratere|mars/, 'dit', 'ou'],
  [/bonjour|salut|coucou|hello|bonsoir|\bhey?\b/, 'dit', 'bonjour'],
  [/merci|bravo|super|genial|au revoir|a bientot/, 'dit', 'merci'],
  [/blague|drole|rire|je t aime|marie/, 'dit', 'blague'],
];
const REGLES = EN ? REGLES_EN : FRANCAISES;

/** `null` : on n'a pas compris, et on le dit. */
export function comprendre(texte: string): Compris | null {
  const plat = aplatir(texte);
  const regle = REGLES.find(([forme]) => forme.test(plat));
  return regle ? [regle[1], regle[2]] : null;
}

// Ce que TypeScript ne connaît pas encore de cette partie du navigateur.
interface Resultat {
  isFinal: boolean;
  length: number;
  [i: number]: { transcript: string };
}
interface Reconnaissance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (e: { results: { length: number; [i: number]: Resultat } }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void;
  abort(): void;
}
type Constructeur = new () => Reconnaissance;

const REFUS: Record<string, string> = {
  'not-allowed': t('Micro refusé. Autorise-le à gauche de la barre d’adresse, ou choisis une phrase.', 'Microphone blocked. Allow it to the left of the address bar, or pick a line.'),
  'audio-capture': t('Aucun micro trouvé. Choisis une phrase, il te répond pareil.', 'No microphone found. Pick a line, it answers just the same.'),
  'no-speech': t('Je n’ai rien entendu. Touche « Parler », puis parle tout de suite.', 'I heard nothing. Tap “Talk”, then speak right away.'),
};

interface Options {
  /** Ce qui est écrit pour l'instant ; `fini` quand tu t'es tu. */
  surTexte: (texte: string, fini: boolean) => void;
  surEtat: (ecoute: boolean, message?: string) => void;
}

/** Rien si ce navigateur ne sait pas écrire ce qu'on dit : Firefox, par exemple. */
export function creerEcoute({ surTexte, surEtat }: Options) {
  const fenetre = window as unknown as Record<string, Constructeur | undefined>;
  const Moteur = fenetre.SpeechRecognition ?? fenetre.webkitSpeechRecognition;
  if (!Moteur) return null;
  let moteur: Reconnaissance | null = null;
  let oublie = false;

  return {
    get active() {
      return moteur !== null;
    },
    arreter: () => moteur?.abort(),
    /** Tu es passé à autre chose : il n'écoute plus, et ce qu'il a entendu ne compte pas. */
    oublier() {
      oublie = true;
      moteur?.abort();
    },
    ecouter() {
      oublie = false;
      const moi = (moteur = new Moteur());
      let dit = '';
      let message: string | undefined;
      moi.lang = t('fr-FR', 'en-US');
      moi.interimResults = true;
      moi.maxAlternatives = 3;
      moi.onresult = ({ results }) => {
        const dernier = results[results.length - 1];
        const essais = Array.from({ length: dernier.length }, (_, i) => dernier[i].transcript);
        dit = (dernier.isFinal && essais.find(comprendre)) || essais[0]; // la première version qui veut dire quelque chose
        surTexte(dit, false);
      };
      moi.onerror = ({ error }) => {
        if (error !== 'aborted') message = REFUS[error] ?? t('Ton navigateur n’a pas pu écrire ce que tu dis. Choisis une phrase, il te répond pareil.', 'Your browser could not write down what you said. Pick a line, it answers just the same.');
      };
      moi.onend = () => {
        if (moteur === moi) moteur = null;
        surEtat(false, message);
        if (dit && !message && !oublie) surTexte(dit, true);
      };
      moi.start();
      surEtat(true);
    },
  };
}
