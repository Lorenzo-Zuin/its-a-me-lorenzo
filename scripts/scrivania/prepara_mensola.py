"""Aggiunge la mensola a scena.blend, dopo prepara.py: toglie le facce che nessuno può vedere e prepara il suo atlante, separato da quello degli
altri oggetti. Rieseguirla sostituisce la mensola e lascia il resto com'è."""
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
import mensola as M, numpy as np, bmesh, random; random.seed(1); t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=QUI+'/scena.blend')
for o in [o for o in bpy.data.objects if o.get('pezzo') in M.MATTONI+M.FERMI]: bpy.data.objects.remove(o)
O = M.mensola(); assert sorted(O) == sorted(M.MATTONI+M.FERMI); PESO = {'mensola': .82}
bpy.context.view_layer.update()
# Chi guarda sta sempre dalla parte della stanza. I mattoni che si smontano tengono tutte le facce, e intanto non coprono le altre.
for k in M.MATTONI: O[k].location.z += 5
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene
OCCHI = [Vector((x, y, z)) for x in (-1.0, -.4, -.1, .17, .45, .8) for y, z in ((-1.2, 1.1), (-.6, .25), (-.5, .7), (-.1, .45), (.0, .55), (.1, .30))]
for k in M.FERMI:
    o = O[k]; me = o.data; me.calc_loop_triangles(); tri = {}; via = []
    for t in me.loop_triangles: tri.setdefault(t.polygon_index, []).append([me.vertices[i].co for i in t.vertices])
    for f in me.polygons:
        punti = [f.center]+[me.vertices[i].co.lerp(f.center, .12) for i in f.vertices]
        for a, b, c in random.choices(tri[f.index], k=min(200, int(f.area*1e6/4))):
            u, v = random.random(), random.random(); u, v = (1-u, 1-v) if u+v > 1 else (u, v); punti.append(a+(b-a)*u+(c-a)*v)
        def vista(p):
            for e in OCCHI:
                d = e-p; l = d.length; d /= l
                if f.normal.dot(d) > .02 and not sc.ray_cast(dg, p+f.normal*.0002+d*.0001, d, distance=l)[0]: return True
            return False
        if not any(vista(p) for p in punti): via.append(f.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); n = len(bm.faces); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in via], context='FACES'); bm.to_mesh(me); bm.free(); print(f'{k}: {n} -> {len(me.polygons)} facce')
for k in M.MATTONI: O[k].location.z -= 5
bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT')
for o in O.values(): u = o.data.uv_layers.new(name='atlante'); o.data.uv_layers.active = u; o.select_set(True)
bpy.context.view_layer.objects.active = O['mensola']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
tot = 0
for k, o in O.items():
    me = o.data; uv = me.uv_layers['atlante'].data; a = np.empty(len(uv)*2, 'f'); uv.foreach_get('uv', a); a = a.reshape(-1, 2); A3 = sum(f.area for f in me.polygons); A2 = 0.
    for f in me.polygons: p = a[f.loop_start:f.loop_start+f.loop_total]; x, y = p[:, 0], p[:, 1]; A2 += abs(np.dot(x, np.roll(y, -1))-np.dot(y, np.roll(x, -1)))/2
    w = PESO.get(k, 1.); a *= math.sqrt(A3/max(A2, 1e-12))*w; uv.foreach_set('uv', a.ravel()); tot += A3*w*w
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0010, shape_method='CONCAVE', udim_source='CLOSEST_UDIM'); bpy.ops.object.mode_set(mode='OBJECT')
from PIL import Image, ImageDraw
im = Image.new('L', (2048, 2048)); d = ImageDraw.Draw(im)
for o in O.values():
    uv = o.data.uv_layers['atlante'].data
    for f in o.data.polygons: d.polygon([(uv[i].uv[0]*2048, 2048-uv[i].uv[1]*2048) for i in f.loop_indices], fill=255)
os.makedirs(QUI+'/out', exist_ok=True); im.save(QUI+'/out/atlante-mensola.png'); c = np.asarray(im).mean()/255; print('copertura', c, 'px/mm a 2048', math.sqrt(2048**2*c/tot)/1000, 'triangoli', sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in O.values()))
for k, o in O.items(): o.name = k; o['pezzo'] = k
bpy.ops.wm.save_as_mainfile(filepath=QUI+'/scena.blend'); print('fatto', round(time.time()-t0), 's')
