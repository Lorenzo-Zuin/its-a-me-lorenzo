"""Terza fase: la geometria per la pagina. Il formato è in pezzi.py."""
import bpy, sys, os, json; from mathutils import Vector
QUI = os.path.dirname(os.path.abspath(__file__)); DEST = sys.argv[1]; sys.path.insert(0, QUI); import mod; from pezzi import *; from scena import INGREDIENTI; from mensola import MATTONI, FERMI
SITO = os.environ.get('SITO', os.path.dirname(os.path.dirname(QUI)))
bpy.ops.wm.open_mainfile(filepath=QUI+'/scena.blend'); O = {o.name: o for o in bpy.data.objects if 'pezzo' in o}
MOBILI = ['portatile_schermo', 'telefono', 'quaderno_copertina', 'quaderno_interno', 'bacchetta_1', 'bacchetta_2', 'moneta_1', 'moneta_2', 'moneta_3', 'tavoletta', 'biglietto', 'tovagliolo', 'penna']+INGREDIENTI+MATTONI
pezzi, scatole = [], {}
def aggiungi(*x): d, b = codifica(*x); pezzi.append((d, b))
P, U, PM, UM = [], [], [], []
for k, o in O.items():
    scatole[k] = scatola(o)
    if k in MOBILI+['piano', 'tappeto', 'muro', 'tazza', 'coni', 'brodo']: continue
    p, u = triangoli(o, W @ o.matrix_world)
    if k in FERMI: PM += p; UM += u
    else: P += p; U += u
aggiungi('fissi', P, U); aggiungi('mensola', PM, UM)  # la mensola legge un'altra immagine
for k in MOBILI:
    p, u, dove, giro = mobile(k, O[k])
    if k.startswith('moneta'):  # il rovescio è una copia della faccia; il bordo resta uno solo
        h = max(v.y for v in p); p2 = [Vector((v.x, h-v.y, v.z)) for v in p]
        for i in range(0, len(p), 3):
            if (p[i+1]-p[i]).cross(p[i+2]-p[i]).normalized().y > .9: p += [p2[i], p2[i+2], p2[i+1]]; u += [u[i], u[i+2], u[i+1]]
    aggiungi(k, p, u, dove, giro)
for k in ('coni', 'brodo', 'piano', 'tappeto', 'muro', 'tazza'): aggiungi(k, *triangoli(O[k], W @ O[k].matrix_world))
# L'insegna: nelle unità del logo, la pagina la mette sul muro e la muove.
for k, o in mod.insegna(json.load(open(SITO+'/src/marchio/segno.json'))).items(): aggiungi(k, *triangoli(o, W), (0, 0, 0), (0, 0, 0, 1))
n = scrivi(DEST, pezzi, scatole)
print('geometria', n//1024, 'KB', sum(d['indici'] for d, _ in pezzi)//3, 'triangoli', sum(d['vertici'] for d, _ in pezzi), 'vertici'); print(json.dumps(scatole))
