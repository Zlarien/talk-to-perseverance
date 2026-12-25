# Prépare public/modeles/rover.usdz, le rover que l'iPhone pose chez toi : le fichier de la NASA, en maquette, allégé,
# et corrigé jusqu'à passer le contrôle d'OpenUSD pour ARKit, la réalité augmentée d'Apple.
#
#   pip install usd-core==24.11 pillow
#   python outils/iphone.py 25042_Perseverance.usdz public/modeles/rover.usdz
#
# Le fichier d'origine (NASA/JPL-Caltech) :
# https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/usdz_files/25042_Perseverance.usdz
import hashlib
import io
import sys
import tempfile
import zipfile
from pathlib import Path

from PIL import Image
from pxr import Sdf, Usd, UsdGeom, UsdShade, UsdUtils

MAQUETTE = 1 / 7  # comme dans src/rover.ts : 2,7 m de large deviennent 39 cm
TEXTURE = 512  # pixels de côté, comme dans rover.glb
VERRE = {'diffuseColor': (0.003, 0.004, 0.005), 'opacity': 1.0, 'metallic': 0.0, 'roughness': 0.08}

source, sortie = map(Path, sys.argv[1:3])
with tempfile.TemporaryDirectory() as dossier:
    dossier = Path(dossier)
    (dossier / '0').mkdir()  # le nom que l'emballage donne au dossier des images
    with zipfile.ZipFile(source) as z:
        scene, *textures = z.namelist()
        (dossier / 'rover.usdc').write_bytes(z.read(scene))
        images = {}
        for nom in textures:  # le fichier d'origine contient plusieurs fois les mêmes images
            image = Image.open(io.BytesIO(z.read(nom)))
            transparente = image.mode == 'RGBA' and image.getchannel('A').getextrema()[0] < 255
            image = image if transparente else image.convert('RGB')
            image.thumbnail((TEXTURE, TEXTURE), Image.Resampling.LANCZOS)
            octets = io.BytesIO()
            image.save(octets, 'PNG' if transparente else 'JPEG', quality=82)
            images[nom] = f"0/{hashlib.md5(octets.getvalue()).hexdigest()[:8]}.{'png' if transparente else 'jpg'}"
            (dossier / images[nom]).write_bytes(octets.getvalue())

    stage = Usd.Stage.Open(str(dossier / 'rover.usdc'))
    for prim in stage.Traverse():
        if prim.IsA(UsdGeom.Mesh):
            UsdShade.MaterialBindingAPI.Apply(prim)  # sans cette déclaration, un OpenUSD récent ignore la matière
        nuanceur = UsdShade.Shader(prim)
        if not nuanceur:
            continue
        if nuanceur.GetIdAttr().Get() == 'UsdUVTexture':
            fichier = nuanceur.GetInput('file')
            fichier.Set(Sdf.AssetPath(images[fichier.Get().path]))
        elif nuanceur.GetIdAttr().Get() == 'UsdPreviewSurface':
            if 'glass' in prim.GetPath().GetParentPath().name:  # livrés en métal blanc : ici, du verre noir
                for nom, valeur in VERRE.items():
                    entree = nuanceur.CreateInput(nom, Sdf.ValueTypeNames.Color3f if nom == 'diffuseColor' else Sdf.ValueTypeNames.Float)
                    entree.ClearSources()
                    entree.Set(valeur)
            relief = nuanceur.GetInput('normal')
            if relief and relief.HasConnectedSource():  # un relief n'est pas une couleur : sans cela, la lumière tombe à côté
                texture = UsdShade.Shader(relief.GetConnectedSources()[0][0].source)
                texture.CreateInput('sourceColorSpace', Sdf.ValueTypeNames.Token).Set('raw')
                texture.CreateInput('scale', Sdf.ValueTypeNames.Float4).Set((2, 2, 2, 1))
                texture.CreateInput('bias', Sdf.ValueTypeNames.Float4).Set((-1, -1, -1, 0))

    # Le format interdit une forme rangée dans une autre (le bras, le capot de PIXL) : elles en sortent, sans changer de place.
    couche, parent, calcul = stage.GetRootLayer(), stage.GetPrimAtPath('/Perseverance/Geom'), UsdGeom.XformCache()
    places = {}
    for prim in stage.Traverse():
        ancetre = prim.GetParent()
        while prim.IsA(UsdGeom.Mesh) and ancetre:
            if ancetre.IsA(UsdGeom.Mesh):
                places[prim.GetPath()] = calcul.ComputeRelativeTransform(prim, parent)[0]
            ancetre = ancetre.GetParent()
    for n, (chemin, place) in enumerate(reversed(places.items())):  # les plus profondes d'abord
        libre = parent.GetPath().AppendChild(f'forme_{n}')
        assert Sdf.CopySpec(couche, chemin, couche, libre) and stage.RemovePrim(chemin)
        forme = UsdGeom.Xformable(stage.GetPrimAtPath(libre))
        forme.ClearXformOpOrder()
        forme.AddTransformOp().Set(place)

    UsdGeom.XformCommonAPI(stage.GetDefaultPrim()).SetScale((MAQUETTE,) * 3)
    stage.GetRootLayer().Export(str(dossier / 'maquette.usdc'))
    assert UsdUtils.CreateNewARKitUsdzPackage(Sdf.AssetPath(str(dossier / 'maquette.usdc')), str(sortie.resolve()))

controle = UsdUtils.ComplianceChecker(arkit=True)
# Une règle sur seize ne peut pas tourner : usd-core est livré sans les définitions qu'elle lit.
controle._rules = [r for r in controle._rules if type(r).__name__ != 'ShaderPropertyTypeConformanceChecker']
controle.CheckCompliance(str(sortie.resolve()))
assert not (defauts := controle.GetErrors() + controle.GetFailedChecks()), defauts

print(f'{source.stat().st_size / 1e6:.1f} Mo deviennent {sortie.stat().st_size / 1e6:.1f} Mo, {len(textures)} textures deviennent {len(set(images.values()))}')
