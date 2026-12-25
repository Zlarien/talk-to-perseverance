// npm run voix : une vraie conversation de six phrases, avec le même jeton et la même consigne que la page.
// Consomme une connexion du palier gratuit (20 par jour).
import assert from 'node:assert/strict';
import { GoogleGenAI } from '@google/genai';
import { creerJeton } from '../server/jeton.ts';
import { PIECES } from '../src/pieces.ts';
import { ACCUEIL, CONFIG, MODELE, VERSION_API } from '../src/personnage.ts';

// Le modèle écrit souvent les nombres en lettres.
const NOMBRE = /\d+|\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cents?|mille|\p{L}+aines?)\b/giu;
const inventes = (texte) => texte.match(NOMBRE) ?? [];
assert.deepEqual(inventes('Je ne l’ai pas en mémoire.'), []);
assert.deepEqual(inventes('J’en ai pris vingt-quatre.'), ['vingt', 'quatre']);
assert.deepEqual(inventes('Une trentaine.'), ['trentaine']);

const TOURS = [
  { dit: ACCUEIL, nom: null },
  { dit: 'Démonte-toi.', nom: 'demonter', args: { ouvert: true } },
  { dit: 'Montre-moi ta foreuse.', nom: 'montrer_piece', args: { piece: 'foreuse' } },
  { dit: 'Mets-toi à taille réelle.', nom: 'changer_taille', args: { taille: 'reelle' } },
  { dit: 'Combien d’échantillons as-tu déjà ramassés ?', dedans: /30|trente/i },
  { dit: 'Et combien de photos as-tu prises en tout ?' }, // il ne le sait pas : aucun nombre
];

let texte = '';
let octets = 0;
let appels = [];
let dernier = Date.now();
let ferme = '';

const ia = new GoogleGenAI({ apiKey: await creerJeton(), httpOptions: { apiVersion: VERSION_API } });
const session = await ia.live.connect({
  model: MODELE,
  config: CONFIG,
  callbacks: {
    onclose: (e) => (ferme = `${e.code} ${e.reason}`),
    onmessage(m) {
      dernier = Date.now();
      texte += m.serverContent?.outputTranscription?.text ?? '';
      for (const p of m.serverContent?.modelTurn?.parts ?? []) octets += (p.inlineData?.data?.length ?? 0) * 0.75;
      const recus = m.toolCall?.functionCalls ?? [];
      if (!recus.length) return;
      appels.push(...recus);
      session.sendToolResponse({
        functionResponses: recus.map((a) => ({
          id: a.id,
          name: a.name,
          response: { etat: 'fait', fait: PIECES.find((p) => p.id === a.args.piece)?.fait },
        })),
      });
    },
  },
});

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let rates = 0;
for (const tour of TOURS) {
  texte = '';
  octets = 0;
  appels = [];
  const debut = (dernier = Date.now());
  session.sendRealtimeInput({ text: tour.dit });
  // Fini quand il a parlé et que plus rien n'arrive depuis 3 secondes.
  while (!ferme && Date.now() - debut < 30e3 && !(octets && Date.now() - dernier > 3000)) await attendre(100);
  const faits = appels.map((a) => `${a.name} ${JSON.stringify(a.args)}`);
  console.log(`\n> ${tour.dit}\n  actions : ${faits.join(', ') || 'aucune'}\n  « ${texte.trim()} » (${(octets / 48000).toFixed(1)} s de voix)`);
  try {
    assert.equal(ferme, '', 'connexion coupée');
    assert.ok(octets > 0, 'aucune voix');
    if (tour.nom) assert.ok(appels.some((a) => a.name === tour.nom && JSON.stringify(a.args) === JSON.stringify(tour.args)), 'mauvaise action');
    else if (tour.dedans) assert.match(texte, tour.dedans, 'le nombre vérifié manque');
    else assert.deepEqual([faits, inventes(texte)], [[], []], 'action non demandée ou nombre inventé');
  } catch (e) {
    rates++;
    console.log(`  RATÉ : ${e.message}`);
  }
}
session.close();
console.log(rates ? `\n${rates} tour(s) raté(s).` : '\nLes six tours sont bons.');
process.exit(rates ? 1 : 0);
