// Le modèle de la NASA, découpé en pièces qui savent se démonter, venir devant toi et changer de taille.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SOLEIL } from './decor.ts';
import { MAIN, PIECES, TETE } from './pieces.ts';

export const MAQUETTE = 1 / 7; // 2,7 m de large deviennent 39 cm
const DEMI_VIE = 0.16; // secondes pour parcourir la moitié du chemin restant
const BLEU = new THREE.Color('#2f8fe0');
const COU = new THREE.Vector3(-0.55, 1.84, 0.7); // la tête pivote autour de ce point
const HAUT = new THREE.Vector3(0, 1, 0);

export interface PieceVivante {
  id: string;
  groupe: THREE.Object3D;
  centre: THREE.Vector3;
  ecart: THREE.Vector3;
  boite: THREE.Box3;
  /** Où pointe le repère, par rapport au centre. */
  accroche: THREE.Vector3;
  materiaux: THREE.MeshStandardMaterial[];
  voile: number;
  eclat: number;
  /** Déjà remise à sa place, pendant que les autres flottent encore. */
  posee: boolean;
}

/** Rend la main au navigateur entre deux étapes lourdes : il peut peindre, et réagir. */
export const souffler = () => new Promise((suite) => setTimeout(suite));

export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function chargerRover(surProgres: (ratio: number) => void) {
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('/modeles/rover.glb', (e) => surProgres(e.total ? Math.min(1, e.loaded / e.total) : 0));

  const ancrage = new THREE.Group(); // le point au sol, déplacé par la réalité augmentée
  const corps = new THREE.Group(); // le rover lui-même : taille et recul
  ancrage.add(corps);
  corps.updateMatrixWorld(true);

  const pieces: PieceVivante[] = PIECES.map((p) => {
    const groupe = gltf.scene.getObjectByName(p.id)!;
    corps.add(groupe);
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
    return { id: p.id, groupe, centre, ecart, boite, accroche, materiaux: [...copies.values()], voile: 0, eclat: 0, posee: false };
  });

  // L'objectif de SuperCam a son propre matériau : c'est l'œil qui s'allume quand le rover parle.
  const oeil: THREE.MeshStandardMaterial[] = [];
  corps.getObjectByName('oeil')!.traverse((o) => {
    if (o instanceof THREE.Mesh) oeil.push((o.material = o.material.clone()));
  });
  pieces.find((p) => p.id === 'supercam')!.materiaux.push(...oeil);

  const sol = new THREE.Mesh(new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.38 }));
  sol.receiveShadow = true;
  const soleil = new THREE.DirectionalLight('#ffe9cc', 4);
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
  let placer = () => {}; // met la vitrine à mi-chemin entre la caméra et le rover
  const pas = new THREE.Vector3(); // ce dont la vitrine a bougé depuis l'image précédente
  let lueur = 0; // celle de l'œil : elle s'éteint en douceur après chaque son
  let hochement = 0; // en secondes : la tête dit oui, ou non, jusqu'à zéro
  let oui = true;
  let designee: string | null = null; // celle qu'il faut trouver, quand tu cales
  let horloge = 0;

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
    soleil.position.copy(SOLEIL).multiplyScalar(8 * e).add(corps.position);
    soleil.target.position.copy(corps.position);
    // La place du rover démonté, vue du soleil. Une pièce qui en sort perd son ombre.
    const c = soleil.shadow.camera;
    c.left = -3.3 * e;
    c.right = 2.7 * e;
    c.bottom = -1.1 * e;
    c.top = 3.95 * e;
    c.near = 6 * e;
    c.far = 17 * e; // jusqu'au sol, bien au-delà des pièces les plus hautes
    c.updateProjectionMatrix();
    soleil.shadow.normalBias = 0.02 * e;
    soleil.shadow.needsUpdate = true;
  }

  const posee = (id: string) => pieces.find((p) => p.id === id)!.posee;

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
    get designee() {
      return designee;
    },
    get echelle() {
      return echelle;
    },
    /** Les pièces à nommer à l'écran, la plus importante d'abord. */
    get aNommer(): string[] {
      if (montree) return [montree];
      return demonte ? PIECES.map((p) => p.id).filter((id) => id !== 'microphones' && !posee(id)) : []; // 1 cm : invisible à cette distance
    },

    demonter(ouvert: boolean) {
      montree = designee = null;
      demonte = ouvert;
      if (ouvert) for (const p of pieces) p.posee = false; // en se refermant, celles qui sont en place n'en bougent plus
    },

    /** Remet une seule pièce à sa place, d'un coup sec. */
    reposer(id: string) {
      montree = designee = null;
      const p = pieces.find((x) => x.id === id)!;
      p.posee = true;
      p.eclat = 1;
    },

    /** Fait luire une pièce, jusqu'à ce qu'elle soit trouvée. */
    designer(id: string) {
      designee = id;
    },

    /** La tête dit oui, ou non. */
    hocher(accord: boolean) {
      oui = accord;
      hochement = 0.7;
    },

    /** Isole une pièce. Petite, elle vient devant toi avec celles qui l'entourent ; grande, elle s'allume à sa place. `vise` : la hauteur du centre de l'image. */
    montrer(id: string, camera: THREE.PerspectiveCamera, vise: number) {
      montree = id;
      ensemble = [TETE, MAIN].find((e) => e.includes(id)) ?? [id];
      const boite = new THREE.Box3();
      for (const p of pieces) if (ensemble.includes(p.id)) boite.union(p.boite);
      const demandee = pieces.find((p) => p.id === id)!;
      demandee.eclat = 0.7; // un éclair bleu la désigne, puis elle reprend ses vraies couleurs
      boite.getCenter(pivot);
      const rayon = boite.getSize(v).length() / 2;
      const oeil = corps.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const centre = new THREE.Vector3(0, vise, 0);
      const distance = centre.distanceTo(oeil);
      const [largeur, , , , , hauteur] = camera.projectionMatrix.elements;
      const demi = distance / Math.max(largeur, hauteur); // la moitié de l'écran, à la distance du rover
      vitrine.enPlace = rayon > Math.min(0.45 * demi, 1); // au-delà d'un mètre (corps, roues, bras), c'est le rover lui-même
      placer = () => void vitrine.position.copy(corps.worldToLocal(camera.getWorldPosition(v))).lerp(centre, 0.5);
      placer();
      // Elle occupe la même place à l'écran quelle que soit la distance ; à taille réelle, on ne l'agrandit jamais.
      vitrine.taille = Math.min((0.7 * demi * 0.5) / rayon, echelle === 1 && ancrage.userData.ar ? 1 : Infinity);
      // La pièce demandée se tourne vers toi, puis oscille : on ne la perd jamais de vue.
      const cote = demandee.centre.clone().sub(pivot);
      const devant = Math.hypot(cote.x, cote.z) > 0.05 ? Math.atan2(cote.x, cote.z) : 0;
      face = Math.atan2(oeil.x - vitrine.position.x, oeil.z - vitrine.position.z) - devant;
      temps = 0;
      soleil.shadow.needsUpdate = true; // elle quitte le rover, son ombre aussi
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

    /** Envoie les textures une par une, puis prépare les deux versions des matériaux : la première pièce montrée ne fait pas sauter l'image. */
    async prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      const textures = new Set(pieces.flatMap((p) => p.materiaux.flatMap((m) => [m.map, m.normalMap, m.roughnessMap, m.metalnessMap])));
      for (const t of textures) {
        if (!t) continue;
        renderer.initTexture(t);
        await souffler();
      }
      for (const p of pieces) voiler(p, 1, 0);
      await renderer.compileAsync(scene, camera);
      for (const p of pieces) voiler(p, 0, 0);
      await renderer.compileAsync(scene, camera);
      if (ouverture) for (const p of pieces) p.groupe.position.copy(p.centre).add(p.ecart);
    },

    /** Les pièces sous ton doigt, la plus probable d'abord. `marge` : ce qu'on pardonne à un doigt, en mètres par mètre de distance. */
    toucher(rayon: THREE.Raycaster, marge: number): string[] {
      const visibles = pieces.filter((p) => p.voile < 0.5);
      let objet: THREE.Object3D | null = rayon.intersectObjects(visibles.map((p) => p.groupe))[0]?.object ?? null;
      while (objet && !pieces.some((p) => p.groupe === objet)) objet = objet.parent;
      const ecart = (p: PieceVivante) => rayon.ray.distanceToPoint(p.groupe.localToWorld(v.copy(p.accroche))) / v.distanceTo(rayon.ray.origin);
      const proches = visibles.map((p) => ({ id: p.id, ecart: ecart(p) })).filter((p) => p.ecart < marge).sort((a, b) => a.ecart - b.ecart);
      return [...new Set([...(objet ? [objet.name] : []), ...proches.map((p) => p.id)])];
    },

    /** `regarde` : le point que la tête regarde. `voix` : la force de la voix, de 0 à 1, qui allume l'œil. */
    animer(dt: number, regarde: THREE.Vector3, voix: number) {
      const k = 1 - 2 ** (-dt / DEMI_VIE);
      const kEclat = 1 - 2 ** (-dt / 0.5);
      // À taille réelle, on écarte moins : les pièces du haut passeraient à travers le plafond.
      const voulue = demonte ? (ancrage.userData.ar && echelle === 1 ? 0.45 : 1) : 0;
      ouverture += (voulue - ouverture) * k;

      if (Math.abs(corps.scale.x - echelle) > 1e-4 || corps.position.distanceToSquared(recul) > 1e-6) {
        corps.scale.setScalar(corps.scale.x + (echelle - corps.scale.x) * k);
        corps.position.lerp(recul, k);
        eclairer();
      }

      // La tête te suit tant qu'elle est sur le mât.
      const { x, y, z } = corps.worldToLocal(v.copy(regarde)).sub(COU);
      const lacet = THREE.MathUtils.clamp(Math.atan2(x, z), -2.4, 2.4);
      const tangage = THREE.MathUtils.clamp(Math.atan2(y, Math.hypot(x, z)), -0.5, 0.6);
      const libre = 1 - Math.min(1, ouverture * 2);
      hochement = Math.max(0, hochement - dt);
      const signe = calme ? 0 : 0.22 * Math.sin(hochement * 18) * Math.min(1, hochement * 3);
      regard.setFromEuler(angles.set(-tangage * libre + (oui ? signe : 0), lacet * libre + (oui ? 0 : signe), 0));

      if (!calme) {
        temps += dt;
        horloge += dt;
      }
      lueur = Math.max(voix, lueur * 2 ** (-dt / 0.06));
      let mouvement = Math.max(ancrage.position.distanceToSquared(dernierSol), (ancrage.rotation.y - dernierCap) ** 2);
      // Dans la vue 3D, la pièce montrée reste devant la caméra : tu la fais tourner au doigt. Chez toi, elle reste en place : tu tournes autour.
      pas.copy(vitrine.position);
      if (montree && !ancrage.userData.ar) placer();
      pas.subVectors(vitrine.position, pas);

      for (const p of pieces) {
        const enVitrine = montree !== null && !vitrine.enPlace && ensemble.includes(p.id);
        const ecart = p.posee ? 0 : ouverture;
        let vitesse = k;
        let taille = 1;
        p.groupe.traverse((o) => (o.castShadow = !enVitrine)); // une pièce qui flotte ferait au sol une ombre coupée
        if (enVitrine) {
          p.groupe.position.add(pas);
          rotation.setFromAxisAngle(HAUT, face + 0.6 * Math.sin(temps * 0.8));
          taille = vitrine.taille;
          cible.copy(p.centre).sub(pivot).multiplyScalar(taille).applyQuaternion(rotation).add(vitrine.position);
        } else if (TETE.includes(p.id)) {
          if (calme) vitesse = 1; // mouvement réduit : la tête te fait face d'un coup
          rotation.copy(regard);
          cible.copy(p.centre).sub(COU).applyQuaternion(rotation).add(COU).addScaledVector(p.ecart, ecart);
        } else {
          rotation.identity();
          cible.copy(p.centre).addScaledVector(p.ecart, ecart);
        }
        if (p.posee && demonte) vitesse = 1 - 2 ** (-dt / 0.04); // elle claque en place, sans traîner
        if (!enVitrine) mouvement = Math.max(mouvement, p.groupe.position.distanceToSquared(cible));
        p.groupe.position.lerp(cible, vitesse);
        p.groupe.quaternion.slerp(rotation, vitesse);
        p.groupe.scale.setScalar(p.groupe.scale.x + (taille - p.groupe.scale.x) * k);

        const voile = montree && !ensemble.includes(p.id) ? 1 : 0;
        const eclat = p.id === montree ? 0.05 : p.id === designee ? 0.5 + 0.4 * Math.sin(horloge * 5) : 0;
        const nouveauVoile = Math.abs(p.voile - voile) < 0.005 ? voile : p.voile + (voile - p.voile) * k;
        const nouvelEclat = Math.abs(p.eclat - eclat) < 0.005 ? eclat : p.eclat + (eclat - p.eclat) * kEclat;
        if (nouveauVoile !== p.voile || nouvelEclat !== p.eclat) voiler(p, nouveauVoile, nouvelEclat);
        if (p.id === 'supercam') for (const m of oeil) m.emissiveIntensity = Math.max(p.eclat, lueur * 1.6);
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
