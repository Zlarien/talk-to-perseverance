// « Je te remonte » : le rover dit à quoi sert une pièce, tu la retrouves, elle reprend sa place. Ici, les règles seulement : ni 3D, ni son.

/** L'ordre du montage : du sol vers le haut, puis le bras. Une vue éclatée sans ordre gêne ceux qui montent (Heiser et al., 2004). */
const ORDRE = ['suspension', 'corps', 'hazcams', 'rimfax', 'generateur', 'antennes', 'mat', 'mastcamz', 'navcams', 'supercam', 'bras', 'tourelle', 'pixl', 'sherloc', 'foreuse'];

/** Les petites pièces reviennent avec celle qui les porte, sauf quand le jeu les demande une par une. */
const PORTEE_PAR: Record<string, string> = {
  hazcams: 'corps',
  rimfax: 'corps',
  navcams: 'mat',
  mastcamz: 'supercam',
  microphones: 'supercam',
  pixl: 'tourelle',
  sherloc: 'tourelle',
};

export const PENALITE = 5; // secondes ajoutées à chaque erreur

/** `difficile` : les quinze pièces, au lieu de neuf. `debut` : l'heure, en millisecondes. */
export function creerPartie(difficile: boolean, debut: number) {
  const demandees = ORDRE.filter((id) => difficile || !PORTEE_PAR[id]);
  let rang = 0;
  let erreurs = 0;
  let serie = 0; // les bonnes réponses d'affilée
  let rates = 0; // les erreurs sur la pièce attendue
  let fin = 0;

  return {
    difficile,
    total: demandees.length,
    get rang() {
      return rang;
    },
    get erreurs() {
      return erreurs;
    },
    get serie() {
      return serie;
    },
    /** Après deux erreurs sur la même pièce, on la montre : personne ne reste bloqué. */
    get aider() {
      return rates >= 2;
    },
    get attendue(): string | null {
      return demandees[rang] ?? null;
    },
    get restantes() {
      return demandees.slice(rang);
    },
    /** En secondes entières, pénalités comprises. */
    temps(maintenant: number) {
      return Math.floor(((fin || maintenant) - debut) / 1000) + erreurs * PENALITE;
    },
    /** Rend les pièces qui reprennent leur place, ou rien si ce n'était pas la bonne. */
    essayer(id: string, maintenant: number): string[] | null {
      if (id !== demandees[rang]) {
        erreurs++;
        rates++;
        serie = 0;
        return null;
      }
      rang++;
      serie++;
      rates = 0;
      if (rang === demandees.length) fin = maintenant;
      return [id, ...Object.keys(PORTEE_PAR).filter((p) => PORTEE_PAR[p] === id && !demandees.includes(p))];
    },
  };
}
export type Partie = ReturnType<typeof creerPartie>;

/** 41 s, 1 min 12 s. */
export const duree = (secondes: number) => (secondes < 60 ? `${secondes} s` : `${Math.floor(secondes / 60)} min ${secondes % 60} s`);
