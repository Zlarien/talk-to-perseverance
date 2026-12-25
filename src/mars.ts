// L'heure qu'il est sur Mars, et sa distance, calculées dans la page : aucune requête, aucune actualité.
// Heure : la formule de l'horloge Mars24 de la NASA (Allison et McEwen, 2000). Positions : les éléments approchés du JPL, valables de 1800 à 2050.

const JOUR = 86_400_000; // en millisecondes
const J2000 = 2451545 - 2440587.5; // en jours, compté depuis 1970
const LONGITUDE = 77.45; // du cratère Jezero, en degrés est
const UA = 149_597_870.7; // en kilomètres
const LUMIERE = 299_792.458; // en kilomètres par seconde
const RAD = Math.PI / 180;

/** Les jours martiens écoulés depuis une origine lointaine, à l'heure de Jezero. */
function jours(date: number) {
  const tt = date / JOUR - J2000 + 69.184 / 86_400;
  return (tt - 4.5) / 1.0274912517 + 44_796 - 0.0009626 + LONGITUDE / 360;
}
const ARRIVEE = Math.floor(jours(Date.UTC(2021, 1, 18, 20, 55)));

/** Le « sol » (jour martien depuis l'arrivée du rover) et les minutes passées depuis minuit, là-bas. */
export function heureDeMars(date: number) {
  const total = jours(date);
  return { sol: Math.floor(total) - ARRIVEE, minutes: (total % 1) * 1440 };
}

// Demi-grand axe, excentricité, inclinaison, longitude moyenne, longitude du périhélie, nœud ; puis ce que chacun gagne en un siècle.
const TERRE = [
  [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
  [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
];
const MARS = [
  [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
  [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
];

function position([depart, derive]: number[][], siecles: number) {
  const [a, e, i, l, perihelie, noeud] = depart.map((x, k) => x + derive[k] * siecles);
  const moyenne = (l - perihelie) * RAD;
  let excentrique = moyenne;
  for (let k = 0; k < 8; k++) excentrique = moyenne + e * Math.sin(excentrique); // équation de Kepler : 8 tours suffisent, l'orbite est presque ronde
  const x = a * (Math.cos(excentrique) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(excentrique);
  const [w, n, k] = [(perihelie - noeud) * RAD, noeud * RAD, i * RAD];
  const u = x * Math.cos(w) - y * Math.sin(w);
  const v = x * Math.sin(w) + y * Math.cos(w);
  return [u * Math.cos(n) - v * Math.sin(n) * Math.cos(k), u * Math.sin(n) + v * Math.cos(n) * Math.cos(k), v * Math.sin(k)];
}

/** De la Terre à Mars, en kilomètres. */
export function distance(date: number) {
  const siecles = (date / JOUR - J2000) / 36_525;
  const [terre, mars] = [TERRE, MARS].map((planete) => position(planete, siecles));
  return UA * Math.hypot(...terre.map((x, k) => x - mars[k]));
}

/** Le temps qu'un signal met pour y aller, en secondes. */
export const trajet = (date: number) => distance(date) / LUMIERE;
