// Deux façons de faire connaissance : la visite, pour qui n'y connaît rien, et le jeu, où tu remontes le rover. Elles partagent un panneau.
import { $, ecrire, memoire } from './dom.ts';
import { creerPartie, duree, PENALITE, type Partie } from './jeu.ts';
import { t } from './langue.ts';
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

const DE_PLUS = t(`${PENALITE} secondes de plus.`, `${PENALITE} more seconds.`); // le prix d'une erreur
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
    ecrire('choix-titre', oui ? t('Ta réponse', 'Your answer') : t('Voir une pièce', 'See a part'));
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
    const boutons: Bouton[] = [[t('Quitter', 'Exit'), fermer], ...(n ? [[t('Retour', 'Back'), () => void visiter(n - 1, false)] as Bouton] : []), [t('Suite', 'Next'), suite]];
    panneau('visite', `${n + 1} ${t('sur', 'of')} ${VISITE.length}`, '', boutons, (n + 1) / VISITE.length);
    const finie = voix.reciter(etape, { question: etape.question, reste: true });
    agir(...etape.action!);
    if (!(await finie) || !seule) return; // tu as touché une pièce, ou changé d'étape : « Suite » attend que tu sois prêt
    await pause(1200);
    if (moi === passage && !dataset.fiche) suite(); // une pièce touchée pendant le silence : elle a la parole
  }

  function conclure() {
    passage++;
    voix.couper();
    panneau('bilan', t('Tu me connais, maintenant', 'Now you know me'), t('Je suis en dix-sept morceaux. Tu me remontes, ou tu me poses chez toi ?', 'I’m in seventeen pieces. Will you rebuild me, or put me in your room?'), [
      [t('Fermer', 'Close'), fermer],
      [t('Poser chez moi', 'View in room'), poser],
      [t('Je te remonte', 'I’ll rebuild you'), () => jouer()],
    ]);
  }

  // --- Le jeu ---

  function jouer(difficile = false) {
    passage++;
    agir('demonter', { ouvert: true });
    partie = creerPartie(difficile, performance.now());
    demander(t(`Touche la pièce dont je parle. Une erreur coûte ${PENALITE} secondes.`, `Tap the part I’m talking about. A mistake costs ${PENALITE} seconds.`));
  }

  function demander(mot: string) {
    const { rang, total, attendue } = partie!;
    const indice = INDICE[attendue!];
    panneau('jeu', t(`Pièce ${rang + 1} sur ${total}`, `Part ${rang + 1} of ${total}`), indice.reponse, [[t('Arrêter', 'Stop'), fermer], [t('Montre-moi', 'Show me'), aider]], rang / total);
    ecrire('panneau-mot', mot);
    void voix.reciter(indice, { muet: true });
  }

  /** « Montre-moi » compte comme une erreur, et fait luire la bonne pièce. */
  function aider() {
    if (rover.designee) return; // elle brille déjà
    partie!.essayer('', performance.now());
    rover.designer(partie!.attendue!);
    ecrire('panneau-mot', t(`C’est celle qui brille. ${DE_PLUS}`, `It’s the one glowing. ${DE_PLUS}`));
  }

  /** `ids` : ce qu'il y a sous ton doigt, le plus probable d'abord. */
  function essayer(ids: string[]) {
    const attendue = partie?.attendue;
    if (!attendue || !ids.length || tropTot()) return;
    const libres = ids.filter((id) => !rover.pieces.find((p) => p.id === id)!.posee);
    if (!libres.length) return ecrire('panneau-mot', t('Cette pièce est déjà en place.', 'That part is already in place.'));
    const id = libres.includes(attendue) ? attendue : libres[0];
    if (id === 'roues') return ecrire('panneau-mot', t('Mes roues sont déjà en place.', 'My wheels are already in place.'));
    const son = voix.preparer();
    const posees = partie!.essayer(id, performance.now());
    if (!posees) {
      rate(son);
      rover.hocher(false);
      navigator.vibrate?.([40, 60, 40]);
      if (partie!.aider) rover.designer(attendue);
      const role = INDICE[id]?.reponse.split(t(' : ', ': ')).at(-1)!;
      const lecon = role ? `${t('Non, ça, c’est', 'No, that’s')} ${role[0].toLowerCase()}${role.slice(1)}` : t('Non, pas celle-là.', 'No, not that one.');
      return ecrire('panneau-mot', `${lecon} ${partie!.aider ? t('La bonne brille.', 'The right one is glowing.') : DE_PLUS}`);
    }
    posees.forEach(rover.reposer);
    clac(son, partie!.serie - 1);
    navigator.vibrate?.(20);
    if (partie!.attendue) demander(`${nom(id)}, ${t('en place', 'in place')}.`);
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

    const fautes = erreurs ? `${erreurs} ${t('erreur', 'mistake')}${erreurs > 1 ? 's' : ''}` : t('Sans une erreur', 'Not one mistake');
    let verdict = `${t('Ton record reste', 'Your record is still')} ${duree(ancien)}`;
    if (secondes < ancien) verdict = ancien === Infinity ? t('C’est ton premier record', 'That’s your first record') : `${t('Record battu : tu étais à', 'New record: you were at')} ${duree(ancien)}`;
    if (defi?.difficile === difficile) {
      verdict = `${secondes < defi.secondes ? t('Défi gagné :', 'Challenge won:') : t('Défi perdu :', 'Challenge lost:')} ${t('il fallait moins de', 'it took less than')} ${duree(defi.secondes)}`;
      if (secondes < defi.secondes) defi = null; // perdu : « Rejouer » le retente
    }

    const moi = ++passage;
    voix.couper();
    agir('demonter', { ouvert: false });
    bravo(son);
    rover.hocher(true);
    feter();
    panneau('bilan', `${t('Remonté en', 'Rebuilt in')} ${duree(secondes)}`, `${fautes}. ${verdict}.`, [
      [t('Fermer', 'Close'), fermer],
      [t('Rejouer', 'Play again'), () => jouer(difficile)],
      ...(difficile ? [] : [[t('Plus dur', 'Harder'), () => jouer(true)] as Bouton]),
      [t('Défier quelqu’un', 'Challenge someone'), () => void defier(secondes, difficile)],
    ]);
    ecrire('panneau-mot', secret.reponse.replace(t('Un secret', 'A secret'), `Secret ${rang + 1} ${t('sur', 'of')} ${SECRETS.length}`));
    await pause(1100); // le temps de la petite musique
    if (moi === passage && !dataset.fiche && (await voix.reciter(GAGNE))) void voix.reciter(secret, { muet: true });
  }

  async function defier(secondes: number, difficile: boolean) {
    const url = `${location.origin}${location.pathname}?defi=${secondes}${difficile ? '&dur' : ''}`;
    const text = t(`J’ai remonté le rover Perseverance en ${duree(secondes)}. Fais mieux.`, `I rebuilt the Perseverance rover in ${duree(secondes)}. Beat that.`);
    if (navigator.share && (await navigator.share({ text, url }).then(() => true, (e) => e.name === 'AbortError'))) return; // envoyé, ou tu as changé d'avis
    await navigator.clipboard.writeText(`${text} ${url}`).then(
      () => ecrire('panneau-mot', t('Le lien du défi est copié. Colle-le où tu veux.', 'Challenge link copied. Paste it anywhere.')),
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
      const comment = difficile ? t('Sans les étiquettes, en moins de', 'Without the labels, in under') : t('En moins de', 'In under');
      panneau('defi', t('On te défie', 'You’ve been challenged'), `${t('Remonte ce rover de la NASA.', 'Rebuild this NASA rover.')} ${comment} ${duree(secondes)}.`, [
        [t('Plus tard', 'Later'), fermer],
        [t('Relever le défi', 'Take the challenge'), () => jouer(difficile)],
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
