// Les repères d'une vue éclatée : un point sur la pièce, un trait, et une plaque rangée en colonne sur le côté.
// Dessinés dans la scène 3D plutôt qu'en HTML, pour rester collés aux pièces quand le téléphone bouge.
import * as THREE from 'three';
import { PIECES } from './pieces.ts';
import type { PieceVivante } from './rover.ts';

// Tout est en pixels CSS, quelle que soit la distance.
const PLAQUE = 22;
const INTERLIGNE = 6;
const MARGE = 36; // entre la pièce la plus à l'extérieur et la colonne de plaques
const TRAIT = 1.5;
const POINT = 3;
const HAUT = new THREE.Vector3(0, 1, 0);

const dessus = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false };

function creerPlaque(texte: string) {
  const toile = document.createElement('canvas');
  const c = toile.getContext('2d')!;
  const police = '700 42px B612, sans-serif';
  c.font = police;
  toile.width = Math.ceil(c.measureText(texte).width) + 44;
  toile.height = 76;
  c.fillStyle = '#fbfcfc';
  c.fillRect(0, 0, toile.width, toile.height);
  c.font = police; // changer la largeur a remis le contexte à zéro
  c.textBaseline = 'middle';
  c.fillStyle = '#1b2328';
  c.fillText(texte, 22, 41);
  const map = new THREE.CanvasTexture(toile);
  map.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, ...dessus }));
  plaque.renderOrder = 12;
  return { plaque, largeur: (PLAQUE * toile.width) / toile.height };
}

export async function creerReperes(pieces: PieceVivante[]) {
  await document.fonts.load('700 42px B612').catch(() => {}); // polices bloquées : celle du système la remplace
  const groupe = new THREE.Group();
  const matiere = new THREE.MeshBasicMaterial({ color: '#fbfcfc', ...dessus });
  const formeTrait = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const formePoint = new THREE.SphereGeometry(1, 12, 8);

  const reperes = PIECES.map((p) => {
    const trait = new THREE.Mesh(formeTrait, matiere);
    const point = new THREE.Mesh(formePoint, matiere);
    trait.renderOrder = 10;
    point.renderOrder = 11;
    const tout = new THREE.Group();
    const { plaque, largeur } = creerPlaque(p.nom);
    tout.add(trait, point, plaque);
    tout.visible = false;
    groupe.add(tout);
    const piece = pieces.find((x) => x.id === p.id)!;
    // x, y : l'accroche à l'écran. dx, dy : de l'accroche à la plaque. u : la taille d'un pixel à cette profondeur.
    return { piece, tout, trait, point, plaque, largeur, ancre: new THREE.Vector3(), x: 0, y: 0, dx: 0, dy: 0, u: 0, cote: 1, nouveau: true };
  });

  const vue = new THREE.Vector3();
  const coin = new THREE.Vector3();
  const droite = new THREE.Vector3();
  const haut = new THREE.Vector3();

  return {
    groupe,
    /** `ids` : les pièces à nommer. `k` : la part du chemin parcourue à cette image, pour que les plaques glissent. */
    suivre(camera: THREE.PerspectiveCamera, ids: string[], k: number) {
      const p = camera.projectionMatrix.elements;
      const pixel = 2 / (p[5] * innerHeight); // un pixel CSS, vu à un mètre
      droite.setFromMatrixColumn(camera.matrixWorld, 0);
      haut.setFromMatrixColumn(camera.matrixWorld, 1);

      const vus = reperes.filter((r) => {
        r.nouveau = !r.tout.visible;
        r.tout.visible = false;
        if (!ids.includes(r.piece.id)) return false;
        r.ancre.copy(r.piece.accroche).applyMatrix4(r.piece.groupe.matrixWorld);
        vue.copy(r.ancre).applyMatrix4(camera.matrixWorldInverse);
        if (vue.z >= 0) return false; // derrière toi
        r.u = -vue.z * pixel;
        // Depuis le centre de l'écran, qui n'est pas toujours dans l'axe de la caméra.
        r.x = vue.x / r.u - (p[8] * innerWidth) / 2;
        r.y = vue.y / r.u - (p[9] * innerHeight) / 2;
        if (Math.abs(r.x) > innerWidth / 2 || Math.abs(r.y) > innerHeight / 2) return false;
        // La zone morte évite qu'une plaque saute d'un côté à l'autre quand sa pièce est au milieu.
        if (r.nouveau || Math.abs(r.x) > 14) r.cote = Math.sign(r.x) || 1;
        return (r.tout.visible = true);
      });

      for (const cote of [-1, 1]) {
        const colonne = vus.filter((r) => r.cote === cote).sort((a, b) => b.y - a.y);
        const bord = Math.max(...colonne.map((r) => r.x * cote)) + MARGE;
        // Chaque plaque descend juste assez pour ne pas toucher la précédente, puis la colonne se recentre.
        const hauteurs: number[] = [];
        for (const r of colonne) hauteurs.push(Math.min(r.y, (hauteurs.at(-1) ?? Infinity) - PLAQUE - INTERLIGNE));
        const recentrage = colonne.reduce((s, r, i) => s + r.y - hauteurs[i], 0) / colonne.length;

        colonne.forEach((r, i) => {
          const dx = cote * Math.min(bord, innerWidth / 2 - r.largeur - 8) - r.x;
          const dy = hauteurs[i] + recentrage - r.y;
          r.dx += (dx - r.dx) * (r.nouveau ? 1 : k);
          r.dy += (dy - r.dy) * (r.nouveau ? 1 : k);

          coin.copy(r.ancre).addScaledVector(droite, r.dx * r.u).addScaledVector(haut, r.dy * r.u);
          r.plaque.position.copy(coin);
          r.plaque.center.set(cote > 0 ? 0 : 1, 0.5);
          r.plaque.scale.set(r.largeur * pixel, PLAQUE * pixel, 1);
          r.point.position.copy(r.ancre);
          r.point.scale.setScalar(POINT * r.u);
          r.trait.position.copy(r.ancre);
          const longueur = coin.sub(r.ancre).length();
          r.trait.quaternion.setFromUnitVectors(HAUT, coin.normalize());
          r.trait.scale.set(TRAIT * r.u, longueur, TRAIT * r.u);
        });
      }
    },
  };
}
