// Le modèle de la NASA, découpé en pièces qui savent se démonter, venir devant toi et changer de taille.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MAIN, PIECES, TETE } from './pieces.ts';

export const MAQUETTE = 1 / 7; // 2,7 m de large deviennent 39 cm
const DEMI_VIE = 0.16; // secondes pour parcourir la moitié du chemin restant
const BLEU = new THREE.Color('#2f8fe0');
const COU = new THREE.Vector3(-0.55, 1.84, 0.7); // la tête pivote autour de ce point
const HAUT = new THREE.Vector3(0, 1, 0);

export interface PieceVivante {
  id: string;
  groupe: THREE.Group;
  centre: THREE.Vector3;
  ecart: THREE.Vector3;
  boite: THREE.Box3;
  /** Où pointe le repère, par rapport au centre. */
  accroche: THREE.Vector3;
  materiaux: THREE.MeshStandardMaterial[];
  voile: number;
  eclat: number;
}

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function chargerRover(surProgres: (ratio: number) => void) {
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('/modeles/rover.glb', (e) => surProgres(e.total ? e.loaded / e.total : 0));

  const ancrage = new THREE.Group(); // le point au sol, déplacé par la réalité augmentée
  const corps = new THREE.Group(); // le rover lui-même : taille et recul
  ancrage.add(corps);
  corps.add(gltf.scene);
  corps.updateMatrixWorld(true);

  // three.js retire les points des noms de nœuds : l'original reste dans userData.
  const noeuds = new Map<string, THREE.Object3D>();
  gltf.scene.traverse((o) => o.userData.name && noeuds.set(o.userData.name, o));

  const groupes = PIECES.map((p) => {
    const groupe = new THREE.Group();
    groupe.name = p.id;
    corps.add(groupe);
    // attach garde la position dans le monde, même si le parent du nœud part dans une autre pièce.
    for (const nom of p.noeuds) groupe.attach(noeuds.get(nom)!);
    return groupe;
  });

  const pieces: PieceVivante[] = PIECES.map((p, i) => {
    const groupe = groupes[i];
    const boite = new THREE.Box3().setFromObject(groupe);
    const centre = boite.getCenter(new THREE.Vector3());
    for (const enfant of groupe.children) enfant.position.sub(centre);
    groupe.position.copy(centre);

    // Une copie des matériaux par pièce, pour en voiler une sans toucher aux autres.
    const copies = new Map<string, THREE.MeshStandardMaterial>();
    groupe.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      const origine = o.material as THREE.MeshStandardMaterial;
      if (!copies.has(origine.uuid)) {
        const copie = origine.clone();
        copie.emissive.copy(BLEU);
        copie.emissiveIntensity = 0;
        copie.forceSinglePass = true; // sinon une pièce voilée se dessine deux fois
        copies.set(origine.uuid, copie);
      }
      o.material = copies.get(origine.uuid)!;
    });
    const ecart = new THREE.Vector3(...p.ecart);
    const accroche = p.accroche ? new THREE.Vector3(...p.accroche).sub(centre) : new THREE.Vector3();
    return { id: p.id, groupe, centre, ecart, boite, accroche, materiaux: [...copies.values()], voile: 0, eclat: 0 };
  });
  corps.remove(gltf.scene);

  // L'objectif de SuperCam a son propre matériau : c'est l'œil qui s'allume quand le rover parle.
  const oeil: THREE.MeshStandardMaterial[] = [];
  noeuds.get('lens')!.traverse((o) => {
    if (o instanceof THREE.Mesh) oeil.push((o.material = o.material.clone()));
  });
  pieces.find((p) => p.id === 'supercam')!.materiaux.push(...oeil);

  const sol = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.38 }));
  sol.receiveShadow = true;
  const soleil = new THREE.DirectionalLight('#fff4e6', 2.4);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  soleil.shadow.radius = 5;
  soleil.shadow.autoUpdate = false; // recalculée seulement quand quelque chose bouge
  corps.add(sol);
  ancrage.add(soleil, soleil.target);

  // --- L'état voulu ; animer() s'en rapproche à chaque image. ---
  let demonte = false;
  let ouverture = calme ? 0 : 1; // le rover s'assemble à l'arrivée
  let montree: string | null = null;
  let ensemble: string[] = [];
  let echelle = 1;
  let face = 0;
  let temps = 0;
  const recul = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const vitrine = { position: new THREE.Vector3(), taille: 1, enPlace: true };

  const v = new THREE.Vector3();
  const dernierSol = new THREE.Vector3();
  let dernierCap = 0;
  const cible = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const regard = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  corps.scale.setScalar(echelle);
  eclairer();

  function eclairer() {
    const e = corps.scale.x;
    soleil.position.set(1.8, 8, 2.6).multiplyScalar(e).add(corps.position);
    soleil.target.position.copy(corps.position);
    const c = soleil.shadow.camera;
    c.left = c.bottom = -3.6 * e;
    c.right = c.top = 3.6 * e;
    c.near = 0.5 * e;
    c.far = 14 * e;
    c.updateProjectionMatrix();
    soleil.shadow.normalBias = 0.02 * e;
    soleil.shadow.needsUpdate = true;
  }

  function voiler(p: PieceVivante, voile: number, eclat: number) {
    p.voile = voile;
    p.eclat = eclat;
    const transparent = voile > 0.01;
    for (const m of p.materiaux) {
      if (m.transparent !== transparent) {
        m.transparent = transparent;
        m.depthWrite = !transparent;
        m.needsUpdate = true;
      }
      m.opacity = 1 - 0.9 * voile;
      m.emissiveIntensity = eclat;
    }
  }

  return {
    objet: ancrage,
    pieces,
    get demonte() {
      return demonte;
    },
    get montree() {
      return montree;
    },
    get echelle() {
      return echelle;
    },
    /** Les pièces à nommer à l'écran, la plus importante d'abord. */
    get aNommer(): string[] {
      if (montree) return [montree];
      return demonte ? PIECES.map((p) => p.id).filter((id) => id !== 'microphones') : []; // 1 cm : invisible à cette distance
    },

    demonter(ouvert: boolean) {
      montree = null;
      demonte = ouvert;
    },

    /** Isole une pièce. Petite, elle vient devant toi avec celles qui l'entourent ; grande, elle s'allume à sa place. */
    montrer(id: string, camera: THREE.PerspectiveCamera) {
      montree = id;
      ensemble = [TETE, MAIN].find((e) => e.includes(id)) ?? [id];
      const boite = new THREE.Box3();
      for (const p of pieces) if (ensemble.includes(p.id)) boite.union(p.boite);
      boite.getCenter(pivot);
      const rayon = boite.getSize(v).length() / 2;
      const oeil = corps.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const versRover = new THREE.Vector3(0, 1.1, 0).sub(oeil);
      const distance = versRover.length();
      const [largeur, , , , , hauteur] = camera.projectionMatrix.elements;
      const demi = distance / Math.max(largeur, hauteur); // la moitié de l'écran, à la distance du rover
      vitrine.enPlace = rayon > Math.min(0.45 * demi, 1); // au-delà d'un mètre (corps, roues, bras), c'est le rover lui-même
      vitrine.position.copy(oeil).addScaledVector(versRover, 0.5);
      // Elle occupe la même place à l'écran quelle que soit la distance ; à taille réelle, on ne l'agrandit jamais.
      vitrine.taille = Math.min((0.55 * demi * 0.5) / rayon, echelle === 1 && ancrage.userData.ar ? 1 : Infinity);
      // La pièce demandée se tourne vers toi, puis oscille : on ne la perd jamais de vue.
      const cote = pieces.find((p) => p.id === id)!.centre.clone().sub(pivot);
      const devant = Math.hypot(cote.x, cote.z) > 0.05 ? Math.atan2(cote.x, cote.z) : 0;
      face = Math.atan2(oeil.x - vitrine.position.x, oeil.z - vitrine.position.z) - devant;
      temps = 0;
    },

    /** Taille réelle ou maquette. En grand, le rover recule pour ne pas t'avaler. */
    dimensionner(e: number, camera: THREE.Camera) {
      echelle = e;
      montree = null;
      recul.set(0, 0, 0);
      if (e !== 1) return;
      const oeil = ancrage.worldToLocal(camera.getWorldPosition(new THREE.Vector3())).setY(0);
      const distance = Math.max(oeil.length(), 0.01);
      recul.copy(oeil).multiplyScalar(-Math.max(0, 3.8 - distance) / distance);
    },

    /** Remet tout à zéro et rejoue l'assemblage, à la taille demandée. */
    arriver(e: number) {
      demonte = false;
      montree = null;
      echelle = e;
      recul.set(0, 0, 0);
      corps.position.set(0, 0, 0);
      corps.scale.setScalar(e);
      if (!calme) for (const p of pieces) p.groupe.position.copy(p.centre).add(p.ecart);
      eclairer();
    },

    /** Prépare les deux versions des matériaux, pour que la première pièce montrée ne fasse pas sauter l'image. */
    async prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      for (const p of pieces) voiler(p, 1, 0);
      await renderer.compileAsync(scene, camera);
      for (const p of pieces) voiler(p, 0, 0);
      await renderer.compileAsync(scene, camera);
      if (ouverture) for (const p of pieces) p.groupe.position.copy(p.centre).add(p.ecart);
    },

    toucher(rayon: THREE.Raycaster): string | null {
      let objet: THREE.Object3D | null = rayon.intersectObjects(pieces.filter((p) => p.voile < 0.5).map((p) => p.groupe))[0]?.object ?? null;
      while (objet && !pieces.some((p) => p.groupe === objet)) objet = objet.parent;
      return objet?.name ?? null;
    },

    animer(dt: number, camera: THREE.Camera, voix: number) {
      const k = 1 - 2 ** (-dt / DEMI_VIE);
      // À taille réelle, on écarte moins : les pièces du haut passeraient à travers le plafond.
      const voulue = demonte ? (ancrage.userData.ar && echelle === 1 ? 0.45 : 1) : 0;
      ouverture += (voulue - ouverture) * k;

      if (Math.abs(corps.scale.x - echelle) > 1e-4 || corps.position.distanceToSquared(recul) > 1e-6) {
        corps.scale.setScalar(corps.scale.x + (echelle - corps.scale.x) * k);
        corps.position.lerp(recul, k);
        eclairer();
      }

      // La tête suit ton regard tant qu'elle est sur le mât.
      const toi = corps.worldToLocal(camera.getWorldPosition(v)).sub(COU);
      const lacet = THREE.MathUtils.clamp(Math.atan2(toi.x, toi.z), -2.4, 2.4);
      const tangage = THREE.MathUtils.clamp(Math.atan2(toi.y, Math.hypot(toi.x, toi.z)), -0.5, 0.6);
      const libre = 1 - Math.min(1, ouverture * 2);
      regard.setFromEuler(angles.set(-tangage * libre, lacet * libre, 0));

      if (!calme) temps += dt;
      let mouvement = Math.max(ancrage.position.distanceToSquared(dernierSol), (ancrage.rotation.y - dernierCap) ** 2);

      for (const p of pieces) {
        const enVitrine = montree !== null && !vitrine.enPlace && ensemble.includes(p.id);
        let taille = 1;
        p.groupe.traverse((o) => (o.castShadow = !enVitrine)); // une pièce qui flotte ferait au sol une ombre coupée
        if (enVitrine) {
          rotation.setFromAxisAngle(HAUT, face + 0.6 * Math.sin(temps * 0.8));
          taille = vitrine.taille;
          cible.copy(p.centre).sub(pivot).multiplyScalar(taille).applyQuaternion(rotation).add(vitrine.position);
        } else if (TETE.includes(p.id)) {
          rotation.copy(regard);
          cible.copy(p.centre).sub(COU).applyQuaternion(rotation).add(COU).addScaledVector(p.ecart, ouverture);
        } else {
          rotation.identity();
          cible.copy(p.centre).addScaledVector(p.ecart, ouverture);
        }
        mouvement = Math.max(mouvement, p.groupe.position.distanceToSquared(cible));
        p.groupe.position.lerp(cible, k);
        p.groupe.quaternion.slerp(rotation, k);
        p.groupe.scale.setScalar(p.groupe.scale.x + (taille - p.groupe.scale.x) * k);

        const voile = montree && !ensemble.includes(p.id) ? 1 : 0;
        const eclat = p.id === montree ? 0.42 : 0;
        const nouveauVoile = Math.abs(p.voile - voile) < 0.005 ? voile : p.voile + (voile - p.voile) * k;
        const nouvelEclat = Math.abs(p.eclat - eclat) < 0.005 ? eclat : p.eclat + (eclat - p.eclat) * k;
        if (nouveauVoile !== p.voile || nouvelEclat !== p.eclat) voiler(p, nouveauVoile, nouvelEclat);
        if (p.id === 'supercam') for (const m of oeil) m.emissiveIntensity = Math.max(p.eclat, voix * 1.6);
      }

      sol.material.opacity += ((montree ? 0.12 : 0.38) - sol.material.opacity) * k;
      if (mouvement > 1e-6) {
        dernierSol.copy(ancrage.position);
        dernierCap = ancrage.rotation.y;
        soleil.shadow.needsUpdate = true;
      }
    },
  };
}

export type Rover = Awaited<ReturnType<typeof chargerRover>>;
