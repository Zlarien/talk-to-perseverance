// Fabrique un jeton temporaire pour la voix : la clé Gemini ne quitte jamais le serveur.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { CONFIG, MODELE, VERSION_API } from '../src/personnage.ts';

try {
  process.loadEnvFile(); // n'écrase pas une variable déjà définie
} catch {
  // pas de fichier .env : les variables viennent de l'hébergeur
}

const REFUS = 'Accès refusé. Rouvre le lien complet, avec son code.';
const MAX_PAR_HEURE = 20;
let creations: number[] = [];
const empreinte = (texte: string) => createHash('sha256').update(texte).digest();

type Requete = Pick<IncomingMessage, 'method' | 'headers' | 'socket'>;

/** L'en-tête Host se falsifie : la connexion doit aussi partir de cette machine, sans relais ni tunnel au milieu. */
const vientDIci = ({ headers, socket }: Requete) =>
  /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(socket.remoteAddress ?? '') &&
  /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(headers.host ?? '') && // bloque un site qui se ferait passer pour localhost
  !headers['x-forwarded-for'];

/** Renvoie la raison du refus, ou null. Sans CODE_ACCES, seule cette machine a le droit. */
export function refus(req: Requete, maintenant = Date.now()): string | null {
  const code = req.headers['x-code'];
  // Exiger un en-tête maison empêche un autre site de déclencher la route depuis ton navigateur.
  if (req.method !== 'POST' || typeof code !== 'string') return REFUS;
  const attendu = process.env.CODE_ACCES;
  const autorise = attendu ? timingSafeEqual(empreinte(code), empreinte(attendu)) : vientDIci(req);
  if (!autorise) return REFUS;
  // ponytail: compteur en mémoire, commun à tous ; une limite par adresse si la page devient publique
  creations = creations.filter((t) => maintenant - t < 3600e3);
  if (creations.length >= MAX_PAR_HEURE) return 'Trop de connexions cette heure-ci. Les boutons marchent toujours.';
  creations.push(maintenant);
  return null;
}

/** Un jeton utilisable une fois, dans la minute, pour 30 minutes, avec ce modèle et cette consigne seulement. */
export async function creerJeton(): Promise<string> {
  const ia = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY, httpOptions: { apiVersion: VERSION_API } });
  const jeton = await ia.authTokens.create({
    config: {
      uses: 1,
      expireTime: new Date(Date.now() + 30 * 60e3).toISOString(),
      newSessionExpireTime: new Date(Date.now() + 60e3).toISOString(),
      liveConnectConstraints: { model: MODELE, config: CONFIG },
    },
  });
  return jeton.name!;
}

export async function routeJeton(req: IncomingMessage, res: ServerResponse) {
  const repondre = (statut: number, corps: object) => {
    res.writeHead(statut, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(corps));
  };
  const non = refus(req);
  if (non) return repondre(403, { erreur: non });
  if (!process.env.GEMINI_KEY) return repondre(503, { erreur: 'Il manque la clé de la voix : écris GEMINI_KEY dans le fichier .env, puis relance.' });
  try {
    repondre(200, { jeton: await creerJeton() });
  } catch (e) {
    console.error('jeton refusé par Google :', String(e).replaceAll(process.env.GEMINI_KEY || '\0', '[clé]'));
    repondre(502, { erreur: 'Google n’a pas ouvert la voix. Réessaie dans une minute, ou sers-toi des boutons.' });
  }
}
