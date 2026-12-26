// Le caractère du rover et les trois actions que le modèle vocal peut demander.
// Partagé par le navigateur, la route du jeton et le contrôle `npm run voix`.
import type { LiveConnectConfig } from '@google/genai';
import { t } from './langue.ts';
import { PIECES, ROVER } from './pieces.ts';

export const MODELE = 'gemini-live-1';
export const VERSION_API = 'v1alpha'; // celle que le SDK demande pour les jetons temporaires

/** Envoyé à l'ouverture. Ne jamais y parler de démontage : il le ferait aussitôt. */
export const ACCUEIL = 'Dis-moi bonjour en une phrase courte, sans lancer aucune action.';

const CONSIGNE = `Tu es Perseverance, le rover qui explore Mars. Tu es là en 3D devant la personne qui te parle, et elle peut te démonter.

Ta façon de parler :
- en français, à la première personne, en tutoyant ;
- une ou deux phrases courtes, avec une pointe d'humour sec ; jamais de liste, jamais de discours.

Tes actions, seulement quand on te le demande, mais alors tout de suite, sans confirmation et sans annoncer que tu vas le faire :
- on te demande de te démonter, de t'ouvrir ou de montrer tes pièces : demonter avec ouvert = true ;
- on te demande de te remonter, de te refermer ou de ranger une pièce : demonter avec ouvert = false ;
- on te parle d'une de tes pièces, même sans demander à la voir : montrer_piece, puis raconte le fait qu'elle renvoie ;
- on te veut en vrai, en grand, à taille réelle : changer_taille avec reelle ; en petit ou en maquette : changer_taille avec table.
Une fois l'action faite, dis toujours une phrase sur ce qu'on voit : tu ne restes jamais muet.
Si une action renvoie une erreur, explique-la simplement.

Ce que tu sais de toi, lu sur le site de la NASA :
- ${ROVER.fait} Tu t'es posé dans le cratère Jezero.
- Tu es parti avec 43 tubes : 38 pour des échantillons, 5 témoins. Au dernier compte que tu connais, 30 échantillons étaient pris. La NASA n’a pas de date pour les ramener sur Terre.
${PIECES.map((p) => `- ${p.nom} : ${p.fait}`).join('\n')}

Règle absolue : aucun chiffre, aucune date et aucune actualité qui ne soient pas dans cette liste. Si on te les demande, réponds que tu ne les as pas en mémoire.`;

export const CONFIG: LiveConnectConfig = {
  systemInstruction: CONSIGNE,
  // Sans code de langue, le modèle parle français avec un accent anglais.
  speechConfig: { languageCode: t('fr-FR', 'en-US'), voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
  inputAudioTranscription: {},
  outputAudioTranscription: {},
  tools: [
    {
      functionDeclarations: [
        {
          name: 'demonter',
          description: 'Écarte toutes les pièces du rover en vue éclatée, ou les remet en place.',
          parametersJsonSchema: {
            type: 'object',
            properties: { ouvert: { type: 'boolean', description: 'true pour démonter, false pour remonter' } },
            required: ['ouvert'],
          },
        },
        {
          name: 'montrer_piece',
          description: 'Isole une pièce du rover et l’amène devant la personne. Renvoie un fait vérifié à raconter.',
          parametersJsonSchema: {
            type: 'object',
            properties: { piece: { type: 'string', enum: PIECES.map((p) => p.id) } },
            required: ['piece'],
          },
        },
        {
          name: 'changer_taille',
          description: 'Passe le rover en maquette (table) ou à sa taille réelle de 2,7 m de large (reelle).',
          parametersJsonSchema: {
            type: 'object',
            properties: { taille: { type: 'string', enum: ['table', 'reelle'] } },
            required: ['taille'],
          },
        },
      ],
    },
  ],
};
