// npm run check : l'heure de Mars et sa distance, comparées à de vraies photos du rover et aux calculs du JPL.
import assert from 'node:assert/strict';
import { distance, heureDeMars, trajet } from '../src/mars.ts';

// Photos brutes de Perseverance : heure terrestre, jour martien et heure locale, tels que la NASA les publie (mars.nasa.gov/rss/api).
const PHOTOS = [
  ['2021-02-18T20:44:29.175Z', 0, '15:53:58'],
  ['2021-02-19T19:39:10.331Z', 1, '14:11:53'],
  ['2023-12-12T21:58:53.772Z', 1000, '05:37:53'],
  ['2025-05-09T19:59:03.447Z', 1500, '09:37:47'],
  ['2026-01-21T13:40:39.992Z', 1750, '06:27:44'],
];
let ecartHeure = 0;
for (const [terre, sol, mars] of PHOTOS) {
  const calcul = heureDeMars(Date.parse(terre));
  const [h, m, s] = mars.split(':').map(Number);
  assert.equal(calcul.sol, sol, terre);
  ecartHeure = Math.max(ecartHeure, Math.abs(calcul.minutes - (h * 60 + m + s / 60)));
}

// Horizons, le calculateur du JPL (ssd.jpl.nasa.gov/horizons) : distance en unités astronomiques, trajet de la lumière en minutes.
const HORIZONS = [
  ['2026-12-25', 0.97068316706484, 8.07292573],
  ['2027-02-24', 0.67971722013278, 5.65303574],
  ['2027-06-26', 1.52919778828801, 12.7179502],
  ['2027-12-26', 2.28709343750699, 19.02117611],
  ['2028-04-26', 2.40944043759621, 20.03870508],
  ['2028-10-26', 1.84065213942108, 15.30823705],
];
let ecartTrajet = 0;
for (const [jour, ua, minutes] of HORIZONS) {
  const date = Date.parse(jour);
  assert.ok(Math.abs(distance(date) / 149_597_870.7 / ua - 1) < 0.001, `${jour} : distance`);
  ecartTrajet = Math.max(ecartTrajet, Math.abs(trajet(date) - minutes * 60));
}
console.log(`écarts : ${(ecartHeure * 60).toFixed(0)} s sur l'heure, ${ecartTrajet.toFixed(2)} s sur le trajet`);
assert.ok(ecartHeure < 1, 'plus d’une minute d’écart sur l’heure');
assert.ok(ecartTrajet < 1, 'plus d’une seconde d’écart sur le trajet du signal');

console.log(`Mars : sol et heure justes sur ${PHOTOS.length} photos du rover, distance juste sur ${HORIZONS.length} dates du JPL.`);
