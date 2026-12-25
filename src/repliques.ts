// La conversation sans micro : des phrases à choisir, et les réponses du rover, enregistrées une fois avec sa voix.
// Après une retouche, `npm run enregistrer` refait les sons ; `npm run check` échoue tant qu'un son ne dit plus son texte.

export interface Replique {
  id: string;
  /** Ce que tu lui dis. Vide : il parle le premier. */
  question: string;
  reponse: string;
  /** Ce qu'il fait en répondant : le nom d'une action de main.ts, et ses réglages. */
  action?: [nom: string, args: Record<string, unknown>];
  /** Là où la phrase a un sens : sur Mars (la vue 3D) ou chez toi (la réalité augmentée). Absent : les deux. */
  lieu?: '3d' | 'ar';
  /** Un vrai son de la NASA, à la suite de sa voix : on n'y touche que le volume, en décibels. */
  son?: { adresse: string; secondes: number; volume: number };
}

export const REPLIQUES: Replique[] = [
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
    id: 'ou',
    question: 'Où es-tu ?',
    reponse: 'Dans le cratère Jezero. La photo derrière moi est de moi : je l’ai prise trois jours après mon arrivée.',
    action: ['regarder_mars', {}],
    lieu: '3d',
  },
  {
    id: 'oeil',
    question: 'C’est quoi, ton gros œil ?',
    reponse: 'Une caméra et un laser. À environ 7 mètres, j’analyse un point gros comme une pointe de crayon. Souris.',
    action: ['montrer_piece', { piece: 'supercam' }],
  },
  {
    id: 'laser',
    question: 'Fais-moi écouter ton laser.',
    reponse: 'Le vrai son, enregistré sur Mars : moi contre une roche. Elle a perdu.',
    action: ['montrer_piece', { piece: 'supercam' }],
    son: { adresse: 'https://www.nasa.gov/wp-content/uploads/2024/05/scam-mic-sol012-run001.wav', secondes: 6, volume: 24 },
  },
  {
    id: 'foreuse',
    question: 'Montre-moi ta foreuse.',
    reponse: 'Elle découpe des carottes de roche et laisse des trous de 27 millimètres. Dans ton salon, je me retiens.',
    action: ['montrer_piece', { piece: 'foreuse' }],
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
    reponse: 'J’emporte 43 tubes. Combien sont pleins ? Je n’ai pas le chiffre, et je n’invente rien.',
    action: ['demonter', { ouvert: false }],
  },
  {
    id: 'auteur',
    question: 'Qui t’a construit ?',
    reponse: 'Moi, la NASA. Cette page, un étudiant en informatique. Il cherche un stage, et lui, il répond aux messages.',
    action: ['presenter_auteur', {}],
  },
];

/** Dite une fois posé chez toi, en réalité augmentée. */
export const ARRIVEE: Replique = { id: 'arrivee', question: '', reponse: 'Bien arrivé. Chez toi, c’est plus petit que Mars.' };
