"""Il ramen, con la sua immagine a parte: si apre da vicino e le bacchette ne sollevano i pezzi. Lo lancia tutto.sh, dopo il resto.
uso: ramen.py prepara | <giorno|sera> <aperto|chiuso|sollevati> <lato> <campioni> | componi <cartella>
`aperto` è il brodo senza niente sopra, `chiuso` gli ingredienti insieme, `sollevati` ognuno da solo, per le facce che gli altri coprono.
Le bacchette e la ciotola restano nell'immagine degli oggetti. La loro ombra sugli ingredienti la disegna la pagina, perché si muovono."""
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
import numpy as np, bmesh
cosa = sys.argv[1]; t0 = time.time(); SOPRA = [k for k in INGREDIENTI if not k.startswith('hashi')]; MIEI = ['brodo']+SOPRA; FILE = QUI+'/ramen.blend'; COTTO = os.environ.get('COTTO', QUI+'/cotto')
PESO = {'brodo': 1., 'negi': 1.15, **{k: 1.35 for k in SOPRA if k[:4] in ('uovo', 'char', 'chas', 'naru')}, 'nori_1': .8, 'nori_2': .8}
if cosa == 'prepara':
    O = costruisci(); bpy.context.view_layer.update()
    # Degli spaghetti si vede solo il sopra: via le facce che guardano in giù e ciò che sta sotto il brodo.
    me = O['brodo'].data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.42 or f.calc_center_median().z < .0505-.0014], context='FACES'); prima = len(me.polygons); bm.to_mesh(me); bm.free(); print('brodo', prima, '->', len(me.polygons), 'facce')
    bpy.ops.object.select_all(action='DESELECT')
    for k in MIEI:
        me = O[k].data; orig = me.uv_layers.active.name if me.uv_layers else None; me.uv_layers.active = me.uv_layers.new(name='atlante')
        if orig: me.uv_layers[orig].active_render = True
        O[k].select_set(True)
    bpy.context.view_layer.objects.active = O['brodo']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    # Gli spaghetti hanno già la loro mappa, a strisce e in metri; le altre facce del brodo si portano alla stessa scala.
    me = O['brodo'].data; uv, fili = me.uv_layers['atlante'].data, me.uv_layers['filo'].data; pasta = {i for i, m in enumerate(me.materials) if m.name.startswith('pasta')}; altre = [f for f in me.polygons if f.material_index not in pasta]
    def area(p): return abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p))))/2
    q = math.sqrt(sum(f.area for f in altre)/sum(area([uv[l].uv for l in f.loop_indices]) for f in altre))
    for f in me.polygons:
        for l in f.loop_indices: uv[l].uv = fili[l].uv if f.material_index in pasta else uv[l].uv*q
    tot = 0
    for k in MIEI:
        me = O[k].data; uv = me.uv_layers['atlante'].data; a = np.empty(len(uv)*2, 'f'); uv.foreach_get('uv', a); a = a.reshape(-1, 2); A3 = sum(f.area for f in me.polygons); A2 = 0.
        for f in me.polygons: p = a[f.loop_start:f.loop_start+f.loop_total]; x, y = p[:, 0], p[:, 1]; A2 += abs(np.dot(x, np.roll(y, -1))-np.dot(y, np.roll(x, -1)))/2
        a *= math.sqrt(A3/max(A2, 1e-12))*PESO[k]; uv.foreach_set('uv', a.ravel()); tot += A3*PESO[k]**2; print(f'{k}: {A3*1e4:.0f} cm2')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0012, shape_method='CONCAVE', udim_source='CLOSEST_UDIM'); bpy.ops.object.mode_set(mode='OBJECT')
    piene = sum(area([l.uv for l in O[k].data.uv_layers['atlante'].data[f.loop_start:f.loop_start+f.loop_total]]) for k in MIEI for f in O[k].data.polygons); print('copertura', round(piene, 2))
    for k, o in O.items(): o.name = k; o['pezzo'] = k
    bpy.ops.wm.save_as_mainfile(filepath=FILE); print('area pesata, cm2', round(tot*1e4), 'fatto', round(time.time()-t0), 's')
elif cosa == 'componi':
    from resa import *; from pezzi import codifica, leggi as leggi_geometria, mobile, scatola, scrivi, triangoli, W
    DEST = sys.argv[2]; bpy.ops.wm.open_mainfile(filepath=FILE); O = {o.name: o for o in bpy.data.objects if 'pezzo' in o}
    nuovi = {k: codifica(k, *(triangoli(O[k], W @ O[k].matrix_world) if k == 'brodo' else mobile(k, O[k]))) for k in MIEI}
    pezzi, scatole = leggi_geometria(f'{DEST}/geometria.bin'); pezzi = [nuovi.get(d['nome'], (d, b)) for d, b in pezzi]; scatole.update({k: scatola(O[k]) for k in MIEI})
    print('geometria', scrivi(f'{DEST}/geometria.bin', pezzi, scatole)//1024, 'KB', {k: d['indici']//3 for k, (d, _) in nuovi.items()})
    for ora in ('giorno', 'sera'):
        x, m = 0, False
        for k in ('chiuso', 'aperto'): n = leggi(f'ramen-{ora}-{k}')[..., 3] > .5; x = np.where(n[..., None], leggi(f'ramen-{ora}-{k}-pulito')[..., :3], x); m = m | n
        n = leggi(f'ramen-{ora}-sollevati')[..., 3] > .5; x = scopri(x, leggi(f'ramen-{ora}-sollevati-pulito')[..., :3], n, .16, .40)  # più largo che altrove: i pezzi si toccano, e l'ombra del contatto resterebbe come una riga
        x = curva(riempi(x, m), ESPOSIZIONE[ora]); print('copertura', round(float(m.mean()), 2)); salva(x, f'ramen-{ora}-2', 84, dest=DEST); salva(x, f'ramen-{ora}-1', 84, (1024, 1024), dest=DEST)
else:
    def allarga(o):
        """Allontana gli anelli del cipollotto uno dall'altro: nel mucchio si fanno buio, e le bacchette ne sollevano solo alcuni."""
        bm = bmesh.new(); bm.from_mesh(o.data); visti = set()
        for v in bm.verts:
            if v in visti: continue
            isola, coda = [], [v]; visti.add(v)
            while coda:
                x = coda.pop(); isola.append(x)
                for e in x.link_edges:
                    y = e.other_vert(x)
                    if y not in visti: visti.add(y); coda.append(y)
            c = sum((x.co for x in isola), Vector())/len(isola); via = Vector((c.x*4, c.y*4, 0))
            for x in isola: x.co += via
        bm.to_mesh(o.data); bm.free()
    ora, cosa, lato, camp = cosa, sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); bpy.ops.wm.open_mainfile(filepath=FILE); O = {o.name: o for o in bpy.data.objects if 'pezzo' in o}
    luce(ora, O); motore(camp); s = bpy.context.scene; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; s.render.use_persistent_data = True; s.cycles.sample_clamp_indirect = 4
    s.camera = camera('c', (RAMEN[0], RAMEN[1]-.46, .47), (*RAMEN, .06), 30, 1440, 900)  # da dove si guarda la ciotola aperta
    b = s.render.bake; b.use_pass_direct = b.use_pass_indirect = b.use_pass_diffuse = b.use_pass_glossy = b.use_pass_transmission = b.use_pass_emit = b.use_pass_color = True; b.view_from = 'ACTIVE_CAMERA'; b.target = 'IMAGE_TEXTURES'
    file = f'ramen-{ora}-{cosa}'; im = bpy.data.images.new(file, lato, lato, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0)
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'cottura'; n.image = im; m.node_tree.nodes.active = n
        for x in m.node_tree.nodes: x.select = x == n
    for k in INGREDIENTI: O[k].hide_render = cosa == 'aperto' or k.startswith('hashi')
    for i, gruppo in enumerate({'aperto': [['brodo']], 'chiuso': [SOPRA], 'sollevati': [[k] for k in SOPRA]}[cosa]):
        if cosa == 'sollevati':
            for k in MIEI+['ciotola']: O[k].hide_render = k != gruppo[0]
            if gruppo[0] == 'negi': allarga(O['negi'])
        bpy.ops.object.select_all(action='DESELECT')
        for k in gruppo: O[k].select_set(True); u = O[k].data.uv_layers; u.active = u['atlante']
        bpy.context.view_layer.objects.active = O[gruppo[0]]; bpy.ops.object.bake(type='COMBINED', use_clear=i == 0, margin=0)
    os.makedirs(COTTO, exist_ok=True); im.filepath_raw = f'{COTTO}/{file}.exr'; im.file_format = 'OPEN_EXR'; im.save(); print(file, lato, round(time.time()-t0), 's', flush=True)
