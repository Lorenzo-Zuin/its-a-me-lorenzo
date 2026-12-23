"""Il file della geometria: come si scrive un pezzo. Posizioni a 16 bit, indici in differenze, tutto dentro un gzip che il browser apre da sé.
Coordinate nel verso del web: x a destra, y in alto, z verso chi guarda."""
import json, gzip, struct; import numpy as np; from mathutils import Matrix, Vector
W = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # da Blender al web
def triangoli(o, M):
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers['atlante'].data if 'atlante' in me.uv_layers else None; P, U = [], []; gira = M.determinant() < 0
    for t in me.loop_triangles:
        for l in (t.loops[::-1] if gira else t.loops): P.append(M @ me.vertices[me.loops[l].vertex_index].co); U.append(tuple(uv[l].uv) if uv else (0, 0))
    return P, U
def codifica(nome, P, U, dove=None, rot=None):
    """La scheda del pezzo e le sue colonne di byte."""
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
    dati = []; a = np.array(cod, 'u2')
    for col in range(5): c = dv[:, col].astype('u2'); dati.append((c & 255).astype('u1').tobytes()); dati.append((c >> 8).astype('u1').tobytes())
    dati.append((a & 255).astype('u1').tobytes()); dati.append((a >> 8).astype('u1').tobytes())
    return d, b''.join(dati)
def mobile(nome, o):
    """Un pezzo che si muove: la mesh nel verso del web, posto e giro a parte."""
    loc, rot, sca = o.matrix_world.decompose(); S = Matrix.Diagonal((*sca, 1)); q = W.to_quaternion() @ rot @ W.to_quaternion().inverted(); return (*triangoli(o, W @ S), W @ loc, (q.x, q.y, q.z, q.w))
def scatola(o):
    c = [W @ (o.matrix_world @ Vector(b)) for b in o.bound_box]; return [[round(min(q[i] for q in c), 4) for i in range(3)], [round(max(q[i] for q in c), 4) for i in range(3)]]
def scrivi(file, pezzi, scatole):
    """`pezzi`: le coppie di `codifica`."""
    testa = json.dumps(dict(pezzi=[d for d, _ in pezzi], scatole=scatole), separators=(',', ':')).encode(); testa += b' '*(-len(testa) % 4)
    b = gzip.compress(struct.pack('<I', len(testa))+testa+b''.join(x for _, x in pezzi), 9, mtime=0); open(file, 'wb').write(b); return len(b)
def leggi(file):
    b = gzip.decompress(open(file, 'rb').read()); n = struct.unpack('<I', b[:4])[0]; t = json.loads(b[4:4+n]); da = 4+n; pezzi = []
    for d in t['pezzi']: l = d['vertici']*10+d['indici']*2; pezzi.append((d, b[da:da+l])); da += l
    return pezzi, t['scatole']
