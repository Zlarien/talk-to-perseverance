// La page « Pourquoi ce projet ? » : le dessin suit ta lecture, et ton niveau est le même que chez le rover.
import { $, memoire } from './dom.ts';
import { t } from './langue.ts';
import './pourquoi.css';

for (const bouton of document.querySelectorAll<HTMLInputElement>('#niveaux input')) {
  if (bouton.value === memoire.lire('niveau')) bouton.checked = true;
  bouton.onchange = () => memoire.ecrire('niveau', bouton.value);
}

// Chaque question dit quelle vue elle demande : la dernière qui passe sous le milieu de l'écran l'emporte.
const lecture = new IntersectionObserver(
  (passages) => {
    for (const { isIntersecting, target } of passages) if (isIntersecting) $('dessin').dataset.vue = (target as HTMLElement).dataset.vue;
  },
  { rootMargin: '-60% 0px -39% 0px' },
);
for (const question of document.querySelectorAll('#plan > [data-vue]')) lecture.observe(question);

const RESUME = t(
  `Mohamed-Zayim Ahamada Soilihi, en troisième année d’informatique (Évry Paris-Saclay) et étudiant à 42 Paris, cherche un stage de 3 mois en développement informatique, en Île-de-France, dès la mi-avril 2027.
Son projet : un rover de la NASA qui parle, se démonte et se pose dans ton salon. ${location.origin}
CV : https://portfolio.buildaitoday.dev/cv.pdf
Contact : mohamed@buildaitoday.dev`,
  `Mohamed-Zayim Ahamada Soilihi, a third-year computer science student (Évry Paris-Saclay), also at 42 Paris, is looking for a software development internship in the Paris area, 3 months from mid-April 2027.
His project: a NASA rover that talks, comes apart and stands in your living room. ${location.origin}/en
CV: https://portfolio.buildaitoday.dev/cv-en.pdf
Contact: mohamed@buildaitoday.dev`,
);
$('copier').onclick = () =>
  navigator.clipboard.writeText(RESUME).then(
    () => ($('copie').textContent = t('Copié : le nom, le stage, le projet, le CV et l’adresse.', 'Copied: name, internship, project, CV and address.')),
    () => ($('copie').textContent = RESUME),
  );
