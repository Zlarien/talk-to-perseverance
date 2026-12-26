// La voix du rover : les réponses enregistrées, et la conversation en direct (micro vers Gemini Live, voix en retour, actions).
import type { LiveServerMessage, Session } from '@google/genai';
import { CONFIG, MODELE, VERSION_API } from './personnage.ts';
import { type Dit, DOSSIER } from './repliques.ts';

export type EtatVoix = 'fermee' | 'connexion' | 'ouverte';
export type Qui = 'toi' | 'rover';

interface Options {
  code: string;
  /** Il va parler : ce qui écoute se ferme, sinon il s'entend lui-même. */
  surRecit: () => void;
  surEtat: (etat: EtatVoix, message?: string) => void;
  surTexte: (qui: Qui, texte: string) => void;
  agir: (nom: string, args: Record<string, unknown>) => Record<string, unknown>;
}

interface Recit {
  /** Ce que tu viens de dire, en jaune au-dessus. */
  question?: string;
  /** Le texte est déjà écrit sur une fiche : pas de sous-titre. */
  muet?: boolean;
  /** Le sous-titre attend la suite au lieu de s'effacer. */
  reste?: boolean;
}

const MESSAGES: Record<string, string> = {
  NotAllowedError: 'Micro refusé. Autorise-le à gauche de la barre d’adresse, puis touche Parler.',
  NotFoundError: 'Aucun micro trouvé. Branche-en un, ou sers-toi des boutons.',
  NotReadableError: 'Le micro est pris par une autre application. Ferme-la, puis touche Parler.',
};

/** Une erreur dont le texte est déjà écrit pour la personne. */
class Refus extends Error {}

const enBase64 = (octets: Uint8Array) => btoa(String.fromCharCode(...octets));

export function creerVoix({ code, surEtat, surTexte, surRecit, agir }: Options) {
  let audio: AudioContext | null = null;
  let flux: MediaStream | null = null;
  let session: Session | null = null;
  let analyseur: AnalyserNode;
  let onde: Float32Array<ArrayBuffer>;
  let etat: EtatVoix = 'fermee';
  let niveauMicro = 0;
  let prochain = 0; // l'heure à laquelle le prochain morceau de voix doit partir
  let tour = 0; // la dernière réplique demandée : une plus ancienne, encore en chargement, se tait
  let recite = false;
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

  /** Le sous-titre reste 3 secondes après la fin de la voix, puis libère la vue. `lecture` : le temps de le lire s'il n'y a pas de son. */
  function finir(lecture = 0) {
    fini.toi = fini.rover = true;
    clearTimeout(effacement);
    effacement = setTimeout(effacer, 3000 + lecture + 1000 * Math.max(0, prochain - (audio?.currentTime ?? 0)));
  }

  /** À appeler dans la foulée d'un clic : sinon les navigateurs refusent le son. */
  function preparer(type = etat === 'fermee' ? 'playback' : 'play-and-record') {
    // Sur iPhone : « playback » le fait entendre même quand le téléphone est en silencieux, comme une vidéo.
    if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = type; // « auto » pour écouter : en « playback », WebKit refuse le micro
    if (!audio) {
      audio = new AudioContext();
      analyseur = new AnalyserNode(audio); // écoute 43 ms à la fois : plus qu'une image, aucun tir de laser ne passe entre deux
      onde = new Float32Array(analyseur.fftSize);
      analyseur.connect(audio.destination);
    }
    void audio.resume();
    return audio;
  }

  function programmer(contexte: AudioContext, tampon: AudioBuffer) {
    const source = contexte.createBufferSource();
    source.buffer = tampon;
    source.connect(analyseur);
    prochain = Math.max(prochain, contexte.currentTime + 0.05);
    source.start(prochain);
    prochain += tampon.duration;
    enCours.add(source);
    source.onended = () => enCours.delete(source);
    return source;
  }

  function jouer(base64: string) {
    if (!audio) return;
    const pcm = new Int16Array(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
    const tampon = audio.createBuffer(1, pcm.length, 24000);
    tampon.copyToChannel(Float32Array.from(pcm, (x) => x / 32768), 0);
    programmer(audio, tampon);
  }

  function taire() {
    tour++;
    recite = false;
    for (const source of enCours) source.stop();
    enCours.clear();
    prochain = 0;
  }

  /** Une réponse enregistrée, avec les mêmes sous-titres et le même œil qu'en direct. Rend « vrai » s'il est allé au bout sans être coupé. */
  async function reciter({ id, reponse }: Dit, { question, muet, reste }: Recit = {}) {
    surRecit();
    taire();
    effacer();
    recite = true;
    if (question) ecrire('toi', question);
    if (!muet) ecrire('rover', reponse); // tout de suite : le son peut tarder, ou manquer
    const moi = tour;
    const charger = async () => {
      const contexte = preparer();
      const octets = await (await fetch(`/${DOSSIER}/${id}.mp3`)).arrayBuffer();
      return { contexte, tampon: await contexte.decodeAudioData(octets) };
    };
    const son = await charger().catch(() => null);
    if (moi !== tour) return false;
    const source = son && programmer(son.contexte, son.tampon);
    const lecture = reponse.length * 60; // sans le son, le temps de lire
    if (!muet && !reste) finir(source ? 0 : lecture);
    await new Promise((suite) => (source ? source.addEventListener('ended', suite) : setTimeout(suite, lecture)));
    if (moi !== tour) return false;
    recite = false;
    return true;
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
    if (c?.turnComplete) finir();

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
    const contexte = preparer();
    try {
      const obtenu = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (audio !== contexte) return obtenu.getTracks().forEach((piste) => piste.stop()); // refermé pendant la demande : le micro ne reste pas ouvert
      flux = obtenu;
      void connecter(contexte, flux);
    } catch (e) {
      if (audio === contexte) echouer(e as Error);
    }
  }

  async function connecter(contexte: AudioContext, voix: MediaStream) {
    try {
      await contexte.audioWorklet.addModule('/micro.js');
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
      taire(); // la réplique enregistrée laisse la place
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
    preparer,
    reciter,
    /** En direct : envoie un texte au modèle. `visible` : le montre en sous-titre, comme si tu l'avais dit. */
    dire(texte: string, visible = false) {
      if (visible) {
        taire();
        effacer();
        ecrire('toi', texte);
      }
      session?.sendRealtimeInput({ text: texte });
    },
    /** Tu passes à autre chose : la réponse enregistrée s'arrête. En direct, c'est à toi de lui couper la parole. */
    couper() {
      if (etat === 'ouverte') return;
      taire();
      effacer();
    },
    mesures,
    get etat() {
      return etat;
    },
    /** Vrai quand c'est le rover qui raconte : en direct, ou en réponse à une phrase. */
    get raconte() {
      return etat === 'ouverte' || recite;
    },
    /** De 0 à 1 : ce que ton micro capte. */
    get niveauMicro() {
      return Math.min(1, niveauMicro * 8);
    },
    /** De 0 à 1 : la force de la voix du rover, à cet instant. */
    get niveauRover() {
      if (!enCours.size) return 0;
      analyseur.getFloatTimeDomainData(onde);
      return Math.min(1, onde.reduce((pic, x) => Math.max(pic, Math.abs(x)), 0) * 1.25);
    },
  };
}

export type Voix = ReturnType<typeof creerVoix>;
