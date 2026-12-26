// La langue de la page : celle de sa balise <html>. Dans un terminal, `en` à la fin de la commande.
export const EN = (globalThis.document?.documentElement.lang ?? process.argv.at(-1)) === 'en';

/** Le texte dans la langue de la page. */
export const t = (francais: string, anglais: string) => (EN ? anglais : francais);
