// Les 17 pièces du rover : leur nom, leur place en vue éclatée, et un fait lu sur le site de la NASA.
// L'ordre compte : sur un téléphone, la vue éclatée ne nomme que les dix premières.

const COMPOSANTS = 'https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/';
const INSTRUMENTS = 'https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/';

export interface Piece {
  id: string;
  nom: string;
  /** Déplacement en vue éclatée, en mètres : x vers la gauche du rover, y vers le haut, z vers l'avant. */
  ecart: [number, number, number];
  /** Où pointe le repère, quand le centre de la pièce tombe dans le vide. */
  accroche?: [number, number, number];
  fait: string;
  source: string;
}

export const PIECES: Piece[] = [
  {
    id: 'foreuse',
    nom: 'Foreuse',
    ecart: [0.4, 0.55, 1.1],
    fait: 'Une foreuse rotative à percussion. Elle découpe des carottes de roche et laisse des trous de 27 mm de diamètre.',
    source: COMPOSANTS,
  },
  {
    id: 'supercam',
    nom: 'SuperCam',
    ecart: [-0.35, 1.7, 0.15],
    fait: 'Une caméra, un laser et des spectromètres. SuperCam analyse, à environ 7 mètres, une zone de la taille d’une pointe de crayon.',
    source: INSTRUMENTS,
  },
  {
    id: 'roues',
    nom: 'Roues',
    ecart: [0, 0, 0],
    accroche: [-1.06, 0.26, 1.09],
    fait: 'Six roues en aluminium, chacune avec son moteur. Elles font 52,5 cm de diamètre et portent 48 crampons. Les quatre roues d’angle pivotent sur 360 degrés.',
    source: COMPOSANTS,
  },
  {
    id: 'generateur',
    nom: 'Générateur nucléaire',
    ecart: [0, 0.55, -0.75],
    fait: 'Il transforme en électricité la chaleur du plutonium 238 : environ 110 watts au lancement. Il pèse environ 45 kg et il est prévu pour durer 14 ans.',
    source: COMPOSANTS,
  },
  {
    id: 'bras',
    nom: 'Bras',
    ecart: [0.4, 0.4, 0.35],
    accroche: [0.46, 1.2, 2.16],
    fait: 'Un bras de 2,1 mètres avec cinq articulations motorisées : deux à l’épaule, le coude, le poignet et la tourelle.',
    source: COMPOSANTS,
  },
  {
    id: 'antennes',
    nom: 'Antennes',
    ecart: [0, 1.4, -0.3],
    accroche: [-0.5, 1.64, -1.08],
    fait: 'Trois antennes. L’antenne UHF passe par les satellites en orbite autour de Mars, jusqu’à 2 mégabits par seconde. L’antenne à haut gain, hexagonale, parle directement à la Terre.',
    source: COMPOSANTS,
  },
  {
    id: 'corps',
    nom: 'Corps',
    ecart: [0, 0.8, 0],
    fait: 'Le corps garde au chaud l’ordinateur et l’électronique. Son nom technique est « warm electronics box ».',
    source: COMPOSANTS,
  },
  {
    id: 'suspension',
    nom: 'Suspension',
    ecart: [0, 0.4, 0],
    accroche: [-0.86, 0.78, 0.05],
    fait: 'Elle est conçue pour supporter une inclinaison de 45 degrés sans que le rover bascule. Les pilotes évitent quand même de dépasser 30 degrés.',
    source: COMPOSANTS,
  },
  {
    id: 'tourelle',
    nom: 'Tourelle',
    ecart: [0.4, 0.55, 0.6],
    fait: 'La main du rover, au bout du bras. Elle porte la foreuse, PIXL, SHERLOC et WATSON.',
    source: COMPOSANTS,
  },
  {
    id: 'mastcamz',
    nom: 'Mastcam-Z',
    ecart: [-0.35, 1.6, 0.6],
    accroche: [-0.66, 1.97, 0.8],
    fait: 'Deux caméras avec zoom, à environ 2 mètres de haut. Elles prennent des photos en 3D, des panoramas et des vidéos.',
    source: INSTRUMENTS,
  },
  {
    id: 'rimfax',
    nom: 'Radar RIMFAX',
    ecart: [0, 0, -0.75],
    fait: 'Un radar qui sonde le sous-sol pendant que le rover roule, à plus de 10 mètres de profondeur selon les matériaux.',
    source: INSTRUMENTS,
  },
  {
    id: 'mat',
    nom: 'Mât',
    ecart: [-0.35, 1.2, 0.15],
    fait: 'Il porte SuperCam, les deux caméras Mastcam-Z et les deux caméras de navigation. Il donne au rover une vue à hauteur humaine.',
    source: COMPOSANTS,
  },
  {
    id: 'pixl',
    nom: 'PIXL',
    ecart: [-0.1, 0.55, 0.7],
    fait: 'PIXL éclaire la roche aux rayons X et photographie des détails aussi petits qu’un grain de sel.',
    source: INSTRUMENTS,
  },
  {
    id: 'sherloc',
    nom: 'SHERLOC et WATSON',
    ecart: [0.85, 0.55, 0.65],
    fait: 'SHERLOC cherche des molécules organiques et des minéraux qui pourraient trahir une vie microbienne passée. WATSON, sa caméra couleur, fait les gros plans.',
    source: INSTRUMENTS,
  },
  {
    id: 'navcams',
    nom: 'Caméras de navigation',
    ecart: [-0.35, 1.6, 1],
    accroche: [-0.77, 1.97, 0.78],
    fait: 'Deux caméras couleur pour se repérer. Elles voient un objet de la taille d’une balle de golf à 25 mètres.',
    source: COMPOSANTS,
  },
  {
    id: 'hazcams',
    nom: 'Caméras d’évitement',
    ecart: [0, 0.4, 0.3],
    accroche: [-0.14, 0.74, 0.97],
    fait: 'Six caméras, quatre à l’avant et deux à l’arrière, pour repérer les gros rochers, les tranchées et les dunes.',
    source: COMPOSANTS,
  },
  {
    id: 'microphones',
    nom: 'Microphone',
    ecart: [-0.35, 1.95, 0.4],
    fait: 'Le rover a deux microphones. Celui de SuperCam enregistre les claquements du laser, le vent et les bruits du rover. L’autre était là pour l’atterrissage.',
    source: COMPOSANTS,
  },
];

/** Pièces qui bougent ensemble : la tête en haut du mât, la main au bout du bras. */
export const TETE = ['supercam', 'mastcamz', 'navcams', 'microphones'];
export const MAIN = ['tourelle', 'foreuse', 'pixl', 'sherloc'];

export const ROVER = {
  nom: 'Perseverance',
  fait: '3 m de long, 2,7 m de large, 2,2 m de haut, 1 025 kg. Arrivé sur Mars le 18 février 2021.',
  source: COMPOSANTS,
};
