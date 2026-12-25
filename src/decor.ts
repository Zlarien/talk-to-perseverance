// Le décor : le sol et l'horizon du cratère Jezero, photographiés par Perseverance le 21 février 2021.
// La photo est projetée depuis la caméra qui l'a prise : à plat autour du rover, puis dressée au loin.
import * as THREE from 'three';

// Les mêmes valeurs que dans outils/decor.py, qui prépare l'image.
const HAUT = 6.7; // degrés au-dessus de l'horizon
const BAS = -86;
const CAMERA = 2; // la hauteur de Mastcam-Z, en mètres

const LOIN = 90; // mètres : là où le sol se relève pour porter l'horizon
const CAP = 1.35; // radians : tourne le paysage pour que le soleil de la photo soit à droite du rover

/** D'où vient la lumière dans la photo : c'est de là que doit venir l'ombre du rover. */
export const SOLEIL = new THREE.Vector3(Math.sin(CAP), 0.72, Math.cos(CAP));

/**
 * Ce que le rover reflète : le sol de Mars sous un ciel blanc, de plus en plus fondus quand la matière est mate.
 * Écrit à la main plutôt que filmé dans la scène : cela évite un gel d'un tiers de seconde au chargement,
 * et le vrai ciel de Mars salirait le blanc du rover.
 */
export function creerReflets() {
  const ciel = new THREE.Color('#ffffff');
  const sol = new THREE.Color('#674931'); // la couleur moyenne du sol dans la photo
  const nuances = Array.from({ length: 256 }, (_, i) => new THREE.Color().lerpColors(sol, ciel, i / 255).convertLinearToSRGB().multiplyScalar(255).toArray());
  const tailles = [64, 32, 16, 8]; // du miroir au mat
  const faces = Array.from({ length: 6 }, (_, face) => ({
    width: tailles[0],
    height: tailles[0],
    mipmaps: tailles.map((taille, niveau) => {
      const alpha = THREE.PMREMGenerator.lodToRoughness(niveau, tailles.length - 1) ** 2;
      const flou = Math.max((2 * alpha) / (1 + alpha * alpha), 2 / taille); // la largeur du reflet, de part et d'autre de l'horizon
      const data = new Uint8Array(taille * taille * 4);
      for (let i = 0; i < taille * taille; i++) {
        const u = (2 * (i % taille) + 1) / taille - 1;
        const v = (2 * Math.floor(i / taille) + 1) / taille - 1;
        const hauteur = (face === 2 ? 1 : face === 3 ? -1 : -v) / Math.hypot(1, u, v); // les faces 2 et 3 : le haut et le bas
        data.set(nuances[Math.round(255 * THREE.MathUtils.clamp(0.5 + (0.5 * hauteur) / flou, 0, 1))], 4 * i);
        data[4 * i + 3] = 255;
      }
      return { data, width: taille, height: taille };
    }),
  }));
  // three accepte ici des pixels non compressés ; ses types l'ignorent.
  const reflets = new THREE.CompressedCubeTexture(faces, THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat, THREE.UnsignedByteType);
  reflets.colorSpace = THREE.SRGBColorSpace;
  reflets.minFilter = THREE.LinearMipmapLinearFilter;
  reflets.isPMREMTexture = true; // déjà filtrée : three n'a rien à recalculer
  reflets.needsUpdate = true;
  return reflets;
}

export async function creerDecor() {
  // Décodée à part : une image classique bloquerait la page le temps du décodage.
  const photo = new THREE.Texture(await new THREE.ImageBitmapLoader().loadAsync('/decor/jezero.webp'));
  photo.needsUpdate = true;
  photo.colorSpace = THREE.SRGBColorSpace;
  photo.wrapS = THREE.MirroredRepeatWrapping; // la photo couvre un demi-tour, son reflet fait l'autre
  photo.anisotropy = 8;

  const forme = new THREE.PlaneGeometry(1, 1, 96, 96);
  const { position, uv } = forme.attributes;
  for (let i = 0; i < position.count; i++) {
    const azimut = uv.getX(i) * 2 * Math.PI;
    const pente = Math.tan(THREE.MathUtils.degToRad(BAS + (HAUT - BAS) * uv.getY(i)));
    const distance = pente < 0 ? Math.min(CAMERA / -pente, LOIN) : LOIN;
    const rayon = uv.getY(i) ? distance : 0; // la dernière rangée se referme sous le rover
    position.setXYZ(i, rayon * Math.sin(azimut), CAMERA + distance * pente, -rayon * Math.cos(azimut));
    uv.setXY(i, uv.getX(i) * 2, 1 - uv.getY(i)); // une image ainsi décodée se lit de haut en bas
  }
  const matiere = new THREE.MeshBasicMaterial({ map: photo, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const decor = new THREE.Mesh(forme, matiere);
  decor.rotation.y = CAP;
  decor.renderOrder = -1;
  decor.frustumCulled = false;
  return decor;
}
