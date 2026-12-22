"""La scena intera. `costruisci()` crea gli oggetti, `luce('giorno'|'sera')` accende le luci."""
import bpy, math, sys, os
from mathutils import Vector, Matrix
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
import mod; from mod import *
mod.RIS = QUI+'/font'; PH = QUI+'/modelli'; SITO = os.path.dirname(os.path.dirname(QUI))
FERMI = []; MOSSI = []

def poggia(o, x, y, z=0., gradi=0., scala=1., corica=None):
    """Origine al centro della base, poi appoggia l'oggetto a quota z."""
    o.data.transform(o.matrix_world); o.matrix_world = Matrix()
    if corica: o.data.transform(Matrix.Rotation(math.radians(corica[1]), 4, corica[0]))
    c = [v.co for v in o.data.vertices]; mi = [min(q[i] for q in c) for i in range(3)]; ma = [max(q[i] for q in c) for i in range(3)]
    o.data.transform(Matrix.Translation((-(mi[0]+ma[0])/2, -(mi[1]+ma[1])/2, -mi[2]))); return metti(o, x, y, z, gradi, scala)
def costruisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    O = {}
    # Piano, tappetino, muro
    legno = mat('legno', rug=.42); n, l = legno.node_tree.nodes, legno.node_tree.links
    c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = math.pi/2; mp.inputs['Scale'].default_value = (1/.95,)*3; l.new(c.outputs['Object'], mp.inputs[0])
    for k, su in (('diff', 'Base Color'), ('arm', None), ('nor_gl', None)):
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{PH}/oak_veneer_01/textures/oak_veneer_01_{k}_2k.jpg'); l.new(mp.outputs[0], t.inputs[0])
        if k == 'diff': l.new(t.outputs[0], n['Principled BSDF'].inputs[su])
        else: t.image.colorspace_settings.name = 'Non-Color'
        if k == 'arm': sp = n.new('ShaderNodeSeparateColor'); l.new(t.outputs[0], sp.inputs[0]); l.new(sp.outputs[1], n['Principled BSDF'].inputs['Roughness'])
        if k == 'nor_gl': nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .5; l.new(t.outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], n['Principled BSDF'].inputs['Normal'])
    O['piano'] = lastra('piano', 1.96, 1.12, .034, .012, legno, .004, 6, z=-.034); O['piano'].location.y = -.10
    feltro = rilievo(mat('feltro', hexa('#2b3033'), .95), 1500, .5, .0004, dettaglio=8, varia=(hexa('#25292c'), hexa('#363c40')))
    O['tappeto'] = metti(lastra('tappeto', .92, .40, .003, .014, feltro, .0008, 8), .03, -.155)
    muro = rilievo(mat('muro', hexa('#0f5a46'), .85), 18, .25, .004, dettaglio=10)
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(p) for p in ((-2.2, .47, -.8), (2.2, .47, -.8), (2.2, .47, 1.9), (-2.2, .47, 1.9))]); O['muro'] = oggetto('muro', bm, muro, None)
    # Portatile
    b, s = portatile(); metti(b, -.02, .185, .0, 4); s.parent = b; s.location = (0, .1035, .0118); s.rotation_euler.x = math.radians(-20); O['portatile'] = b; O['portatile_schermo'] = s
    O['telefono'] = metti(telefono(), .205, -.165, .003, -11)
    # Taccuino
    q, cop, (L, H, Sp) = quaderno(); metti(q, .60, -.10, 0, -14); cop.parent = q; cop.location = (-L/2, 0, Sp-.0022); O['quaderno'] = q; O['quaderno_copertina'] = cop
    O['mazzo'] = metti(mazzo(SITO+'/public/carte/dorso-fronte.webp'), .045, -.200, .003, 9)
    # Batteria: pad e bacchette
    O['pad'] = metti(pad(), -.68, -.115)
    for i, (x, y, g, z) in enumerate(((-.655, -.300, 14, .0073), (-.660, -.352, 7, .0073))): O[f'bacchetta_{i+1}'] = metti(bacchetta(f'bacchetta_{i+1}'), x-.18, y-.02, z, g); 
    O['tazza'] = metti(tazza(), .315, .105, 0, -35)
    for i, (t, r, x, y, z, g) in enumerate((('2', .0129, .335, -.245, .003, 20), ('1', .0116, .3345, -.2445, .0052, -40), ('50', .0121, .362, -.262, .003, 75), ('5', .0106, .325, -.285, .003, 10))): O[f'moneta_{i+1}'] = metti(moneta(f'moneta_{i+1}', t, r), x, y, z, g)
    for i, (x, y, g, r) in enumerate(((-.055, -.300, 25, (0, 0, 0)), (-.026, -.318, -17, (math.pi/2, 0, 0)))): d = metti(dado(f'dado_{i+1}'), x, y, .003+.00775, g); d.data.transform(Matrix.Rotation(r[0], 4, 'X')); O[f'dado_{i+1}'] = d
    # Modelli CC0 di Poly Haven
    st = importa(PH, 'boombox')[0]; st.name = 'stereo'; metti(st, -.56, .255, 0, 15, .60); O['stereo'] = st
    la = importa(PH, 'desk_lamp_arm_01')[0]; la.name = 'lampada'; metti(la, .640, .285, 0, 122, .84); O['lampada'] = la
    pi = unisci('pianta', importa(PH, 'potted_plant_04')); metti(pi, .815, .13, 0, 40, .95); O['pianta'] = pi
    cl = importa(PH, 'clipboard')[0]; cl.name = 'cartellina'; metti(cl, -.300, -.140, .0032, 8, .92); O['cartellina'] = cl
    # Il foglio nella cartellina: bianco, il testo e i segni li disegna la pagina.
    carta = mat('foglio', (.82, .82, .80), .85); fo = lastra('foglio', .190, .262, .0006, .0008, carta, 0, 2); uv = fo.data.uv_layers.new(name='foglio')
    for l in fo.data.loops: v = fo.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (v.x/.190+.5, v.y/.262+.5)
    fo.location = (-.300+.0045, -.140-.0125*1.6, .0075); fo.rotation_euler.z = math.radians(8.6); O['foglio'] = fo
    per = {o.name.replace('stationery_supplies_', ''): o for o in importa(PH, 'stationery_supplies', ['pencilcup', 'pencil_new_a', 'pencil_new_b', 'pencil_used', 'pen_blue', 'pen_red', 'eraser'])}
    O['portapenne'] = poggia(per['pencilcup'], .335, .325, 0, 20, 1.05); O['portapenne'].name = 'portapenne'
    for i, (k, gx, gy, gz) in enumerate((('pencil_new_a', 14, 5, 0), ('pencil_new_b', -9, 12, 90), ('pencil_used', 6, -14, 200), ('pen_blue', -13, -6, 300))):
        o = per[k]; poggia(o, 0, 0, corica=('Y', 90 if k.startswith('pencil') else -90)); o.rotation_euler = (math.radians(gx), math.radians(gy), math.radians(gz)); o.location = (.335+math.radians(gy)*.03, .325-math.radians(gx)*.03, .004); o.name = f'matita_{i+1}'; O[o.name] = o
    O['penna_rossa'] = poggia(per['pen_red'], -.125, -.150, .003, 78); O['penna_rossa'].name = 'penna_rossa'
    O['gomma'] = poggia(per['eraser'], .245, .235, 0, -25); O['gomma'].name = 'gomma'
    fg = importa(PH, 'office_notepads', ['sticky_stack'])[0]; O['foglietti'] = poggia(fg, -.265, .125, 0, -8); fg.name = 'foglietti'
    ca = importa(PH, 'postcard_set_01', ['postcard_13'])[0]; ca.name = 'cartolina'; poggia(ca, .60, -.345, 0, 13, .95, ('X', -90)); O['cartolina'] = ca
    ch = importa(PH, 'chess_set', ['piece_knight_white_01'])[0]; ch.name = 'cavallo'; poggia(ch, .475, .085, 0, 150, .95); O['cavallo'] = ch
    # Il cavo del portatile, che scende dietro il piano
    cu = bpy.data.curves.new('cavo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0021; cu.bevel_resolution = 3; sp = cu.splines.new('BEZIER'); pp = [(-.168, .235, .006), (-.235, .262, .0022), (-.262, .335, .0022), (-.215, .40, .0022), (-.235, .462, .0022), (-.235, .475, -.05)]
    sp.bezier_points.add(len(pp)-1)
    for b_, p_ in zip(sp.bezier_points, pp): b_.co = p_; b_.handle_left_type = b_.handle_right_type = 'AUTO'
    cv = bpy.data.objects.new('cavo', cu); bpy.context.collection.objects.link(cv); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(cv.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(cv)
    me.materials.clear(); me.materials.append(mat('cavo', (.62, .62, .62), .5)); cv = bpy.data.objects.new('cavo', me); bpy.context.collection.objects.link(cv); O['cavo'] = cv
    return O

def luce(modo, O):
    bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT' or o.name.startswith('finestra')]: bpy.data.objects.remove(o)
    w = bpy.data.worlds.get('mondo') or bpy.data.worlds.new('mondo'); bpy.context.scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    def nuova(nome, tipo, dove, verso, **k):
        d = bpy.data.lights.new(nome, tipo); o = bpy.data.objects.new(nome, d); bpy.context.collection.objects.link(o); o.location = dove
        o.rotation_euler = (Vector(verso)-Vector(dove)).to_track_quat('-Z', 'Y').to_euler()
        for a, v in k.items(): setattr(d, a, v)
        return o
    if modo == 'giorno':
        bg.inputs[0].default_value = (.62, .72, .85, 1); bg.inputs[1].default_value = .52
        nuova('sole', 'SUN', (-2.2, -.9, 2.3), (0, .1, 0), energy=6.2, angle=math.radians(2.4), color=(1, .86, .68))
        nuova('cielo', 'AREA', (-2.0, -.6, 1.7), (0, 0, 0), energy=34, size=1.3, color=(.80, .90, 1))
        # Il telaio della finestra: taglia il sole in riquadri, come in una stanza vera.
        nero = bpy.data.materials.get('telaio') or mat('telaio', (.05, .05, .05), .9); d = Vector((-2.2, -1.0, 2.3)).normalized(); c = d*1.75+Vector((-.05, .05, 0))
        bm = bmesh.new(); R = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        def asse(x0, x1, y0, y1): bm.faces.new([bm.verts.new(c+(R @ Vector((x, y, 0)))) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
        W, H, t = .64, .60, .017
        asse(-3, -W, -3, 3); asse(W, 3, -3, 3); asse(-W, W, H, 3); asse(-W, W, -3, -H)
        asse(-t, t, -H, H)
        asse(-W, W, .12-t, .12+t); o = oggetto('finestra', bm, nero, None); o.visible_camera = False; o.visible_glossy = False; o.visible_diffuse = False
    else:
        bg.inputs[0].default_value = (.20, .27, .46, 1); bg.inputs[1].default_value = .46
        L = O['lampada']; q = L.matrix_world; testa, verso = lampadina(L); print('lampadina', [round(x, 4) for x in testa], [round(x, 3) for x in verso])
        nuova('bulbo', 'SPOT', testa, testa+verso, energy=15, spot_size=math.radians(150), spot_blend=.55, shadow_soft_size=.028, color=(1, .66, .36))
        nuova('luna', 'AREA', (-2.0, -.6, 1.7), (0, 0, 0), energy=34, size=1.3, color=(.52, .66, 1))
def lampadina(L):
    """Centro della lampadina e direzione del paralume, misurati sul modello."""
    M = L.matrix_world; c, d = Vector((-.012, .190, .655)), Vector((-.16, .42, -.89)).normalized()
    return M @ (c+d*.045), (M.to_3x3() @ d).normalized()

def camera(nome, dove, verso, fov, W, H, verticale=True):
    c = bpy.data.cameras.new(nome); o = bpy.data.objects.new(nome, c); bpy.context.collection.objects.link(o); o.location = dove
    o.rotation_euler = (Vector(verso)-Vector(dove)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.clip_start = .02; return o
def motore(campioni=48, soglia=.03):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = campioni; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.adaptive_threshold = soglia
    s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False; s.render.threads_mode = 'AUTO'
    s.view_settings.view_transform = 'Raw' if False else 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
