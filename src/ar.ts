// Réalité augmentée dans Chrome sur Android (WebXR) : viser le sol, toucher, poser, ancrer.
import * as THREE from 'three';

export type EtatAR = 'cherche' | 'sol' | 'pose' | 'fin';

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Ce qu'on pose au sol. */
  objet: THREE.Object3D;
  /** Le HTML qui reste affiché par-dessus la caméra. */
  dessus: HTMLElement;
  surEtat: (etat: EtatAR) => void;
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
  let ancre: XRAnchor | undefined;
  const changer = (nouveau: EtatAR) => {
    if (nouveau !== etat) surEtat((etat = nouveau));
  };

  session.addEventListener('select', (e) => {
    if (etat === 'sol') demande = true; // posé à l'image suivante : une ancre ne se crée que pendant une image
    if (etat !== 'pose') return;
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
    objet.visible = true;
    objet.position.set(0, 0, 0);
    objet.rotation.set(0, 0, 0);
    changer('fin');
  });

  return {
    fonctions: session.enabledFeatures ?? [],
    quitter: () => session.end(),
    image(frame: XRFrame, camera: THREE.Camera) {
      if (etat === 'pose') {
        // ARCore corrige la position de l'ancre au fil des images : on la suit, sans toucher à l'orientation.
        const p = ancre && frame.getPose(ancre.anchorSpace, repere)?.transform.position;
        if (p) objet.position.set(p.x, p.y, p.z);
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
      objet.position.set(x, y, z);
      objet.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z) + 0.6; // de trois quarts, face à toi
      objet.visible = true;
      viseur.visible = false;
      touche.createAnchor?.()?.then(
        (a) => (ancre = a),
        () => {}, // sans ancre, le rover reste à sa position de départ
      );
      changer('pose');
    },
  };
}
