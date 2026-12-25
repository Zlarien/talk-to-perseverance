// npm run check : qui a le droit d'ouvrir la voix. Aucun appel à Google.
import assert from 'node:assert/strict';
import { refus } from '../server/jeton.ts';

const MINUTE = 60e3;
const TUNNEL = 'exemple.trycloudflare.com';
const requete = (code, host, remoteAddress = '127.0.0.1', plus = {}) => ({ method: 'POST', headers: { 'x-code': code, host, ...plus }, socket: { remoteAddress } });

// Avec un code, seul le bon code passe, d'où qu'on vienne.
process.env.CODE_ACCES = 'bon-code';
assert.match(refus(requete('mauvais', 'localhost:4319'), 0), /Accès refusé/);
assert.match(refus(requete(undefined, TUNNEL), 0), /Accès refusé/);
assert.match(refus({ ...requete('bon-code', TUNNEL), method: 'GET' }, 0), /Accès refusé/);

// Vingt voix par heure, et un refus ne compte pas.
for (let i = 0; i < 20; i++) assert.equal(refus(requete('bon-code', TUNNEL), 0), null);
assert.match(refus(requete('bon-code', TUNNEL), 59 * MINUTE), /Trop de connexions/);
assert.equal(refus(requete('bon-code', TUNNEL), 61 * MINUTE), null);

// Sans code, seule cette machine passe : ni un voisin de Wi-Fi qui falsifie Host, ni un tunnel, ni un relais.
process.env.CODE_ACCES = '';
const plusTard = 200 * MINUTE;
for (const ici of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) assert.equal(refus(requete('', 'localhost:5199', ici), plusTard), null);
assert.match(refus(requete('', 'localhost:5199', '192.168.1.20'), plusTard), /Accès refusé/);
assert.match(refus(requete('', TUNNEL), plusTard), /Accès refusé/);
assert.match(refus(requete('', 'localhost.exemple.com'), plusTard), /Accès refusé/);
assert.match(refus(requete('', 'localhost:5199', '127.0.0.1', { 'x-forwarded-for': '203.0.113.9' }), plusTard), /Accès refusé/);

console.log('Jeton : mauvais code, voisin de réseau, tunnel sans code et 21e voix de l’heure refusés.');
