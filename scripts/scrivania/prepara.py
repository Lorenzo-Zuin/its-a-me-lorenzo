"""Prima fase: dalla scena ai pezzi per il web. Toglie le facce che nessuna inquadratura vede, crea l'atlante, salva scena.blend."""
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
import numpy as np, bmesh
t0 = time.time(); O = costruisci(); per = O.pop('_cancelleria', None)
FISSI = ['portatile', 'quaderno', 'mazzo', 'pad', 'tazza', 'stereo', 'lampada', 'pianta', 'cartellina', 'foglio', 'portapenne', 'matita_1', 'matita_2', 'matita_3', 'matita_4', 'gomma', 'foglietti', 'cavallo', 'cavo', 'dado_1', 'dado_2']
MOBILI = ['portatile_schermo', 'telefono', 'quaderno_copertina', 'bacchetta_1', 'bacchetta_2', 'moneta_1', 'moneta_2', 'moneta_3', 'moneta_4', 'penna_rossa', 'cartolina']
PESO = {'portatile': 1.35, 'telefono': 1.3, 'mazzo': 1.5, 'stereo': 1.25, 'cartellina': .8, 'foglio': .45, 'lampada': .75, 'pianta': .8, 'pad': .75, 'quaderno_copertina': .9, 'quaderno': .8, 'cartolina': 2.1, 'cavo': .6, 'dado_1': 1.6, 'dado_2': 1.6, 'moneta_1': 2.2, 'moneta_2': 2.2, 'moneta_3': 2.2, 'moneta_4': 2.2, 'penna_rossa': 1.6, 'portatile_schermo': .7, 'tazza': 1.1, 'cavallo': 1.2}
mancano = [k for k in O if k not in FISSI+MOBILI+['piano', 'tappeto', 'muro']]; assert not mancano, mancano
def attivo(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
# Mesh indipendenti e snellite
for k, q in (('lampada', .34), ('cartellina', .4), ('cavallo', .45)):
    attivo(O[k]); m = O[k].modifiers.new('d', 'DECIMATE'); m.ratio = q; bpy.ops.object.modifier_apply(modifier='d')
bpy.context.view_layer.update()
# Facce mai visibili: un raggio da ogni faccia verso le posizioni possibili della camera
dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene
OCCHI = [Vector((x, y, z)) for x in (-.95, -.45, 0, .45, .95) for y, z in ((-1.4, 1.0), (-1.0, .5), (-.75, .95), (-.55, .3), (-.3, .6), (-.15, 1.1))]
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
casa = O['quaderno_copertina'].location.copy()
for k in FISSI+['portatile_schermo', 'telefono', 'cartolina', 'quaderno_copertina']:
    # sotto la copertina c'è la pagina, che si vede quando il quaderno si apre
    O['quaderno_copertina'].location.z = casa.z+(5 if k == 'quaderno' else 0); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    o = O[k]; M = o.matrix_world.copy(); N = M.to_3x3().inverted().transposed(); me = o.data; via = []
    for f in me.polygons:
        c = f.center.copy(); pp = [c]+[me.vertices[i].co.lerp(c, .12) for i in f.vertices]
        if not si_vede(M, N, c, f.normal.copy(), pp): via.append(f.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); prima = len(bm.faces)
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in via], context='FACES'); O[k]['_nuova'] = 1; bm.to_mesh(me); bm.free(); print(f'{k}: {prima} -> {len(me.polygons)} facce')
O['quaderno_copertina'].location = casa; bpy.context.view_layer.update()
# La faccia interna della copertina è un pezzo a parte: si cuoce con il quaderno aperto
L, H = .142, .210
interno = lastra('quaderno_interno', L-.004, H-.004, .0002, .005, mat('risguardo', hexa('#e9e2d0'), .8), n=6); interno.data.transform(Matrix.Rotation(math.pi, 4, 'X')); interno.data.transform(Matrix.Translation((L/2, 0, -.0001)))
interno.parent = O['quaderno_copertina']; O['quaderno_interno'] = interno
for k in tuple(f'moneta_{i}' for i in range(1, 5)):  # il sotto non si vede mai (o si copia dal sopra)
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
