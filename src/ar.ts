// Réalité augmentée dans Chrome sur Android (WebXR) : viser le sol, toucher, poser, ancrer.
import * as THREE from 'three';

export type EtatAR = 'cherche' | 'sol' | 'pose' | 'perdu' | 'fin';

const TOLERANCE = 6; // images sans position avant de réagir : 0,1 à 0,2 s, trop court pour se voir

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Ce qu'on pose au sol. */
  objet: THREE.Object3D;
  /** Le HTML qui reste affiché par-dessus la caméra. */
  dessus: HTMLElement;
  surEtat: (etat: EtatAR, avant: EtatAR | null) => void;
  /** Un toucher une fois le rover posé. */
  surToucher: (rayon: THREE.Raycaster) => void;
}

export async function arDisponible() {
  try {
    return (await navigator.xr?.isSessionSupported('immersive-ar')) ?? false;
  } catch {
    return false;
  }
}

export async function entrerEnAR({ renderer, scene, objet, dessus, surEtat, surToucher }: Options) {
  const session = await navigator.xr!.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'anchors'],
    domOverlay: { root: dessus },
  });
  objet.visible = false; // avant la première image, sinon il apparaît autour de toi
  session.addEventListener('end', () => (objet.visible = true)); // dès maintenant : tu peux ressortir avant que tout soit prêt
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);
  const repere = renderer.xr.getReferenceSpace()!;
  const source = await session.requestHitTestSource!({ space: await session.requestReferenceSpace('viewer') });

  const viseur = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.12, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fbfcfc', toneMapped: false }),
  );
  viseur.visible = false;
  scene.add(viseur);

  let etat: EtatAR | null = null;
  let demande = false;
  let sansPosition = 0;
  let posee = 0;
  let decalage: number | null = null; // entre le cap du rover et celui de son ancre
  const depart = new THREE.Vector3();
  const mesures = { pertes: 0, saut: 0, ecart: 0 }; // en mètres, depuis la pose
  let ancre: XRAnchor | undefined;
  let poses = 0; // l'ancre d'une pose précédente peut encore arriver : on la reconnaît à son numéro
  const changer = (nouveau: EtatAR) => {
    if (nouveau === etat) return;
    const avant = etat;
    surEtat((etat = nouveau), avant);
  };

  session.addEventListener('select', (e) => {
    if (etat === 'sol') demande = true; // posé à l'image suivante : une ancre ne se crée que pendant une image
    if (etat !== 'pose' || performance.now() - posee < 1000) return; // un double toucher à la pose ne choisit pas une pièce
    const rayon = e.frame.getPose(e.inputSource.targetRaySpace, repere)?.transform.matrix;
    if (!rayon) return;
    const m = new THREE.Matrix4().fromArray(rayon);
    const lancer = new THREE.Raycaster();
    lancer.ray.origin.setFromMatrixPosition(m);
    lancer.ray.direction.set(0, 0, -1).transformDirection(m);
    surToucher(lancer);
  });

  session.addEventListener('end', () => {
    scene.remove(viseur);
    objet.position.set(0, 0, 0);
    objet.rotation.set(0, 0, 0);
    changer('fin');
  });

  return {
    /** Pour le panneau ?diag : ce que le suivi du téléphone a fait subir au rover. */
    get bilan() {
      const cm = (m: number) => `${Math.round(m * 100)} cm`;
      return `${etat}, repères perdus ${mesures.pertes} fois, ${ancre ? 'ancré' : 'sans ancre'}, écart ${cm(mesures.ecart)}, plus grand saut ${cm(mesures.saut)} (${session.enabledFeatures?.join(' ')})`;
    },
    quitter: () => session.end(),
    /** Reprend le rover en main : on vise de nouveau. */
    replacer() {
      poses++;
      ancre?.delete();
      ancre = undefined;
      decalage = null;
      demande = false;
      sansPosition = 0;
      objet.visible = false;
      changer('cherche');
    },
    image(frame: XRFrame, camera: THREE.Camera) {
      if (etat === 'pose' || etat === 'perdu') {
        // Sans la position du téléphone, le rover resterait collé à l'écran et avancerait avec toi : on l'efface.
        sansPosition = frame.getViewerPose(repere) ? 0 : sansPosition + 1;
        objet.visible = sansPosition < TOLERANCE;
        if (sansPosition === TOLERANCE) mesures.pertes++;
        changer(objet.visible ? 'pose' : 'perdu');
        // ARCore recale son monde au fil des images, et l'ancre avec : on suit sa place et son cap, sinon le rover glisse ou tourne.
        const a = ancre && frame.getPose(ancre.anchorSpace, repere)?.transform;
        if (a) {
          const p = a.position;
          const cap = Math.atan2(a.matrix[8], a.matrix[10]);
          decalage ??= objet.rotation.y - cap;
          objet.rotation.y = cap + decalage;
          mesures.saut = Math.max(mesures.saut, objet.position.distanceTo(p));
          mesures.ecart = depart.distanceTo(p);
          objet.position.set(p.x, p.y, p.z);
        }
        return;
      }
      // Une surface horizontale tournée vers le haut, pas un mur.
      const touche = frame.getHitTestResults(source!).find((t) => (t.getPose(repere)?.transform.matrix[5] ?? 0) > 0.9);
      viseur.visible = !!touche;
      changer(touche ? 'sol' : 'cherche');
      if (!touche) return;
      const { x, y, z } = touche.getPose(repere)!.transform.position;
      viseur.position.set(x, y, z);
      if (!demande) return;
      objet.position.copy(depart.set(x, y, z));
      objet.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z) + 0.6; // de trois quarts, face à toi
      objet.visible = true;
      posee = performance.now();
      viseur.visible = false;
      const numero = ++poses;
      touche.createAnchor?.()?.then(
        (a) => (numero === poses ? (ancre = a) : a.delete()),
        () => {}, // sans ancre, le rover reste à sa position de départ
      );
      changer('pose');
    },
  };
}
