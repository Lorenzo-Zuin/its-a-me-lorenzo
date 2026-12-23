"""La mensola di noce sul muro, con un razzo, un torii e qualche mattoncino sciolto. Misure in metri; `U` è il passo fra due bottoni,
una volta e mezza il vero: da lontano i bottoni si leggono ancora. I pezzi in MATTONI si smontano: la pagina li muove uno per uno."""
import bpy, bmesh, math
from mathutils import Matrix, Vector
from mod import mat, noce, hexa, lastra, tornio, oggetto, unisci, metti
U, H, P = .012, .0144, .0048  # passo, altezza di un mattone, altezza di una piastra
CENTRO, LARGA, FONDA, SPESSA, QUOTA, MURO = .170, .282, .092, .019, .345, .47
RAZZO, TORII = (.146, MURO-.047), (.236, MURO-.045)
MATTONI = ['razzo_1', 'razzo_2', 'razzo_3', 'razzo_4', 'razzo_5', 'razzo_6', 'razzo_7', 'razzo_8', 'razzo_9', 'torii_1', 'torii_2', 'torii_3', 'torii_4', 'torii_5']  # dal basso in alto
FERMI = ['mensola', 'sciolti']
G = .00012  # il gioco fra due pezzi vicini

def plastica(nome, c, r=.24): return mat('matt_'+nome, hexa(c) if isinstance(c, str) else c, r)
def bottone(bm, x, y, z, n=16, r=.0036, h=.0027, s=.0004):
    """Il bottone, appoggiato a z, con il bordo appena smussato."""
    giri = [[bm.verts.new((x+q*math.cos(2*math.pi*i/n), y+q*math.sin(2*math.pi*i/n), z+k)) for i in range(n)] for q, k in ((r, -.0002), (r, h-s), (r-s, h))]
    for a, b in zip(giri, giri[1:]):
        for i in range(n): bm.faces.new([a[i], a[(i+1) % n], b[(i+1) % n], b[i]])
    bm.faces.new(giri[-1])
def bottoni(nome, punti, z, m):
    bm = bmesh.new()
    for x, y in punti: bottone(bm, x, y, z)
    return oggetto(nome, bm, m, 40)
def griglia(nx, ny, via=()): return [((i-(nx-1)/2)*U, (j-(ny-1)/2)*U) for i in range(nx) for j in range(ny) if (i, j) not in via]
def scatola(nome, nx, ny, h, m, dove=(0, 0, 0), liscio=False, via=()):
    """Un mattone o una piastra di nx per ny bottoni. `dove` è il centro della base; `liscio` è una mattonella, senza bottoni."""
    o = lastra(nome, nx*U-G, ny*U-G, h-G, .0005, m, .00045, 3, 2); pezzi = [o]
    if not liscio: pezzi.append(bottoni(nome, griglia(nx, ny, via), h-G, m))
    for q in pezzi: q.data.transform(Matrix.Translation(dove))
    return pezzi
def tondo(nome, r, h, m, dove=(0, 0, 0), punti=(), n=64, sopra=None, vuoto=False):
    """Un mattone tondo; con `sopra` diventa un cono che finisce con quel raggio, con `vuoto` ha sotto l'incavo che si vede quando è in aria."""
    a = sopra or r; s = .00080; k = max(h*(.17 if sopra else .55), .0031); o = tornio(nome, ([(0, k), (r-.0018, k), (r-.0018, 0)] if vuoto else [(0, 0)])+[(r-s, 0), (r, s), (r, h*.18 if sopra else h-G-s)]+([(a, h-G-s)] if sopra else [])+[(a-s, h-G), (0, h-G)], m, n); pezzi = [o]
    if punti: pezzi.append(bottoni(nome, punti, h-G, m))
    for q in pezzi: q.data.transform(Matrix.Translation(dove))
    return pezzi
TONDI = griglia(4, 4, [(0, 0), (0, 3), (3, 0), (3, 3)])
def pinna(m, giro):
    """Una pinna: un profilo a gradino spesso un bottone, che scende fino alla piastra."""
    p = [(2*U-.0010, H*1.35), (2*U-.0010, .0012), (2.55*U, .0012), (3.55*U, -.0118), (3.95*U, -.0118), (3.95*U, -.0040), (3.1*U, H*.62)]
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -.0040, z)) for x, z in p]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, .0080, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.0005, segments=2, profile=.5, affect='EDGES'); o = oggetto('pinna', bm, m); o.data.transform(Matrix.Rotation(math.radians(giro), 4, 'Z')); return o

def mensola():
    """Tutti i pezzi, già al loro posto sulla mensola."""
    legno = noce(); C = {k: plastica(k, c) for k, c in dict(bianco='#e9ebea', corallo='#d8442c', blu='#1f5fae', notte='#16324f', grigio='#8f989f', scuro='#3a4148', verde='#3f9a5a', giallo='#f2b632', acqua='#2fb3ac', rosa='#f3a3bd', bruno='#5b3a26').items()}
    vetro = plastica('vetro', '#4fb7e6', .06); O = {}
    asse = lastra('mensola', LARGA, FONDA, SPESSA, .0030, legno, .0016, 5, 3); asse.data.transform(Matrix.Translation((CENTRO, MURO-FONDA/2, QUOTA-SPESSA)))
    # La piattaforma di lancio e il prato del torii restano sulla mensola
    rx, ry = RAZZO; tx, ty = TORII; z = QUOTA; fermi = [asse]
    fermi += scatola('base', 6, 6, P, C['grigio'], (rx, ry, z)); fermi += scatola('prato', 9, 5, P, C['verde'], (tx+U, ty, z))
    fermi += scatola('via', 1, 3, P*.8, C['grigio'], (tx, ty-U, z+P), True)
    # Il ciliegio, dietro il torii: due mattoni tondi bruni e la chioma rosa
    ax, ay = tx+4.1*U, ty+1.0*U; fermi += tondo('tronco', U*.42, H, C['bruno'], (ax, ay, z+P), n=24)+tondo('tronco', U*.42, H, C['bruno'], (ax, ay, z+P+H), n=24)
    for dx, dy, dz, r in ((0, 0, 2, 1.), (-.72, -.35, 2.25, .62), (.38, -.6, 2.3, .62), (.1, .1, 2.42, .95), (-.35, -.3, 2.8, .62), (.45, .1, 2.78, .6)): fermi += tondo('chioma', U*r, P*1.05, C['rosa'], (ax+dx*U, ay+dy*U, z+P+H*dz), [(0, 0)] if r < .9 else [(-U/2, 0), (U/2, 0), (0, U*.6), (0, -U*.6)], 32)
    for dx, dy in ((-2, -2), (2, -2), (4, -1), (3, 0)): fermi += tondo('petalo', U*.42, P*.75, C['rosa'], (tx+dx*U, ty+dy*U, z+P+.0004), [(0, 0)], 20)
    O['mensola'] = unisci('mensola', fermi)
    # Mattoncini sciolti
    def posa(nome, nx, ny, h, m, x, y, zz, g): p = scatola(nome, nx, ny, h, C[m]); M = Matrix.Translation((x, y, zz)) @ Matrix.Rotation(math.radians(g), 4, 'Z'); [q.data.transform(M) for q in p]; return p
    sx, sy = CENTRO-LARGA/2+.044, MURO-.050
    O['sciolti'] = unisci('sciolti', posa('s', 4, 2, H, 'giallo', sx, sy+.012, z, 6)+posa('s', 2, 2, H, 'acqua', sx-.004, sy+.0125, z+H, 6)+posa('s', 4, 2, P, 'blu', sx+.013, sy-.020, z, -14)+posa('s', 1, 2, H, 'corallo', sx-.026, sy-.022, z, 31))
    # Il razzo, dal basso: motori, pinne, corpo, punta
    z0 = z+P+.0118; R = 2*U-.0004; q = z0; giri = []
    def strato(k, pezzi): o = unisci(f'razzo_{k}', pezzi); o.data.transform(Matrix.Translation((rx, ry, 0))); O[o.name] = o
    ugelli = []
    for x, y in griglia(2, 2): ugelli.append(tornio('u', [(0, -.0040), (.0028, -.0040), (.0050, -.0112), (.0055, -.0112), (.0034, -.0004), (.0034, .0002), (0, .0002)], C['scuro'], 28)); ugelli[-1].data.transform(Matrix.Translation((x*1.25, y*1.25, q)))
    strato(1, ugelli+tondo('r', R, P, C['scuro'], (0, 0, q), TONDI)); q += P
    alette = [pinna(C['corallo'], a) for a in (45, 135, 225, 315)]; [a.data.transform(Matrix.Translation((0, 0, z0+P*.2))) for a in alette]
    strato(2, tondo('r', R, H, C['bianco'], (0, 0, q), TONDI, vuoto=True)+alette); q += H
    strato(3, tondo('r', R, P, C['corallo'], (0, 0, q), TONDI, vuoto=True)); q += P
    # L'oblò: un anello grigio e il vetro, verso chi guarda
    anello = [tornio('o', [(.0060, 0), (.0082, 0), (.0086, .0006), (.0086, .0022), (.0078, .0028), (.0064, .0028), (.0060, .0022), (.0060, 0)], C['grigio'], 40), tornio('v', [(.0061, .0010), (.0045, .0018), (.0022, .0023), (0, .0025)], vetro, 32)]
    for a in anello: a.data.transform(Matrix.Rotation(math.radians(-14), 4, 'Z') @ Matrix.Translation((0, -R+.0008, q+H*1.675)) @ Matrix.Rotation(math.pi/2, 4, 'X'))
    if sum(f.normal.dot(Vector((-.24, -.97, 0)))*f.area for f in anello[1].data.polygons) < 0: anello[1].data.flip_normals()
    strato(4, tondo('r', R, H, C['bianco'], (0, 0, q), TONDI, vuoto=True)); q += H
    strato(5, tondo('r', R, 1.35*H, C['bianco'], (0, 0, q), TONDI, vuoto=True)+anello); q += 1.35*H
    strato(6, tondo('r', R, P, C['blu'], (0, 0, q), TONDI, vuoto=True)); q += P
    strato(7, tondo('r', R, H*.8, C['bianco'], (0, 0, q), TONDI, vuoto=True)); q += H*.8
    strato(8, tondo('r', R, 1.75*H, C['corallo'], (0, 0, q), [(x*.8, y*.8) for x, y in griglia(2, 2)], sopra=U*.98, vuoto=True)); q += 1.75*H
    punta = tornio('p', [(0, 0), (U*.98-.0005, 0), (U*.98, .0005), (U*.95, .0050), (U*.80, .0100), (U*.55, .0140), (U*.28, .0163), (0, .0170)], C['bianco'], 48); punta.data.transform(Matrix.Translation((0, 0, q))); strato(9, [punta])
    # Il torii: due pilastri, la trave bassa, l'architrave e il tetto scuro
    def tori(k, pezzi): o = unisci(f'torii_{k}', pezzi); o.data.transform(Matrix.Translation((tx, ty, z+P))); O[o.name] = o
    X = 1.5*U; giro = 28
    def pilastro(x): return tondo('p', U*.46, P, C['scuro'], (x, 0, 0), n=giro)+[e for i in range(3) for e in tondo('p', U*.40, H, C['corallo'], (x, 0, P+i*H), [(0, 0)] if i == 2 else (), giro)]
    tori(1, pilastro(-X)); tori(2, pilastro(X)); a = P+3*H
    tori(3, scatola('t', 5, 1, P*1.5, C['corallo'], (0, 0, a), via=[(i, 0) for i in (1, 2, 3)])+scatola('t', 1, 1, H*.62, C['corallo'], (0, 0, a+P*1.5))); b = a+P*1.5+H*.62
    tori(4, scatola('t', 1, 1, H*.62, C['corallo'], (-X, 0, a+P*1.5))+scatola('t', 1, 1, H*.62, C['corallo'], (X, 0, a+P*1.5))+scatola('t', 5.6, 1, P, C['corallo'], (0, 0, b), True))
    tetto = scatola('t', 5, 1, P, C['notte'], (0, 0, b+P))
    for s in (-1, 1):  # le punte del tetto salgono
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new((s*x, -U*.5+G, zz)) for x, zz in ((2.5*U, 0), (3.4*U, P*.5), (3.55*U, P*1.65), (2.5*U, P-G))][::s]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, U-2*G, 0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.0004, segments=2, profile=.5, affect='EDGES'); w = oggetto('punta', bm, C['notte']); w.data.transform(Matrix.Translation((0, 0, b+P))); tetto.append(w)
    tori(5, tetto)
    for k in MATTONI:  # l'origine di ogni pezzo sta al suo centro: la pagina lo gira attorno a lì
        o = O[k]; v = [q.co for q in o.data.vertices]; c = Vector([(min(q[i] for q in v)+max(q[i] for q in v))/2 for i in range(3)]); o.data.transform(Matrix.Translation(-c)); o.location = c
    return O
