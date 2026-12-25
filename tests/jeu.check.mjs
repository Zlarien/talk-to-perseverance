// npm run check : les règles du jeu, et ce que la page comprend quand on lui parle.
import assert from 'node:assert/strict';
import { comprendre } from '../src/ecoute.ts';
import { creerPartie, duree, PENALITE } from '../src/jeu.ts';
import { PIECES } from '../src/pieces.ts';
import { APARTES, INDICE, REPLIQUES } from '../src/repliques.ts';

// Une partie parfaite remet les seize pièces qui bougent, une fois chacune ; les roues n'ont pas quitté le sol.
const mobiles = PIECES.map((p) => p.id).filter((id) => id !== 'roues').sort();
for (const difficile of [false, true]) {
  const partie = creerPartie(difficile, 1000);
  const posees = [];
  while (partie.attendue) {
    assert.ok(INDICE[partie.attendue], `${partie.attendue} : rien pour la demander`);
    posees.push(...partie.essayer(partie.attendue, 21_400));
  }
  assert.deepEqual(posees.sort(), mobiles);
  assert.equal(partie.total, difficile ? 15 : 9);
  assert.equal(partie.temps(99_000), 20, 'le chronomètre s’arrête avec la dernière pièce');
  assert.equal(partie.essayer('corps', 99_000), null);
}

// Une erreur ne pose rien, coûte des secondes, et la deuxième sur la même pièce appelle de l'aide.
const partie = creerPartie(false, 0);
assert.equal(partie.essayer('foreuse', 1000), null);
assert.deepEqual([partie.attendue, partie.erreurs, partie.serie, partie.aider, partie.temps(1000)], ['suspension', 1, 0, false, 1 + PENALITE]);
partie.essayer('bras', 1000);
assert.equal(partie.aider, true);
assert.deepEqual(partie.essayer('suspension', 2000), ['suspension']);
assert.deepEqual(partie.essayer('corps', 3000), ['corps', 'hazcams', 'rimfax']);
assert.deepEqual([partie.serie, partie.aider, partie.rang, partie.restantes[0]], [2, false, 2, 'generateur']);
assert.deepEqual([duree(41), duree(60), duree(72)], ['41 s', '1 min 0 s', '1 min 12 s']);

// Ce que les gens disent, comme un navigateur l'écrit : sans ponctuation, parfois de travers.
const PHRASES = {
  'dit demonte': ['démonte-toi', 'tu peux te démonter', 'mets-toi en morceaux', 'montre-moi tes pièces'],
  'faire jeu': ['je te remonte', 'je veux jouer', 'on fait un jeu'],
  'faire remonter': ['remonte-toi', 'range-toi', 'remets-toi en place'],
  'faire visite': ['explique-moi tout', 'je n’y connais rien', 'c’est quoi un rover', 'tu es qui'],
  'faire stop': ['stop', 'arrête', 'tais-toi'],
  'dit laser': ['fais-moi écouter ton laser', 'tire au laser'],
  'dit vie': ['tu as trouvé de la vie', 'est-ce qu’il y a des extraterrestres', 'il y a des martiens'],
  'dit ou': ['où es-tu', 't’es où', 'c’est où le cratère Jezero'],
  'dit oeil': ['c’est quoi ton gros œil', 'c’est quoi ton gros oeil'],
  'dit foreuse': ['montre-moi ta foreuse', 'montre ta perceuse'],
  'dit energie': ['d’où vient ton énergie', 'tu marches sur batterie', 'comment tu te recharges'],
  'dit echantillons': ['combien d’échantillons as-tu', 'tu ramasses des cailloux'],
  'dit vitesse': ['tu roules vite', 'à quelle vitesse tu vas', 'avance'],
  'dit message': ['envoie un message à la terre'],
  'dit auteur': ['qui t’a construit', 'qui a fait ça, un étudiant', 'il cherche un stage'],
  'dit grand': ['tu mesures combien', 'tu pèses combien'],
  'dit bonjour': ['bonjour', 'salut ça va'],
  'dit merci': ['merci', 'au revoir'],
  'dit blague': ['raconte-moi une blague', 'je t’aime'],
  'piece bras': ['montre-moi ton bras'],
  'piece antennes': ['comment tu parles à la terre', 'montre-moi tes antennes'],
  'piece rimfax': ['c’est quoi ton radar'],
  'piece mastcamz': ['montre-moi tes yeux', 'tu prends des photos'],
  'piece roues': ['montre-moi tes roues'],
  'piece mat': ['montre-moi ta tête'],
  'piece microphones': ['tu as des oreilles'],
  'piece corps': ['tu as un cerveau'],
};
for (const [attendu, phrases] of Object.entries(PHRASES)) for (const p of phrases) assert.equal(comprendre(p)?.join(' '), attendu, `« ${p} »`);
for (const p of ['quelle heure est-il à Tokyo', 'je voudrais une pizza', '']) assert.equal(comprendre(p), null, `« ${p} »`);

// Chaque règle mène à quelque chose qui existe, et chaque phrase affichée se comprend aussi à voix haute.
const dits = [...REPLIQUES, ...APARTES].map((r) => r.id);
for (const attendu of Object.keys(PHRASES)) {
  const [genre, id] = attendu.split(' ');
  if (genre === 'dit') assert.ok(dits.includes(id), attendu);
  if (genre === 'piece') assert.ok(PIECES.some((p) => p.id === id), attendu);
}
for (const { id, question, lieu } of REPLIQUES) if (lieu !== 'ar') assert.equal(comprendre(question)?.[1], id, question);

console.log(`Jeu : ${mobiles.length} pièces remises en place, dans l’ordre. Écoute : ${Object.values(PHRASES).flat().length} phrases comprises, 3 refusées.`);
