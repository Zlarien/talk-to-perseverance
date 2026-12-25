"""Le décor : la moitié du panorama PIA24264 où le rover ne se voit pas, prête à être projetée au sol.

python outils/decor.py jpegPIA24264.jpg public/decor/jezero.webp

L'image couvre un demi-tour, de 6,7 degrés au-dessus de l'horizon à 86 degrés en dessous. La page la répète en miroir.
"""
import sys

import numpy as np
from PIL import Image

LARGEUR, HAUT, BAS = 3072, 6.7, -86.0
HAUTEUR = round(LARGEUR * (HAUT - BAS) / 180)
PAR_DEGRE = 9238 / 360  # pixels de la source par degré
HORIZON = 219  # la ligne de l'horizon dans la source
PROPRE = 0.425 * 360  # au-delà de cet azimut, on voit une roue
CAMERA = 2.0  # la hauteur de Mastcam-Z, en mètres

source = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32)


def lire(azimut, elevation):
    """La couleur du panorama dans une direction, en degrés (interpolation bilinéaire)."""
    x = np.clip(azimut * PAR_DEGRE, 0, source.shape[1] - 2)
    y = np.clip(HORIZON - elevation * PAR_DEGRE, 0, source.shape[0] - 2)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    a = source[y0, x0] * (1 - fx) + source[y0, x0 + 1] * fx
    b = source[y0 + 1, x0] * (1 - fx) + source[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


# On calcule deux fois trop grand, puis on réduit : sinon les cailloux scintillent.
u = (np.arange(LARGEUR * 2) + 0.5) / (LARGEUR * 2)
v = (np.arange(HAUTEUR * 2) + 0.5) / (HAUTEUR * 2)
u, v = np.meshgrid(u, v)
elevation = HAUT + (BAS - HAUT) * v
image = lire(u * PROPRE, np.maximum(elevation, -51))

# Sous le rover, la photo montre le rover : on y met du sol pris 4 m plus loin.
rayon = CAMERA / np.tan(np.radians(np.maximum(-elevation, 5)))
x = rayon * np.cos(np.pi * u) + 0.4
z = rayon * np.sin(np.pi * u) + 4.4
ailleurs = lire(np.degrees(np.arctan2(z, x)) * PROPRE / 180, -np.degrees(np.arctan2(CAMERA, np.hypot(x, z))))
melange = np.clip((-elevation - 36) / 11, 0, 1)[..., None]
image = image * (1 - melange) + ailleurs * melange

GAIN, GAMMA = float(sys.argv[3]) if len(sys.argv) > 3 else 1.25, float(sys.argv[4]) if len(sys.argv) > 4 else 0.82
image = 255 * np.clip(image * GAIN / 255, 0, 1) ** GAMMA
opacite = 255 * np.clip((HAUT - elevation) / 3.6, 0, 1) ** 1.5  # le ciel de la photo se fond dans celui de la page
sortie = Image.fromarray(np.dstack([image, opacite]).clip(0, 255).astype(np.uint8), 'RGBA').resize((LARGEUR, HAUTEUR), Image.BOX)
sortie.save(sys.argv[2], quality=62, method=6)
print(sortie.size)
