"""Terza fase: la geometria per la pagina. Posizioni a 16 bit, indici in differenze, tutto dentro un gzip che il browser apre da sé.
Coordinate nel verso del web: x a destra, y in alto, z verso chi guarda."""
import bpy, sys, os, json, gzip, struct, math; import numpy as np; from mathutils import Matrix, Vector
QUI = os.path.dirname(os.path.abspath(__file__)); DEST = sys.argv[1]; sys.path.insert(0, QUI); import mod; from scena import INGREDIENTI; from mensola import MATTONI, FERMI
SITO = os.environ.get('SITO', os.path.dirname(os.path.dirname(QUI)))
bpy.ops.wm.open_mainfile(filepath=QUI+'/scena.blend'); O = {o.name: o for o in bpy.data.objects if 'pezzo' in o}
W = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # da Blender al web
MOBILI = ['portatile_schermo', 'telefono', 'quaderno_copertina', 'quaderno_interno', 'bacchetta_1', 'bacchetta_2', 'moneta_1', 'moneta_2', 'moneta_3', 'tavoletta', 'biglietto', 'tovagliolo', 'penna']+INGREDIENTI+MATTONI
pezzi, dati, scatole = [], [], {}
def triangoli(o, M):
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers['atlante'].data if 'atlante' in me.uv_layers else None; P, U = [], []; gira = M.determinant() < 0
    for t in me.loop_triangles:
        for l in (t.loops[::-1] if gira else t.loops): P.append(M @ me.vertices[me.loops[l].vertex_index].co); U.append(tuple(uv[l].uv) if uv else (0, 0))
    return P, U
def aggiungi(nome, P, U, dove=None, rot=None):
    P = np.array([tuple(p) for p in P], 'f8'); U = np.array(U, 'f8'); mi, ma = P.min(0), P.max(0); sc = np.maximum(ma-mi, 1e-9)
    q = np.concatenate([np.round((P-mi)/sc*65535), np.round(np.clip(U, 0, 1)*65535)], 1).astype('u2')
    chiavi, primo, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); ordine = np.argsort(primo); nuovo = np.empty_like(ordine); nuovo[ordine] = np.arange(len(ordine)); idx = nuovo[inv]; vert = chiavi[ordine]
    t = idx.reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; idx = t.ravel()
    alto = 0; cod = []  # quanto manca al vertice più alto già visto: numeri piccoli, si comprimono bene
    for i in idx.tolist(): cod.append(alto-i); alto = max(alto, i+1)
    assert max(cod) < 65536, nome
    dv = np.diff(vert.astype('i8'), axis=0, prepend=np.zeros((1, 5), 'i8')) % 65536
    d = dict(nome=nome, vertici=len(vert), indici=len(idx), min=[round(float(x), 6) for x in mi], scala=[round(float(x), 6) for x in sc])
    if dove is not None: d['posto'] = [round(float(x), 6) for x in dove]; d['giro'] = [round(float(x), 6) for x in rot]
    pezzi.append(d); a = np.array(cod, 'u2')
    for col in range(5): c = dv[:, col].astype('u2'); dati.append((c & 255).astype('u1').tobytes()); dati.append((c >> 8).astype('u1').tobytes())
    dati.append((a & 255).astype('u1').tobytes()); dati.append((a >> 8).astype('u1').tobytes())
P, U, PM, UM = [], [], [], []
for k, o in O.items():
    c = [W @ (o.matrix_world @ Vector(b)) for b in o.bound_box]; scatole[k] = [[round(min(q[i] for q in c), 4) for i in range(3)], [round(max(q[i] for q in c), 4) for i in range(3)]]
    if k in MOBILI+['piano', 'tappeto', 'muro', 'tazza', 'coni', 'brodo']: continue
    p, u = triangoli(o, W @ o.matrix_world)
    if k in FERMI: PM += p; UM += u
    else: P += p; U += u
aggiungi('fissi', P, U); aggiungi('mensola', PM, UM)  # la mensola legge un'altra immagine
for k in MOBILI:
    o = O[k]; M = o.matrix_world; loc, rot, sca = M.decompose(); S = Matrix.Diagonal((*sca, 1)); L = W @ S  # la mesh ruotata nel verso del web, il giro resta fuori
    q = (W.to_quaternion() @ rot @ W.to_quaternion().inverted()); p, u = triangoli(o, L)
    if k.startswith('moneta'):  # il rovescio è una copia della faccia; il bordo resta uno solo
        h = max(v.y for v in p); p2 = [Vector((v.x, h-v.y, v.z)) for v in p]
        for i in range(0, len(p), 3):
            if (p[i+1]-p[i]).cross(p[i+2]-p[i]).normalized().y > .9: p += [p2[i], p2[i+2], p2[i+1]]; u += [u[i], u[i+2], u[i+1]]
    aggiungi(k, p, u, W @ loc, (q.x, q.y, q.z, q.w))
for k in ('coni', 'brodo', 'piano', 'tappeto', 'muro', 'tazza'): aggiungi(k, *triangoli(O[k], W @ O[k].matrix_world))
# L'insegna: nelle unità del logo, la pagina la mette sul muro e la muove.
for k, o in mod.insegna(json.load(open(SITO+'/src/marchio/segno.json'))).items(): aggiungi(k, *triangoli(o, W), (0, 0, 0), (0, 0, 0, 1))
testa = json.dumps(dict(pezzi=pezzi, scatole=scatole), separators=(',', ':')).encode(); testa += b' '*(-len(testa) % 4)
b = gzip.compress(struct.pack('<I', len(testa))+testa+b''.join(dati), 9, mtime=0); open(DEST, 'wb').write(b)
print('geometria', len(b)//1024, 'KB', sum(p['indici'] for p in pezzi)//3, 'triangoli', sum(p['vertici'] for p in pezzi), 'vertici'); print(json.dumps(scatole))
