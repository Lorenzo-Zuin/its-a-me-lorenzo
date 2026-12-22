"""Prima fase: dalla scena ai pezzi per il web. Toglie le facce che nessuna inquadratura vede, crea l'atlante, salva scena.blend."""
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
import numpy as np, bmesh, random; random.seed(1)
t0 = time.time(); O = costruisci()
FISSI = ['portatile', 'quaderno', 'mazzo', 'rullante', 'tazza', 'stereo', 'coni', 'lampada', 'globo', 'pianta', 'stilo', 'penna', 'biglietti', 'dado_1', 'dado_2', 'ciotola', 'brodo']
MOBILI = ['portatile_schermo', 'telefono', 'quaderno_copertina', 'bacchetta_1', 'bacchetta_2', 'moneta_1', 'moneta_2', 'moneta_3', 'tavoletta', 'biglietto', 'tovagliolo']+INGREDIENTI
PESO = {'ciotola': 1.1, 'brodo': 1.9, 'negi': 1.5, **{k: 1.9 for k in ('uovo_1', 'uovo_2', 'chashu_1', 'chashu_2', 'naruto_1', 'naruto_2')}, 'nori_1': 1.3, 'nori_2': 1.3, 'portatile': 1.35, 'telefono': 1.3, 'mazzo': 1.5, 'stereo': 1.05, 'coni': 1.3, 'lampada': 1., 'globo': .7, 'pianta': .85, 'rullante': 1., 'quaderno_copertina': .9, 'quaderno': .8, 'biglietto': 1.7, 'biglietti': 1.5, 'tavoletta': .9, 'stilo': 1.5, 'dado_1': 1.6, 'dado_2': 1.6, 'moneta_1': 3.6, 'moneta_2': 3.6, 'moneta_3': 3.6, 'portatile_schermo': .7, 'tazza': 1.1, 'tovagliolo': 1.15, 'penna': 1.5}
mancano = [k for k in O if k not in FISSI+MOBILI+['piano', 'tappeto', 'muro']]; assert not mancano, mancano
bpy.context.view_layer.update()
# Facce mai visibili: un raggio da ogni faccia verso le posizioni possibili della camera
dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene
OCCHI = [Vector((x, y, z)) for x in (-.95, -.45, 0, .45, .95) for y, z in ((-1.4, 1.0), (-1.0, .5), (-.75, .95), (-.55, .3), (-.3, .6), (-.15, 1.1))]
# Le inquadrature basse di stereo e portatile, con il margine del puntatore
OCCHI += [Vector((x+d*math.sin(math.radians(a))*math.cos(math.radians(e)), y-d*math.cos(math.radians(a))*math.cos(math.radians(e)), .09+d*math.sin(math.radians(e)))) for x, y, giri in ((-.55, .23, (6, 15, 24)), (-.03, .32, (-3, 4, 11))) for a in giri for e in (9, 17) for d in (.6, 1.1)]
def si_vede(M, N, c, n, punti):
    w = M @ c; nn = (N @ n).normalized()
    ord_ = sorted(OCCHI, key=lambda e: (e-w).length_squared)
    for p in punti:
        q = M @ p
        for e in ord_:
            d = e-q; L = d.length; d /= L
            if nn.dot(d) <= .02: continue
            if not sc.ray_cast(dg, q+nn*.00025+d*.0001, d, distance=L)[0]: return True
    return False
def campioni(me, f, tri):
    """Punti sparsi sulle facce grandi: una faccia si può vedere solo da un bordo."""
    tt = [[me.vertices[i].co for i in t] for t in tri.get(f.index, [])]; pesi = [((b-a).cross(c-a)).length for a, b, c in tt]
    if f.area < 8e-6 or sum(pesi) <= 0: return
    for a, b, c in random.choices(tt, pesi, k=min(300, int(f.area*1e6/3))):
        u, v = random.random(), random.random(); u, v = (1-u, 1-v) if u+v > 1 else (u, v); yield a+(b-a)*u+(c-a)*v
casa = O['quaderno_copertina'].location.copy(); quota = {i: O[i].location.z for i in INGREDIENTI}
for k in FISSI+['portatile_schermo', 'telefono', 'tavoletta', 'biglietto', 'tovagliolo', 'quaderno_copertina']:
    # Sotto la copertina c'è la pagina, che si vede quando il quaderno si apre; sotto gli ingredienti ci sono gli spaghetti.
    O['quaderno_copertina'].location.z = casa.z+(5 if k == 'quaderno' else 0)
    for i in INGREDIENTI: O[i].location.z = quota[i]+(5 if k in ('brodo', 'ciotola') else 0)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    o = O[k]; M = o.matrix_world.copy(); N = M.to_3x3().inverted().transposed(); me = o.data; via = []; me.calc_loop_triangles(); tri = {}
    for t in me.loop_triangles: tri.setdefault(t.polygon_index, []).append(tuple(t.vertices))
    for f in me.polygons:
        c = f.center.copy(); pp = [c]+[me.vertices[i].co.lerp(c, .12) for i in f.vertices]
        if not si_vede(M, N, c, f.normal.copy(), pp) and not si_vede(M, N, c, f.normal.copy(), campioni(me, f, tri)): via.append(f.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); prima = len(bm.faces)
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in via], context='FACES'); O[k]['_nuova'] = 1; bm.to_mesh(me); bm.free(); print(f'{k}: {prima} -> {len(me.polygons)} facce')
O['quaderno_copertina'].location = casa
for i in INGREDIENTI: O[i].location.z = quota[i]
bpy.context.view_layer.update()
# La faccia interna della copertina è un pezzo a parte: si cuoce con il quaderno aperto
L, H = .142, .210
interno = lastra('quaderno_interno', L-.004, H-.004, .0002, .005, mat('risguardo', hexa('#e8ecf0'), .8), n=6); interno.data.transform(Matrix.Rotation(math.pi, 4, 'X')); interno.data.transform(Matrix.Translation((L/2, 0, -.0001)))
interno.parent = O['quaderno_copertina']; O['quaderno_interno'] = interno
for k in tuple(f'moneta_{i}' for i in range(1, 4)):  # il sotto non si vede mai (o si copia dal sopra)
    bm = bmesh.new(); bm.from_mesh(O[k].data); g = [f for f in bm.faces if f.normal.z < -.9]; bmesh.ops.delete(bm, geom=g, context='FACES'); bm.to_mesh(O[k].data); bm.free()
bm = bmesh.new(); bm.from_mesh(interno.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > -.9], context='FACES'); bm.to_mesh(interno.data); bm.free()
# Atlante
TUTTI = FISSI+MOBILI+['quaderno_interno']; PESO['quaderno_interno'] = .7
bpy.ops.object.select_all(action='DESELECT')
for k in TUTTI:
    me = O[k].data; me.calc_loop_triangles(); orig = me.uv_layers.active.name if me.uv_layers else None
    u = me.uv_layers.new(name='atlante'); me.uv_layers.active = u
    if orig: me.uv_layers[orig].active_render = True
    O[k].select_set(True)
bpy.context.view_layer.objects.active = O['stereo']
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
# Il globo sta in un'isola sola, vista da davanti: niente giunture su una superficie così liscia
g = O['globo'].data; c = Vector((0, 0, CENTRO_GLOBO)); n = Vector((-.35, -.85, .4)).normalized(); a = n.cross(Vector((0, 0, 1))).normalized(); b = a.cross(n)
for l in g.loops: d = (g.vertices[l.vertex_index].co-c).normalized(); t = math.acos(max(-1, min(1, d.dot(n)))); q = Vector((d.dot(a), d.dot(b))); q = q.normalized()*t if q.length > 1e-6 else q; g.uv_layers['atlante'].data[l.index].uv = (q.x, q.y)
# Scala reale (metri, compresa la scala dell'oggetto) per il peso di ogni pezzo
tot = 0
for k in TUTTI:
    o = O[k]; me = o.data; s = o.matrix_world.to_scale().x; uv = me.uv_layers['atlante'].data; n = len(uv); a = np.empty(n*2, 'f'); uv.foreach_get('uv', a); a = a.reshape(-1, 2)
    A3 = sum(f.area for f in me.polygons)*s*s; A2 = 0.
    for f in me.polygons:
        p = a[f.loop_start:f.loop_start+f.loop_total]; x, y = p[:, 0], p[:, 1]; A2 += abs(np.dot(x, np.roll(y, -1))-np.dot(y, np.roll(x, -1)))/2
    q = math.sqrt(A3/max(A2, 1e-12))*PESO.get(k, 1.); a *= q; uv.foreach_set('uv', a.ravel()); tot += A3*PESO.get(k, 1.)**2; print(f'{k}: {A3*1e4:.0f} cm2, {sum(len(f.vertices)-2 for f in me.polygons)} triangoli')
print('area pesata m2', tot, 'px/mm a 4096 con 70%:', math.sqrt(4096*4096*.7/tot)/1000)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0011, shape_method='CONCAVE', udim_source='CLOSEST_UDIM')
bpy.ops.object.mode_set(mode='OBJECT')
# Copertura
from PIL import Image, ImageDraw
im = Image.new('L', (2048, 2048)); d = ImageDraw.Draw(im)
for k in TUTTI:
    me = O[k].data; uv = me.uv_layers['atlante'].data
    for f in me.polygons: d.polygon([(uv[i].uv[0]*2048, 2048-uv[i].uv[1]*2048) for i in f.loop_indices], fill=255)
im.save(QUI+'/out/atlante.png'); print('copertura', np.asarray(im).mean()/255)
# UV del piano e del tappeto: pianta della scrivania
for k in ('piano', 'tappeto'):
    o = O[k]; me = o.data; M = o.matrix_world; u = me.uv_layers.new(name='atlante')
    for l in me.loops: p = M @ me.vertices[l.vertex_index].co; u.data[l.index].uv = ((p.x+.98)/1.96, (p.y+.66)/1.12)
    me.uv_layers.active = u
u = O['muro'].data.uv_layers.new(name='atlante')
for l in O['muro'].data.loops: p = O['muro'].data.vertices[l.vertex_index].co; u.data[l.index].uv = ((p.x+2.2)/4.4, (p.z+.8)/2.7)
for k, o in O.items(): o.name = k; o['pezzo'] = k
bpy.ops.wm.save_as_mainfile(filepath=QUI+'/scena.blend'); print('fatto', round(time.time()-t0), 's')
