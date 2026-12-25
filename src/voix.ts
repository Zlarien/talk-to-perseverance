// La conversation : micro vers Gemini Live, voix du rover en retour, et les actions qu'il demande.
import type { LiveServerMessage, Session } from '@google/genai';
import { CONFIG, MODELE, VERSION_API } from './personnage.ts';

export type EtatVoix = 'fermee' | 'connexion' | 'ouverte';
export type Qui = 'toi' | 'rover';

interface Options {
  code: string;
  surEtat: (etat: EtatVoix, message?: string) => void;
  surTexte: (qui: Qui, texte: string) => void;
  agir: (nom: string, args: Record<string, unknown>) => Record<string, unknown>;
}

const MESSAGES: Record<string, string> = {
  NotAllowedError: 'Micro refusé. Autorise-le à gauche de la barre d’adresse, puis touche Parler.',
  NotFoundError: 'Aucun micro trouvé. Branche-en un, ou sers-toi des boutons.',
  NotReadableError: 'Le micro est pris par une autre application. Ferme-la, puis touche Parler.',
};

/** Une erreur dont le texte est déjà écrit pour la personne. */
class Refus extends Error {}

const enBase64 = (octets: Uint8Array) => btoa(String.fromCharCode(...octets));

export function creerVoix({ code, surEtat, surTexte, agir }: Options) {
  let audio: AudioContext | null = null;
  let flux: MediaStream | null = null;
  let session: Session | null = null;
  let analyseur: AnalyserNode;
  let onde: Float32Array<ArrayBuffer>;
  let etat: EtatVoix = 'fermee';
  let niveauMicro = 0;
  let prochain = 0; // l'heure à laquelle le prochain morceau de voix doit partir
  const enCours = new Set<AudioBufferSourceNode>();
  const textes = { toi: '', rover: '' };
  const fini = { toi: true, rover: true };
  let effacement: ReturnType<typeof setTimeout>;
  const mesures = { envoyes: 0, recus: 0, actions: 0, coupures: 0, derniere: '' };

  function changer(nouveau: EtatVoix, message?: string) {
    etat = nouveau;
    surEtat(nouveau, message);
  }

  function ecrire(qui: Qui, morceau: string) {
    clearTimeout(effacement);
    if (fini[qui]) {
      textes[qui] = '';
      if (qui === 'toi' && fini.rover) surTexte('rover', (textes.rover = ''));
      fini[qui] = false;
    }
    textes[qui] += morceau;
    surTexte(qui, textes[qui].trim());
  }

  function effacer() {
    clearTimeout(effacement);
    fini.toi = fini.rover = true;
    surTexte('toi', '');
    surTexte('rover', '');
  }

  function jouer(base64: string) {
    if (!audio) return;
    const pcm = new Int16Array(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
    const tampon = audio.createBuffer(1, pcm.length, 24000);
    tampon.copyToChannel(Float32Array.from(pcm, (x) => x / 32768), 0);
    const source = audio.createBufferSource();
    source.buffer = tampon;
    source.connect(analyseur);
    prochain = Math.max(prochain, audio.currentTime + 0.05);
    source.start(prochain);
    prochain += tampon.duration;
    enCours.add(source);
    source.onended = () => enCours.delete(source);
  }

  function taire() {
    for (const source of enCours) source.stop();
    enCours.clear();
    prochain = 0;
  }

  function recevoir(m: LiveServerMessage) {
    mesures.recus++;
    const c = m.serverContent;
    if (c?.interrupted) {
      mesures.coupures++; // tu lui as coupé la parole
      fini.rover = true;
      taire();
    }
    if (c?.inputTranscription?.text) ecrire('toi', c.inputTranscription.text);
    if (c?.outputTranscription?.text) ecrire('rover', c.outputTranscription.text);
    for (const partie of c?.modelTurn?.parts ?? []) if (partie.inlineData?.data) jouer(partie.inlineData.data);
    if (c?.turnComplete) {
      fini.toi = fini.rover = true;
      // Le sous-titre s'efface 3 secondes après la fin de la voix, pour ne pas cacher le rover.
      clearTimeout(effacement);
      effacement = setTimeout(effacer, 3000 + 1000 * Math.max(0, prochain - (audio?.currentTime ?? 0)));
    }

    const appels = m.toolCall?.functionCalls ?? [];
    if (!appels.length) return;
    session?.sendToolResponse({
      functionResponses: appels.map((appel) => {
        mesures.actions++;
        mesures.derniere = `${appel.name} ${JSON.stringify(appel.args)}`;
        return { id: appel.id, name: appel.name, response: agir(appel.name ?? '', appel.args ?? {}) };
      }),
    });
  }

  /** Se résout dès que le micro est accordé ou refusé : la connexion continue derrière, sans faire attendre l'AR. */
  async function ouvrir() {
    if (etat !== 'fermee') return;
    changer('connexion');
    try {
      // Avant toute attente : les navigateurs n'autorisent le son que dans la foulée d'un clic.
      audio = new AudioContext();
      flux = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      void connecter(audio, flux);
    } catch (e) {
      echouer(e as Error);
    }
  }

  async function connecter(contexte: AudioContext, voix: MediaStream) {
    try {
      await contexte.audioWorklet.addModule('/micro.js');
      analyseur = new AnalyserNode(contexte, { fftSize: 512 });
      onde = new Float32Array(analyseur.fftSize);
      analyseur.connect(contexte.destination);

      const reponse = await fetch('/api/jeton', { method: 'POST', headers: { 'x-code': code } });
      const corps = await reponse.json().catch(() => ({ erreur: 'Le serveur de la voix ne répond pas.' }));
      if (!reponse.ok) throw new Refus(corps.erreur);

      const { GoogleGenAI } = await import('@google/genai');
      const ia = new GoogleGenAI({ apiKey: corps.jeton, httpOptions: { apiVersion: VERSION_API } });
      const nouvelle = await ia.live.connect({
        model: MODELE,
        config: CONFIG,
        callbacks: {
          onmessage: recevoir,
          onclose: (e) => {
            if (audio !== contexte) return;
            const limite = /quota|exceeded|limit/i.test(e.reason);
            fermer(limite ? 'La voix a atteint sa limite gratuite du jour. Les boutons marchent toujours.' : 'La voix s’est coupée. Touche Parler pour reprendre.');
          },
        },
      });

      if (audio !== contexte) return nouvelle.close(); // coupé pendant la connexion
      session = nouvelle;

      const micro = new AudioWorkletNode(contexte, 'micro');
      micro.port.onmessage = ({ data }: MessageEvent<Int16Array<ArrayBuffer>>) => {
        niveauMicro = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length) / 32768;
        mesures.envoyes++;
        session?.sendRealtimeInput({ audio: { data: enBase64(new Uint8Array(data.buffer)), mimeType: 'audio/pcm;rate=16000' } });
      };
      contexte.createMediaStreamSource(voix).connect(micro);
      changer('ouverte');
    } catch (e) {
      if (audio === contexte) echouer(e as Error);
    }
  }

  function echouer(e: Error) {
    console.error(e);
    fermer(e instanceof Refus ? e.message : (MESSAGES[e.name] ?? 'La voix n’a pas pu s’ouvrir. Réessaie, ou sers-toi des boutons.'));
  }

  function fermer(message?: string) {
    taire();
    effacer();
    session?.close();
    flux?.getTracks().forEach((piste) => piste.stop());
    void audio?.close();
    session = flux = audio = null;
    niveauMicro = 0;
    changer('fermee', message);
  }

  return {
    ouvrir,
    fermer,
    dire: (texte: string) => session?.sendRealtimeInput({ text: texte }),
    mesures,
    get etat() {
      return etat;
    },
    /** De 0 à 1 : ce que ton micro capte. */
    get niveauMicro() {
      return Math.min(1, niveauMicro * 8);
    },
    /** De 0 à 1 : la force de la voix du rover, à cet instant. */
    get niveauRover() {
      if (!enCours.size) return 0;
      analyseur.getFloatTimeDomainData(onde);
      return Math.min(1, Math.sqrt(onde.reduce((s, x) => s + x * x, 0) / onde.length) * 5);
    },
  };
}
