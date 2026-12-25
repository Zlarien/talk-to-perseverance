// Les petits bruits du jeu, fabriqués dans la page : aucun fichier à télécharger.

function note(c: AudioContext, frequence: number, apres: number, duree: number, volume: number, type: OscillatorType = 'triangle') {
  const debut = c.currentTime + apres;
  const oscillateur = new OscillatorNode(c, { type, frequency: frequence });
  const gain = new GainNode(c, { gain: volume });
  gain.gain.setValueAtTime(volume, debut);
  gain.gain.exponentialRampToValueAtTime(0.001, debut + duree);
  oscillateur.connect(gain).connect(c.destination);
  oscillateur.start(debut);
  oscillateur.stop(debut + duree);
}

const GAMME = [0, 2, 4, 7, 9]; // cinq notes qui vont toujours ensemble
const hauteur = (rang: number) => 392 * 2 ** (GAMME[rang % 5] / 12 + Math.floor(rang / 5));

/** Une pièce claque en place. `serie` : les bonnes réponses d'affilée, chacune monte d'une note. */
export function clac(c: AudioContext, serie: number) {
  const choc = c.createBuffer(1, Math.round(c.sampleRate * 0.03), c.sampleRate);
  const grains = choc.getChannelData(0);
  for (let i = 0; i < grains.length; i++) grains[i] = (Math.random() * 2 - 1) * (1 - i / grains.length) ** 3;
  const source = new AudioBufferSourceNode(c, { buffer: choc });
  source.connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: 2400, Q: 0.8 })).connect(new GainNode(c, { gain: 0.7 })).connect(c.destination);
  source.start();
  note(c, 130, 0, 0.09, 0.45, 'sine'); // le poids de la pièce
  note(c, hauteur(serie), 0.02, 0.3, 0.12);
}

/** Ce n'était pas celle-là. */
export function rate(c: AudioContext) {
  note(c, 147, 0, 0.16, 0.3, 'sine');
  note(c, 110, 0.1, 0.24, 0.3, 'sine');
}

/** C'est fini, et c'est réussi. */
export function bravo(c: AudioContext) {
  [0, 2, 4, 5, 7].forEach((rang, i) => note(c, hauteur(rang), i * 0.09, i === 4 ? 0.9 : 0.35, 0.13));
}
