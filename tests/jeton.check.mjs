// npm run check : qui a le droit d'ouvrir la voix. Aucun appel à Google.
import assert from 'node:assert/strict';
import { refus } from '../server/jeton.ts';

const MINUTE = 60e3;
const TUNNEL = 'exemple.trycloudflare.com';

// Avec un code, seul le bon code passe, d'où qu'on vienne.
process.env.CODE_ACCES = 'bon-code';
assert.match(refus('mauvais', 'localhost:4319', 0), /Accès refusé/);
assert.match(refus('', TUNNEL, 0), /Accès refusé/);

// Vingt voix par heure, et un refus ne compte pas.
for (let i = 0; i < 20; i++) assert.equal(refus('bon-code', TUNNEL, 0), null);
assert.match(refus('bon-code', TUNNEL, 59 * MINUTE), /Trop de connexions/);
assert.equal(refus('bon-code', TUNNEL, 61 * MINUTE), null);

// Sans code, seule cette machine passe.
process.env.CODE_ACCES = '';
assert.equal(refus('', 'localhost:5199', 200 * MINUTE), null);
assert.match(refus('', TUNNEL, 200 * MINUTE), /Accès refusé/);
assert.match(refus('', 'localhost.exemple.com', 200 * MINUTE), /Accès refusé/);

console.log('Jeton : mauvais code, tunnel sans code et 21e voix de l’heure refusés.');
