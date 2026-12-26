// Les 17 pièces du rover, racontées à trois profondeurs. Chaque fait a été lu sur le site de la NASA, ou de celui qui a construit la pièce.
// L'ordre compte : sur un téléphone, la vue éclatée ne nomme que les dix premières. L'anglais est dans anglais.ts.
import { PIECES_EN, ROVER_EN, SITES_EN } from './anglais.ts';
import { EN } from './langue.ts';

export type Niveau = 'simple' | 'precis' | 'expert';
/** Là où un fait est écrit : le nom du site, et la page. */
export type Source = [site: string, page: string];

const COMPOSANTS: Source = ['NASA, les composants', 'https://science.nasa.gov/mission/mars-2020-perseverance/rover-components/'];
const INSTRUMENTS: Source = ['NASA, les instruments', 'https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/'];
const DOSSIER: Source = ['JPL, le dossier du lancement', 'https://www.jpl.nasa.gov/news/press_kits/mars_2020/launch/mission/spacecraft/perseverance_rover/'];
const YEUX: Source = ['JPL, les caméras', 'https://www.jpl.nasa.gov/news/next-mars-rover-will-have-23-eyes/'];
const RETOMBEES: Source = ['NASA Spinoff', 'https://spinoff.nasa.gov/Mars-perseverance-spinoffs'];
const IRAP: Source = ['IRAP, Toulouse', 'https://www.irap.omp.eu/en/2020/03/france-on-mars-with-mars2020-the-american-rover/'];

export interface Piece {
  id: string;
  nom: string;
  /** Au niveau simple, sur les étiquettes : un mot que tout le monde connaît. */
  surnom?: string;
  /** Déplacement en vue éclatée, en mètres : x vers la gauche du rover, y vers le haut, z vers l'avant. */
  ecart: [number, number, number];
  /** Où pointe le repère, quand le centre de la pièce tombe dans le vide. */
  accroche?: [number, number, number];
  /** Pour quelqu'un qui n'y connaît rien. C'est le rover qui parle, et il le dit à voix haute. */
  simple: string;
  /** Le fait à retenir, avec ses chiffres. C'est aussi ce que raconte la voix en direct. */
  fait: string;
  /** Pour quelqu'un du métier. */
  expert: string;
  origine: string;
  /** Le même principe, ailleurs que sur Mars. Absent : aucune source sérieuse n'en parle. */
  terre?: string;
  /** Au jeu : comment il la demande, sans la nommer. Absent : on ne la demande pas, elle ne quitte pas sa place ou ne se voit pas. */
  indice?: string;
  sources: Source[];
}

const FRANCAISES: Piece[] = [
  {
    id: 'foreuse',
    nom: 'Foreuse',
    surnom: 'Perceuse',
    ecart: [0.4, 0.55, 1.1],
    simple: 'Ma perceuse. Elle tourne et tape dans la roche, pour en sortir un petit bâton de pierre. Un peu comme un vide-pomme.',
    fait: 'Une foreuse rotative à percussion. Elle découpe des carottes de roche et laisse des trous de 27 mm de diamètre.',
    expert: 'Un algorithme règle la rotation et la frappe à la place d’un opérateur. La carotte, 13 mm de diamètre sur 60 mm de long, entre directement dans un tube logé au centre du foret. Un carrousel, à l’avant du rover, range les forets de rechange.',
    origine: 'Mise au point au JPL, un centre de la NASA. Ses forets reprennent une technique de Honeybee, une société alors basée à New York.',
    terre: 'Honeybee en a aussi tiré des forets pour les géologues, à monter sur une perceuse ordinaire.',
    indice: 'Et pour finir : ce qui perce la roche.',
    sources: [COMPOSANTS, DOSSIER, RETOMBEES],
  },
  {
    id: 'supercam',
    nom: 'SuperCam',
    surnom: 'Œil laser',
    ecart: [-0.35, 1.7, 0.15],
    simple: 'Mon gros œil. Je tire au laser sur une roche, et sa lueur me dit de quoi elle est faite. Sans me déplacer.',
    fait: 'Une caméra, un laser et des spectromètres. SuperCam analyse, à environ 7 mètres, une zone de la taille d’une pointe de crayon.',
    expert: 'Un laser infrarouge, concentré sur moins d’un millimètre, chauffe la roche à environ 10 000 °C. Des spectromètres lisent la lumière du plasma. Un laser vert ajoute l’analyse Raman, jusqu’à 12 m. La tête pèse 5,6 kg.',
    origine: 'L’instrument est né à Los Alamos, un laboratoire américain. Sa tête, en haut du mât, vient de laboratoires français, avec le CNES, l’agence spatiale française.',
    terre: 'Des appareils tenus à la main analysent des métaux de la même façon, à base de cuivre ou d’aluminium.',
    indice: 'Ce qui tire au laser.',
    sources: [INSTRUMENTS, IRAP, ['CNES', 'https://cnes.fr/en/projects/supercam'], ['OSTI', 'https://www.osti.gov/servlets/purl/1427700']],
  },
  {
    id: 'roues',
    nom: 'Roues',
    ecart: [0, 0, 0],
    accroche: [-1.06, 0.26, 1.09],
    simple: 'Mes roues m’emmènent d’un rocher à l’autre. Leurs reliefs accrochent le sable et les cailloux, comme des semelles de randonnée.',
    fait: 'Six roues en aluminium, chacune avec son moteur. Elles font 52,5 cm de diamètre et portent 48 crampons. Les quatre roues d’angle se braquent aussi : le rover peut faire un tour complet sur place.',
    expert: 'Chaque roue est usinée dans un bloc d’aluminium, avec des rayons courbes en titane qui font ressort. Un tour sans patiner : 1,65 m. Vitesse maximale sur sol dur et plat : 152 m par heure, pour moins de 200 watts.',
    origine: 'Redessinées pour cette mission : plus grandes, plus étroites et plus épaisses que celles de Curiosity, le rover d’avant.',
    sources: [COMPOSANTS, ['JPL, les roues', 'https://www.jpl.nasa.gov/news/nasas-perseverance-mars-rover-gets-its-wheels-and-air-brakes/']],
  },
  {
    id: 'generateur',
    nom: 'Générateur nucléaire',
    surnom: 'Pile',
    ecart: [0, 0.55, -0.75],
    simple: 'Ma pile. Elle fait du courant avec la chaleur d’une matière radioactive. Sans elle, je m’éteins. Et rassure-toi : ici, ce n’est qu’une image.',
    fait: 'Il transforme en électricité la chaleur du plutonium 238 : environ 110 watts au lancement. Il pèse environ 45 kg et il est prévu pour durer 14 ans.',
    expert: 'Aucune pièce mobile : 768 thermocouples changent un écart de température en courant. Au lancement, environ 2 000 watts de chaleur donnaient 110 watts d’électricité, soit 6 % de rendement. La puissance baisse de quelques pour cent par an, et deux batteries absorbent les pics.',
    origine: 'Des laboratoires du département américain de l’Énergie ont fait le plein, le montage et les tests.',
    terre: 'Le même effet mesure la température d’un four, et commande un chauffe-eau.',
    indice: 'Ce qui me donne du courant.',
    sources: [
      COMPOSANTS,
      ['NASA, la fiche du générateur', 'https://science.nasa.gov/wp-content/uploads/2024/02/mmrtg-factsheet-updated-5-18-20-1.pdf'],
      ['Département de l’Énergie', 'https://www.energy.gov/ne/articles/nuclear-power-system-delivered-florida-nasas-perseverance-rover'],
      ['JPL, l’effet Seebeck', 'https://www.jpl.nasa.gov/news/spacecraft-nuclear-batteries-could-get-a-boost-from-new-materials'],
    ],
  },
  {
    id: 'bras',
    nom: 'Bras',
    ecart: [0.4, 0.4, 0.35],
    accroche: [0.46, 1.2, 2.16],
    simple: 'Mon bras plie comme le tien, avec une épaule, un coude et un poignet. Il porte mes outils jusqu’aux rochers.',
    fait: 'Un bras de 2,1 mètres avec cinq articulations motorisées : deux à l’épaule, le coude, le poignet et la tourelle.',
    expert: 'Au bout, une tourelle de 45 kg. Un capteur d’effort à six axes lui dit en temps réel s’il force, quand il perce la roche et quand il manipule les échantillons.',
    origine: 'Fourni par Motiv Space Systems, une entreprise de Pasadena, en Californie.',
    terre: 'En usine, des bras robotisés soudent, vissent et collent.',
    indice: 'Ce qui amène mes outils jusqu’au rocher.',
    sources: [
      COMPOSANTS,
      ['NASA, les fournisseurs', 'https://www.nasa.gov/wp-content/uploads/2021/01/mars_2020_mission_perseverance_rover.pdf'],
      ['Motiv', 'https://www.prnewswire.com/news-releases/motiv-technology-to-reach-mars-on-thursday-as-part-of-mars-2020-mission-301230735.html'],
      ['NIST', 'https://www.nist.gov/blogs/manufacturing-innovation-blog/high-mixlow-volume-manufacturers-are-sweet-spot-collaborative'],
    ],
  },
  {
    id: 'antennes',
    nom: 'Antennes',
    ecart: [0, 1.4, -0.3],
    accroche: [-0.5, 1.64, -1.08],
    simple: 'Ma radio. Je reçois de la Terre le travail du jour, et je renvoie ce que j’ai trouvé.',
    fait: 'Trois antennes. L’antenne UHF passe par les satellites en orbite autour de Mars, jusqu’à 2 mégabits par seconde. L’antenne à haut gain, hexagonale, parle directement à la Terre.',
    expert: 'L’antenne UHF travaille vers 400 MHz. Celle à haut gain, en bande X, mesure 30 cm et vise la Terre sans que le rover bouge : au moins 160 bits par seconde vers une antenne de 34 m. La troisième, à faible gain, sert surtout à recevoir : 10 bits par seconde ou plus.',
    origine: 'L’antenne qui vise la Terre, dite à haut gain, a été conçue et construite par Airbus, en Espagne.',
    terre: 'Un poste de radio capte lui aussi des ondes, puis les transforme en son.',
    indice: 'Ce qui parle à la Terre.',
    sources: [COMPOSANTS, ['Airbus', 'https://airbus.com/en/newsroom/press-releases/2021-02-airbus-space-technology-reaches-mars'], ['NASA, les ondes', 'https://science.nasa.gov/ems/05_radiowaves/']],
  },
  {
    id: 'corps',
    nom: 'Corps',
    ecart: [0, 0.8, 0],
    simple: 'Mon corps, c’est ma caisse. Il protège mon cerveau, un ordinateur, et lui évite d’avoir trop chaud ou trop froid, comme une glacière.',
    fait: 'Le corps garde au chaud l’ordinateur et l’électronique. Son nom technique est « warm electronics box ».',
    expert: 'Deux ordinateurs identiques, dont un de secours : processeur RAD 750 durci contre les radiations, jusqu’à 200 MHz, 256 Mo de mémoire vive, 2 Go de mémoire flash. Dans le ventre, un petit bras manipule les tubes à échantillons : il y en avait 43 au départ.',
    origine: 'Construit au JPL, un centre de la NASA en Californie, sur le modèle du rover Curiosity.',
    indice: 'Ce qui protège mon cerveau.',
    sources: [COMPOSANTS],
  },
  {
    id: 'suspension',
    nom: 'Suspension',
    ecart: [0, 0.4, 0],
    accroche: [-0.86, 0.78, 0.05],
    simple: 'Ma suspension garde mes six roues au sol, même sur les bosses. Je passe les pierres sans basculer, comme toi quand tu plies les genoux.',
    fait: 'Elle est conçue pour supporter une inclinaison de 45 degrés sans que le rover bascule. Les pilotes évitent quand même de dépasser 30 degrés.',
    expert: 'Suspension « rocker-bogie » : de chaque côté, un balancier porte la roue avant, et un bogie les deux autres. Un différentiel passif lie les deux côtés : quand l’un monte, l’autre descend. Le poids reste réparti sur les six roues.',
    origine: 'Héritée des rovers précédents. Rocky, un prototype du JPL des années 1990, la portait déjà.',
    terre: 'Ses jambes en titane sont formées par le même procédé que des cadres de VTT haut de gamme.',
    indice: 'On commence par le bas : ce qui tient mes roues.',
    sources: [
      COMPOSANTS,
      ['NASA, le différentiel', 'https://ntrs.nasa.gov/api/citations/20040084284/downloads/20040084284.pdf'],
      ['JPL, Rocky', 'https://www-robotics.jpl.nasa.gov/gallery/rocky-circa-1990/'],
    ],
  },
  {
    id: 'tourelle',
    nom: 'Tourelle',
    surnom: 'Main',
    ecart: [0.4, 0.55, 0.6],
    simple: 'Ma main. Comme un couteau suisse, elle réunit plusieurs outils : un pour percer, d’autres pour examiner la roche.',
    fait: 'La main du rover, au bout du bras. Elle porte la foreuse, PIXL, SHERLOC et WATSON.',
    expert: 'Elle pèse 45 kg, contre 30 pour celle de Curiosity : ses instruments et sa foreuse sont plus gros. Elle porte aussi un jet de gaz qui chasse la poussière, et un capteur qui sent le contact avec le sol.',
    origine: 'Elle fait partie du rover, construit au JPL, un centre de la NASA en Californie.',
    terre: 'En usine, un robot change d’outil au bout de son bras pour faire plusieurs travaux.',
    indice: 'Ce qui tient tous mes outils.',
    sources: [COMPOSANTS, DOSSIER, ['NIST', 'https://nvlpubs.nist.gov/nistpubs/ir/2012/NIST.IR.7844.pdf']],
  },
  {
    id: 'mastcamz',
    nom: 'Mastcam-Z',
    surnom: 'Yeux',
    ecart: [-0.35, 1.6, 0.6],
    accroche: [-0.66, 1.97, 0.8],
    simple: 'Mes deux yeux, avec un zoom, comme des jumelles. Je vois un rocher lointain en détail et en relief, sans rouler jusqu’à lui.',
    fait: 'Deux caméras avec zoom, à environ 2 mètres de haut. Elles prennent des photos en 3D, des panoramas et des vidéos.',
    expert: 'Focale de 26 à 110 mm, le premier zoom envoyé sur Mars. Capteurs de 1 600 × 1 200 pixels, écartés de 24,2 cm pour le relief, avec chacun une roue à 8 filtres. Environ 4 kg et 17 watts.',
    origine: 'Ces deux caméras ont été construites par Malin Space Science Systems, à San Diego. L’université d’État de l’Arizona les fait fonctionner.',
    terre: 'À la Bibliothèque du Congrès, photographier sous plusieurs couleurs de lumière fait réapparaître des mots effacés.',
    indice: 'Ce qui zoome sur les rochers, au loin.',
    sources: [
      INSTRUMENTS,
      ['Université d’État de l’Arizona', 'https://mastcamz.asu.edu/cameras/tech-specs'],
      ['Bibliothèque du Congrès', 'https://blogs.loc.gov/loc/2018/01/technology-at-the-library-long-hidden-text-is-uncovered-in-alexander-hamilton-letter/'],
    ],
  },
  {
    id: 'rimfax',
    nom: 'Radar RIMFAX',
    surnom: 'Radar',
    ecart: [0, 0, -0.75],
    simple: 'Mon radar. Il regarde sous le sol sans creuser, comme une échographie montre l’intérieur du corps.',
    fait: 'Un radar qui sonde le sous-sol pendant que le rover roule, à plus de 10 mètres de profondeur selon les matériaux.',
    expert: 'Des ondes de 150 à 1 200 MHz partent dans le sol, et le délai de l’écho révèle les couches. Un sondage tous les 10 cm, avec un détail vertical de 15 à 30 cm. Moins de 3 kg, 5 à 10 watts.',
    origine: 'Développé et fabriqué en Norvège par le FFI, l’institut de recherche de la défense.',
    terre: 'Le même genre de radar y étudie les roches, les nappes d’eau et la glace.',
    indice: 'Ce qui regarde sous le sol.',
    sources: [INSTRUMENTS, ['FFI, Norvège', 'https://ffi.no/en/news/rimfax-is-ffis-pioneer-on-mars'], ['FFI, le principe', 'https://www.ffi.no/en/news/rimfax-ground-penetrating-radar']],
  },
  {
    id: 'mat',
    nom: 'Mât',
    surnom: 'Cou',
    ecart: [-0.35, 1.2, 0.15],
    simple: 'Mon cou. Il porte mes yeux à la hauteur d’un adulte de grande taille, pour voir loin, et tout autour.',
    fait: 'Il porte SuperCam, les deux caméras Mastcam-Z et les deux caméras de navigation. Il donne au rover une vue à hauteur humaine.',
    expert: 'Sa tête pivote sur 360 degrés. Le 21 février 2021, un tour complet a donné le premier panorama de Mastcam-Z : c’est la photo du décor, sur cette page. En haut, la tête de SuperCam pèse à elle seule 5,6 kg.',
    origine: 'Il fait partie du rover, construit au JPL, un centre de la NASA en Californie.',
    terre: 'En Californie, des caméras qui pivotent sur 360 degrés guettent les feux de forêt.',
    indice: 'Ce qui porte ma tête, bien haut.',
    sources: [
      COMPOSANTS,
      ['JPL, le panorama', 'https://www.jpl.nasa.gov/news/nasas-perseverance-rover-gives-high-definition-panoramic-view-of-landing-site/'],
      ['ALERTCalifornia', 'https://alertcalifornia.org/'],
    ],
  },
  {
    id: 'pixl',
    nom: 'PIXL',
    surnom: 'Rayons X',
    ecart: [-0.1, 0.55, 0.7],
    simple: 'J’éclaire la pierre avec des rayons X, comme pour une radio à l’hôpital. Elle renvoie une lueur qui trahit de quoi elle est faite.',
    fait: 'PIXL éclaire la roche aux rayons X et photographie des détails aussi petits qu’un grain de sel.',
    expert: 'Par fluorescence X, il reconnaît plus de 20 éléments chimiques, en 10 secondes par point. Six petites jambes mécaniques déplacent sa tête pour dresser la carte d’une zone grande comme un timbre. La tête pèse 4,3 kg.',
    origine: 'L’instrument a été conçu et construit par le JPL, un centre de la NASA, avec l’université technique du Danemark.',
    terre: 'Dans les musées, la même technique aide à retrouver l’origine d’un tableau, ou à repérer un faux.',
    indice: 'Ce qui éclaire la pierre aux rayons X.',
    sources: [
      INSTRUMENTS,
      ['JPL, le dossier de l’atterrissage', 'https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/mission/science/'],
      ['Université du Danemark', 'https://www.dtu.dk/english/newsarchive/2025/09/dtu-researchers-are-closer-than-ever-to-proving-that-there-has-been-life-on-mars'],
      ['NASA, les rayons X', 'https://www.nasa.gov/solar-system/nasas-new-mars-rover-will-use-x-rays-to-hunt-fossils/'],
    ],
  },
  {
    id: 'sherloc',
    nom: 'SHERLOC et WATSON',
    surnom: 'Loupe',
    ecart: [0.85, 0.55, 0.65],
    simple: 'Ma loupe de détective. Un laser et une caméra cherchent, de tout près, les traces d’une vie très ancienne.',
    fait: 'SHERLOC cherche des molécules organiques et des minéraux qui pourraient trahir une vie microbienne passée. WATSON, sa caméra couleur, fait les gros plans.',
    expert: 'Un laser ultraviolet à 248,6 nm vise une tache d’environ 0,1 mm. Un seul spectrographe lit à la fois la fluorescence et l’effet Raman. Un capot s’est bloqué en 2024 : depuis, la mise au point se fait en bougeant le bras.',
    origine: 'Le laser, SHERLOC, vient du JPL, un centre de la NASA. La caméra, WATSON, de Malin Space Science Systems, à San Diego.',
    terre: 'Des appareils portables du même genre aident les secours à identifier une drogue ou un explosif sans détruire l’échantillon.',
    indice: 'Ce qui cherche des traces de vie, de tout près.',
    sources: [
      INSTRUMENTS,
      ['NASA, l’instrument', 'https://ntrs.nasa.gov/citations/20210026490'],
      ['NASA, la panne de 2024', 'https://www.nasa.gov/missions/mars-2020-perseverance/detective-work-enables-perseverance-team-to-revive-sherloc-instrument/'],
      ['JPL, le détective', 'https://www.jpl.nasa.gov/news/the-detective-aboard-nasas-perseverance-rover/'],
      ['DHS', 'https://www.dhs.gov/sites/default/files/publications/Raman-SUM_1012-508.pdf'],
    ],
  },
  {
    id: 'navcams',
    nom: 'Caméras de navigation',
    surnom: 'Caméras de route',
    ecart: [-0.35, 1.6, 1],
    accroche: [-0.77, 1.97, 0.78],
    simple: 'Deux yeux perchés, qui voient le relief comme les tiens. Grâce à eux, je choisis mon chemin, souvent tout seul.',
    fait: 'Deux caméras couleur pour se repérer. Elles voient un objet de la taille d’une balle de golf à 25 mètres.',
    expert: 'Images en couleur de 20 mégapixels, contre 1 mégapixel en noir et blanc sur les rovers d’avant. Un champ de 96 degrés, et deux objectifs écartés de 42 cm : de quoi dresser une carte du terrain en 3D.',
    origine: 'Développées au JPL, un centre de la NASA en Californie.',
    terre: 'Des véhicules robots repèrent les obstacles de la même façon, avec deux caméras.',
    indice: 'Ce qui me montre la route.',
    sources: [COMPOSANTS, YEUX, ['JPL, la conduite', 'https://www-robotics.jpl.nasa.gov/what-we-do/flight-projects/mars-2020-rover/m2020mobility/'], ['JPL, la vision stéréo', 'https://www-robotics.jpl.nasa.gov/media/documents/aero.pdf']],
  },
  {
    id: 'hazcams',
    nom: 'Caméras d’évitement',
    surnom: 'Caméras anti-chocs',
    ecart: [0, 0.4, 0.3],
    accroche: [-0.14, 0.74, 0.97],
    simple: 'Mes yeux près du sol, devant et derrière. Comme toi quand tu regardes où tu mets les pieds.',
    fait: 'Six caméras, quatre à l’avant et deux à l’arrière, pour repérer les gros rochers, les tranchées et les dunes.',
    expert: 'Même boîtier que les caméras de navigation, avec un autre objectif. À l’avant, deux paires, dont une seule sert à la fois. Elles guident aussi le bras, et permettent d’inspecter les roues.',
    origine: 'Développées au JPL, comme les caméras de navigation.',
    terre: 'La caméra de recul d’une voiture montre, elle aussi, ce que le conducteur verrait mal.',
    indice: 'Ce qui m’évite de cogner un rocher.',
    sources: [
      COMPOSANTS,
      ['JPL, les caméras vues de près', 'https://microdevices.jpl.nasa.gov/interactivepdfs/pdf/2021%20MDL%20AR_Web_Ready_tags.pdf'],
      ['Règle américaine sur les caméras de recul', 'https://www.govinfo.gov/content/pkg/FR-2014-04-07/pdf/2014-07469.pdf'],
    ],
  },
  {
    id: 'microphones',
    nom: 'Microphone',
    surnom: 'Oreille',
    ecart: [-0.35, 1.95, 0.4],
    simple: 'Mon oreille. Au bruit du laser sur une roche, les scientifiques devinent si elle est dure ou tendre. Comme toi quand tu toques sur un mur.',
    fait: 'Le rover a deux microphones. Celui de SuperCam enregistre les claquements du laser, le vent et les bruits du rover. L’autre était là pour l’atterrissage.',
    expert: 'Celui de SuperCam pèse 30 grammes, au bout d’une perche de 15 mm, et écoute jusqu’à 3,5 minutes d’affilée. Sur Mars, le son file à environ 240 m par seconde, contre 340 sur Terre, et les aigus s’éteignent très vite.',
    origine: 'Le micro de SuperCam, l’œil laser, a été conçu à Toulouse, à l’ISAE-SUPAERO, une école d’ingénieurs.',
    terre: 'Des inspecteurs tapotent une pièce d’avion et écoutent : un son sourd trahit un vide.',
    sources: [
      COMPOSANTS,
      ['CNES', 'https://cnes.fr/en/projects/supercam'],
      ['IRAP, les premiers sons', 'https://www.irap.omp.eu/en/2022/04/perseverance-collects-the-first-martian-sounds/'],
      ['FAA', 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_43-214A.pdf'],
    ],
  },
];

/** En anglais, seuls les mots changent. */
const nommerSites = (sources: Source[]) => sources.map(([site, page]): Source => [SITES_EN[site] ?? site, page]);
export const PIECES = EN ? FRANCAISES.map((p) => ({ ...p, ...PIECES_EN[p.id], sources: nommerSites(p.sources) })) : FRANCAISES;

/** Pièces qui bougent ensemble : la tête en haut du mât, la main au bout du bras. */
export const TETE = ['supercam', 'mastcamz', 'navcams', 'microphones'];
export const MAIN = ['tourelle', 'foreuse', 'pixl', 'sherloc'];

const PERSEVERANCE = {
  nom: 'Perseverance',
  simple: 'Je cherche les traces d’une vie très ancienne, au fond d’un lac disparu depuis longtemps.',
  fait: '3 m de long, 2,7 m de large, 2,2 m de haut, 1 025 kg. Arrivé sur Mars le 18 février 2021.',
  expert: 'Le cinquième rover de la NASA sur Mars. Il a roulé 45,22 km au 11 octobre 2026 : un record sur un autre monde.',
  sources: [COMPOSANTS, DOSSIER, ['NASA, le record', 'https://science.nasa.gov/blog/tracks-along-the-longest-drive-on-another-world/']] as Source[],
};
export const ROVER = EN ? { ...PERSEVERANCE, ...ROVER_EN, sources: nommerSites(PERSEVERANCE.sources) } : PERSEVERANCE;

/** Le mot à écrire sur l'étiquette et en tête de fiche. */
export const nommer = (piece: { nom: string; surnom?: string }, niveau: Niveau) => (niveau === 'simple' && piece.surnom) || piece.nom;
