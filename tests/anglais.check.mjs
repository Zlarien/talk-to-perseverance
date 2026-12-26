// npm run check : l'anglais dit tout ce que dit le français, avec les mêmes nombres, et ses pages ont la même structure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DITS_EN, PIECES_EN, ROVER_EN, SITES_EN } from '../src/anglais.ts';
import { PIECES, ROVER } from '../src/pieces.ts';
import { DITS } from '../src/repliques.ts';

/** « 1 025 » et « 1,025 », « 2,7 » et « 2.7 » : le même nombre, écrit de la même façon. */
const nombres = (texte, milliers, virgule) =>
  (texte.replace(new RegExp(`(?<=\\d)${milliers}(?=\\d{3}(?!\\d))`, 'g'), '').match(new RegExp(`\\d+(${virgule}\\d+)?`, 'g')) ?? []).map((n) => Number(n.replace(',', '.'))).sort((a, b) => a - b);
const pareil = (francais, anglais, ou) => assert.deepEqual(nombres(anglais, ',', '\\.'), nombres(francais, '[ \u00a0]', ','), `${ou} : l’anglais ne donne pas les mêmes nombres`);
/** Un mot français oublié. « Université d’Évry » et « Français » sont voulus. */
const RESTE = /[àâçéèêëîïôûùœ«»À]|\b(le|la|les|des|une|est|sont|pour|avec|dans|sur|qui|que|du)\b/;
const entier = (texte, ou) => assert.doesNotMatch(texte.replace(/Université d’Évry|Français/g, ''), RESTE, `${ou} : il reste du français`);

const cles = (o) => Object.keys(o).sort();
assert.deepEqual(cles(PIECES_EN), PIECES.map((p) => p.id).sort(), 'une pièce manque en anglais, ou est de trop');
for (const p of [...PIECES, ROVER]) {
  const en = p === ROVER ? ROVER_EN : PIECES_EN[p.id];
  for (const cle of ['nom', 'surnom', 'simple', 'fait', 'expert', 'origine', 'terre', 'indice']) {
    if (p === ROVER && cle === 'nom') continue; // « Perseverance » dans les deux langues
    assert.equal(Boolean(en[cle]), Boolean(p[cle]), `${p.nom}, ${cle} : présent dans une seule langue`);
    if (!p[cle]) continue;
    pareil(p[cle], en[cle], `${p.nom}, ${cle}`);
    entier(en[cle], `${p.nom}, ${cle}`);
  }
}

const propres = DITS.filter((d) => !/^(piece|indice)-/.test(d.id)); // les pièces et leurs indices sont dans PIECES_EN
assert.deepEqual(cles(DITS_EN), propres.map((d) => d.id).sort(), 'une réponse manque en anglais, ou est de trop');
for (const { id, question, reponse } of propres) {
  assert.equal(Boolean(DITS_EN[id].question), Boolean(question), `${id} : question présente dans une seule langue`);
  pareil(reponse, DITS_EN[id].reponse, id);
  entier(`${DITS_EN[id].question} ${DITS_EN[id].reponse}`, id);
}

const sites = new Set([...PIECES, ROVER].flatMap((p) => p.sources.map(([site]) => site)));
assert.deepEqual(Object.keys(SITES_EN).filter((site) => !sites.has(site)), [], 'un nom de site traduit ne sert plus');
for (const site of sites) entier(SITES_EN[site] ?? site, `source « ${site} »`);

// Les pages : les mêmes balises, dans le même ordre, vers les mêmes adresses. Seuls les mots changent.
const lire = (page) => readFileSync(new URL(`../${page}`, import.meta.url), 'utf8').replace(/<!--.*?-->/gs, '');
const VERS = { '/': '/en', '/pourquoi': '/why', 'https://portfolio.buildaitoday.dev': 'https://portfolio.buildaitoday.dev/en/' };
const adresse = (a) => VERS[a] ?? a.replace('/cv.pdf', '/cv-en.pdf').replace('blob/main/src/pieces.ts', 'blob/main/src/anglais.ts').replace(/\?subject=.*/, '');
const squelette = (html, traduire) =>
  [...html.matchAll(/<(\/?[\w!]+)([^>]*)>/g)]
    .filter(([, , attributs]) => !attributs.includes('hreflang')) // les liens d'une langue à l'autre sont croisés
    .map(([, balise, attributs]) => [balise, ...[...attributs.matchAll(/([\w-]+)="([^"]*)"/g)].filter(([, nom]) => !/^(lang|content|aria-label|alt)$/.test(nom)).map(([, nom, valeur]) => `${nom}=${nom === 'href' ? traduire(valeur.replace('%VITE_SITE%', '')) : valeur}`)].join(' '));
for (const [fr, en] of [['index.html', 'en.html'], ['pourquoi.html', 'why.html']]) {
  const [francais, anglais] = [lire(fr), lire(en)];
  assert.deepEqual(squelette(anglais, (a) => a.replace(/\?subject=.*/, '')), squelette(francais, adresse), `${en} n’a plus la structure de ${fr}`);
  const mots = (html) => html.replace(/<(script|style|pre)\b.*?<\/\1>/gs, '').replace(/<[^>]*>/g, ' ').replaceAll('&nbsp;', ' ');
  pareil(mots(francais), mots(anglais), en);
  entier(mots(anglais), en);
}

console.log(`Anglais : ${PIECES.length} pièces, ${propres.length} réponses, ${sites.size} sources et 2 pages, avec les mêmes nombres.`);
