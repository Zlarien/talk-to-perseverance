// Deux façons de faire connaissance : la visite, pour qui n'y connaît rien, et le jeu, où tu remontes le rover. Elles partagent un panneau.
import { $, ecrire, memoire } from './dom.ts';
import { creerPartie, duree, PENALITE, type Partie } from './jeu.ts';
import { GAGNE, INDICE, SECRETS, VISITE } from './repliques.ts';
import { calme, type Rover } from './rover.ts';
import { bravo, clac, rate } from './sons.ts';
import type { Voix } from './voix.ts';

type Bouton = [texte: string, faire: () => void];

interface Options {
  voix: Voix;
  rover: Rover;
  /** Une action du rover, sans ouvrir la fiche de la pièce. */
  agir: (nom: string, args: Record<string, unknown>) => void;
  /** Le nom d'une pièce, au niveau choisi. */
  nom: (id: string) => string;
  poser: () => void;
  /** Un tour d'honneur autour du rover remonté. */
  feter: () => void;
}

const pause = (ms: number) => new Promise((suite) => setTimeout(suite, ms));

export function creerParcours({ voix, rover, agir, nom, poser, feter }: Options) {
  const { dataset } = $('interface');
  let partie: Partie | null = null;
  let defi: { secondes: number; difficile: boolean } | null = null; // le temps à battre
  let affiche = 0; // l'heure du dernier panneau
  const tropTot = () => performance.now() - affiche < 300; // la fin d'un double toucher
  let passage = 0; // une voix qui finit après que tu es passé à la suite n'avance plus rien

  /** Le dernier bouton est le principal. */
  function panneau(genre: 'visite' | 'jeu' | 'bilan' | 'defi', titre: string, texte: string, boutons: Bouton[], part?: number) {
    const neuf = dataset.panneau !== genre;
    const rangee = $('panneau-boutons');
    const tenu = document.activeElement!; // le bouton que tu viens de presser
    const mot = rangee.contains(tenu) ? tenu.textContent : null;
    const joueAuClavier = neuf && genre === 'jeu' && tenu.matches(':focus-visible');
    affiche = performance.now();
    dataset.panneau = genre;
    ecrire('panneau-titre', titre);
    ecrire('panneau-texte', texte);
    ecrire('panneau-mot', '');
    ecrire('panneau-temps', '');
    $('panneau-part').hidden = part === undefined;
    $<HTMLProgressElement>('panneau-part').value = part ?? 0;
    interroger(genre === 'jeu');
    rangee.replaceChildren(
      ...boutons.map(([textContent, faire]) => Object.assign(document.createElement('button'), { type: 'button', textContent, onclick: () => tropTot() || faire() })),
    );
    // Au clavier, on ne perd pas sa place d'une étape à l'autre. Pour jouer, on part de la liste des pièces.
    const suivi = joueAuClavier ? $('choix') : ([...rangee.children].find((b) => b.textContent === mot) ?? (neuf || mot ? rangee.lastElementChild : null));
    (suivi as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** Pendant le jeu, la liste des pièces sert à répondre : un bouton valide, sinon chaque flèche du clavier serait une réponse. */
  function interroger(oui: boolean) {
    ecrire('choix-titre', oui ? 'Ta réponse' : 'Voir une pièce');
    $('repondre').hidden = !oui;
  }

  function fermer() {
    if (!dataset.panneau) return;
    passage++;
    partie = null;
    dataset.panneau = '';
    interroger(false);
    voix.couper();
    agir('demonter', { ouvert: false });
    $('repliques').querySelector<HTMLElement>('button:not([hidden])')?.focus({ preventScroll: true });
  }

  // --- La visite ---

  /** `seule` : elle avance sans toi, jusqu'à ce que tu reviennes en arrière. */
  async function visiter(n = 0, seule = !calme) {
    const etape = VISITE[n];
    const moi = ++passage;
    const suite = () => (n + 1 < VISITE.length ? void visiter(n + 1, seule) : conclure());
    panneau('visite', `${n + 1} sur ${VISITE.length}`, '', [['Quitter', fermer], ...(n ? [['Retour', () => void visiter(n - 1, false)] as Bouton] : []), ['Suite', suite]], (n + 1) / VISITE.length);
    const finie = voix.reciter(etape, { question: etape.question, reste: true });
    agir(...etape.action!);
    if (!(await finie) || !seule) return; // tu as touché une pièce, ou changé d'étape : « Suite » attend que tu sois prêt
    await pause(1200);
    if (moi === passage && !dataset.fiche) suite(); // une pièce touchée pendant le silence : elle a la parole
  }

  function conclure() {
    passage++;
    voix.couper();
    panneau('bilan', 'Tu me connais, maintenant', 'Je suis en dix-sept morceaux. Tu me remontes, ou tu me poses chez toi ?', [
      ['Fermer', fermer],
      ['Poser chez moi', poser],
      ['Je te remonte', () => jouer()],
    ]);
  }

  // --- Le jeu ---

  function jouer(difficile = false) {
    passage++;
    agir('demonter', { ouvert: true });
    partie = creerPartie(difficile, performance.now());
    demander(`Touche la pièce dont je parle. Une erreur coûte ${PENALITE} secondes.`);
  }

  function demander(mot: string) {
    const { rang, total, attendue } = partie!;
    const indice = INDICE[attendue!];
    panneau('jeu', `Pièce ${rang + 1} sur ${total}`, indice.reponse, [['Arrêter', fermer], ['Montre-moi', aider]], rang / total);
    ecrire('panneau-mot', mot);
    void voix.reciter(indice, { muet: true });
  }

  /** « Montre-moi » compte comme une erreur, et fait luire la bonne pièce. */
  function aider() {
    if (rover.designee) return; // elle brille déjà
    partie!.essayer('', performance.now());
    rover.designer(partie!.attendue!);
    ecrire('panneau-mot', `C’est celle qui brille. ${PENALITE} secondes de plus.`);
  }

  /** `ids` : ce qu'il y a sous ton doigt, le plus probable d'abord. */
  function essayer(ids: string[]) {
    const attendue = partie?.attendue;
    if (!attendue || !ids.length || tropTot()) return;
    const libres = ids.filter((id) => !rover.pieces.find((p) => p.id === id)!.posee);
    if (!libres.length) return ecrire('panneau-mot', 'Cette pièce est déjà en place.');
    const id = libres.includes(attendue) ? attendue : libres[0];
    if (id === 'roues') return ecrire('panneau-mot', 'Mes roues sont déjà en place.');
    const son = voix.preparer();
    const posees = partie!.essayer(id, performance.now());
    if (!posees) {
      rate(son);
      rover.hocher(false);
      navigator.vibrate?.([40, 60, 40]);
      if (partie!.aider) rover.designer(attendue);
      const role = INDICE[id]?.reponse.split(' : ').at(-1)!;
      const lecon = role ? `Non, ça, c’est ${role[0].toLowerCase()}${role.slice(1)}` : 'Non, pas celle-là.';
      return ecrire('panneau-mot', `${lecon} ${partie!.aider ? 'La bonne brille.' : `${PENALITE} secondes de plus.`}`);
    }
    posees.forEach(rover.reposer);
    clac(son, partie!.serie - 1);
    navigator.vibrate?.(20);
    if (partie!.attendue) demander(`${nom(id)}, en place.`);
    else void gagner(son);
  }

  async function gagner(son: AudioContext) {
    const { difficile, erreurs } = partie!;
    const secondes = partie!.temps(performance.now());
    const cle = difficile ? 'record-expert' : 'record';
    const ancien = Number(memoire.lire(cle)) || Infinity;
    if (secondes < ancien) memoire.ecrire(cle, String(secondes));
    const gagnees = Number(memoire.lire('victoires')) || 0;
    memoire.ecrire('victoires', String(gagnees + 1));
    const rang = gagnees % SECRETS.length;
    const secret = SECRETS[rang];

    const fautes = erreurs ? `${erreurs} erreur${erreurs > 1 ? 's' : ''}` : 'Sans une erreur';
    let verdict = `Ton record reste ${duree(ancien)}`;
    if (secondes < ancien) verdict = ancien === Infinity ? 'C’est ton premier record' : `Record battu : tu étais à ${duree(ancien)}`;
    if (defi?.difficile === difficile) {
      verdict = `${secondes < defi.secondes ? 'Défi gagné' : 'Défi perdu'} : il fallait moins de ${duree(defi.secondes)}`;
      if (secondes < defi.secondes) defi = null; // perdu : « Rejouer » le retente
    }

    const moi = ++passage;
    voix.couper();
    agir('demonter', { ouvert: false });
    bravo(son);
    rover.hocher(true);
    feter();
    panneau('bilan', `Remonté en ${duree(secondes)}`, `${fautes}. ${verdict}.`, [
      ['Fermer', fermer],
      difficile ? ['Rejouer', () => jouer(true)] : ['Rejouer', () => jouer()],
      ...(difficile ? [] : [['Plus dur', () => jouer(true)] as Bouton]),
      ['Défier quelqu’un', () => void defier(secondes, difficile)],
    ]);
    ecrire('panneau-mot', secret.reponse.replace('Un secret', `Secret ${rang + 1} sur ${SECRETS.length}`));
    await pause(1100); // le temps de la petite musique
    if (moi === passage && !dataset.fiche && (await voix.reciter(GAGNE))) void voix.reciter(secret, { muet: true });
  }

  async function defier(secondes: number, difficile: boolean) {
    const url = `${location.origin}/?defi=${secondes}${difficile ? '&dur' : ''}`;
    const text = `J’ai remonté le rover Perseverance en ${duree(secondes)}. Fais mieux.`;
    if (navigator.share && (await navigator.share({ text, url }).then(() => true, (e) => e.name === 'AbortError'))) return; // envoyé, ou tu as changé d'avis
    await navigator.clipboard.writeText(`${text} ${url}`).then(
      () => ecrire('panneau-mot', 'Le lien du défi est copié. Colle-le où tu veux.'),
      () => ecrire('panneau-mot', url),
    );
  }

  return {
    visiter,
    jouer,
    essayer,
    fermer,
    /** Quelqu'un t'a envoyé son temps. */
    relever(secondes: number, difficile: boolean) {
      defi = { secondes, difficile };
      const comment = difficile ? 'Sans les étiquettes, en' : 'En';
      panneau('defi', 'On te défie', `Remonte ce rover de la NASA. ${comment} moins de ${duree(secondes)}.`, [
        ['Plus tard', fermer],
        ['Relever le défi', () => jouer(difficile)],
      ]);
    },
    get enJeu() {
      return Boolean(partie?.attendue);
    },
    /** Les pièces à nommer pendant une partie : celles qui restent, ou aucune quand c'est « plus dur ». */
    get aNommer() {
      return partie!.difficile ? [] : partie!.restantes;
    },
    animer() {
      if (partie?.attendue) ecrire('panneau-temps', duree(partie.temps(performance.now())));
    },
  };
}
