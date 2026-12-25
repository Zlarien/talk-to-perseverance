// Les petits outils que toute la page partage.

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** « 27 mm », « combien ? » : à la française, ces espaces ne se coupent pas en fin de ligne. */
export const insecable = (texte: string) => texte.replace(/(?<=[\d«]) | (?=[»:;?!])/g, '\u00a0');

/** N'écrit que ce qui change : un lecteur d'écran relirait le reste. */
export function ecrire(id: string, texte: string) {
  const voulu = insecable(texte);
  if ($(id).textContent !== voulu) $(id).textContent = voulu;
}

/** Ce que ton navigateur retient d'une visite à l'autre : ton niveau, tes records. Rien ne quitte ton appareil, et rien ne casse si c'est interdit. */
export const memoire = {
  lire(cle: string) {
    try {
      return localStorage.getItem(cle);
    } catch {
      return null;
    }
  },
  ecrire(cle: string, valeur: string) {
    try {
      localStorage.setItem(cle, valeur);
    } catch {} // stockage interdit : on recommence à zéro la prochaine fois
  },
};
