"""La scena intera. `costruisci()` crea gli oggetti, `luce('giorno'|'sera')` accende le luci."""
import bpy, math, sys, os
from mathutils import Vector, Matrix
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
import mod; from mod import *
mod.RIS = QUI+'/font'; PH = QUI+'/modelli'; mod.NOCE = PH+'/walnut_veneer/textures/walnut_veneer_diff_2k.jpg'; SITO = os.environ.get('SITO', os.path.dirname(os.path.dirname(QUI)))
STEREO = (-.56, .262, 0, 15); RAMEN = (-.290, .138); LAMPADA = (.585, .255, 0, 20)
INGREDIENTI = ['uovo_1', 'uovo_2', 'chashu_1', 'chashu_2', 'naruto_1', 'naruto_2', 'nori_1', 'nori_2', 'negi', 'hashi_1', 'hashi_2']  # si sollevano dalla ciotola

def costruisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    O = {}
    # Piano, tappetino, muro
    legno = mat('legno', rug=.42); n, l = legno.node_tree.nodes, legno.node_tree.links
    c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = math.pi/2; mp.inputs['Scale'].default_value = (1/.95,)*3; l.new(c.outputs['Object'], mp.inputs[0])
    chiaro = QUI+'/out/legno_2k.jpg'; os.makedirs(QUI+'/out', exist_ok=True); schiarisci(f'{PH}/oak_veneer_01/textures/oak_veneer_01_diff_2k.jpg', chiaro)
    for k, su in (('diff', 'Base Color'), ('arm', None), ('nor_gl', None)):
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(chiaro if k == 'diff' else f'{PH}/oak_veneer_01/textures/oak_veneer_01_{k}_2k.jpg'); l.new(mp.outputs[0], t.inputs[0])
        if k == 'diff': l.new(t.outputs[0], n['Principled BSDF'].inputs[su])
        else: t.image.colorspace_settings.name = 'Non-Color'
        if k == 'arm': sp = n.new('ShaderNodeSeparateColor'); l.new(t.outputs[0], sp.inputs[0]); l.new(sp.outputs[1], n['Principled BSDF'].inputs['Roughness'])
        if k == 'nor_gl': nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .5; l.new(t.outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], n['Principled BSDF'].inputs['Normal'])
    O['piano'] = lastra('piano', 1.96, 1.12, .034, .012, legno, .004, 6, z=-.034); O['piano'].location.y = -.10
    feltro = rilievo(mat('feltro', FELTRO, .95), 1500, .5, .0004, dettaglio=8, varia=COLORI['feltro'])
    O['tappeto'] = metti(lastra('tappeto', .92, .40, .003, .014, feltro, .0008, 8), .03, -.155)
    muro = rilievo(mat('muro', COLORI['muro'], .85), 18, .25, .004, dettaglio=10)
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(p) for p in ((-2.2, .47, -.8), (2.2, .47, -.8), (2.2, .47, 1.9), (-2.2, .47, 1.9))]); O['muro'] = oggetto('muro', bm, muro, None)
    # Portatile
    b, s = portatile(); metti(b, -.02, .185, .0, 4); s.parent = b; s.location = (0, .1035, .0118); s.rotation_euler.x = math.radians(-20); O['portatile'] = b; O['portatile_schermo'] = s
    O['telefono'] = metti(telefono(), .205, -.165, .003, -11)
    # Taccuino
    q, cop, (L, H, Sp) = quaderno(); metti(q, .60, -.10, 0, -14); cop.parent = q; cop.location = (-L/2, 0, Sp-.0022); O['quaderno'] = q; O['quaderno_copertina'] = cop
    O['mazzo'] = metti(mazzo(SITO+'/public/scrivania/dorso.webp'), .045, -.200, .003, 9)
    # Batteria: rullante e bacchette
    O['rullante'] = metti(rullante(), -.685, -.095, 0, 9)
    for i, (x, y, g, z) in enumerate(((-.655, -.300, 14, .0073), (-.660, -.352, 7, .0073))): O[f'bacchetta_{i+1}'] = metti(bacchetta(f'bacchetta_{i+1}'), x-.18, y-.02, z, g); 
    O['tazza'] = metti(tazza(), .245, .135, 0, -35)
    for i, (t, x, y, g) in enumerate((('yen', .318, -.236, 12), ('sterlina', .356, -.254, -8), ('cent', .326, -.274, 20))): O[f'moneta_{i+1}'] = metti(moneta(f'moneta_{i+1}', t), x, y, .003, g, 1.32)
    for i, (x, y, g, r) in enumerate(((-.055, -.300, 25, (0, 0, 0)), (-.026, -.318, -17, (math.pi/2, 0, 0)))): d = metti(dado(f'dado_{i+1}'), x, y, .003+.00775, g); d.data.transform(Matrix.Rotation(r[0], 4, 'X')); O[f'dado_{i+1}'] = d
    # Lo stereo, la lampada, il tablet con la sua penna, i biglietti da visita
    st, co = stereo(); metti(st, *STEREO); metti(co, *STEREO); O['stereo'] = st; O['coni'] = co
    la, gl = lampada(); metti(la, *LAMPADA); metti(gl, *LAMPADA); O['lampada'] = la; O['globo'] = gl
    # Il ramen, fra lo stereo e il portatile. Gli ingredienti sono pezzi staccati: la pagina li solleva.
    RX, RY = RAMEN
    for k, o in ramen(QUI+'/out').items(): o.location.x += RX; o.location.y += RY; O[k] = o
    O['tavoletta'] = metti(tavoletta(), -.262, -.158, .003, 5)
    O['stilo'] = metti(stilo(), -.098, -.245, .003+.0044, 80)
    pi, bi = biglietti(); metti(pi, .605, -.335, 0, 13); metti(bi, .605, -.335, .0062, 13); O['biglietti'] = pi; O['biglietto'] = bi
    # Il tovagliolo di Napkin sta a cavallo del tappetino, con la penna accanto
    O['tovagliolo'] = scavalca(metti(tovagliolo(), .383, .000, 0, -11, 1.2), .045, .003); O['penna'] = metti(penna(), .507, -.032, .0047, 81)
    # Un modello CC0 di Poly Haven
    pi = unisci('pianta', importa(PH, 'potted_plant_04')); metti(pi, .815, .13, 0, 40, .95); O['pianta'] = pi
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
        # Il globo è acceso e non fa ombra a sé stesso
        g = O['globo']; g.visible_shadow = False; m = g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs; m['Emission Color'].default_value = (1, .80, .56, 1)
        # Vetro opalino: verso il bordo il globo è un po' meno luminoso
        t = g.data.materials[0].node_tree; w_ = t.nodes.new('ShaderNodeLayerWeight'); w_.inputs['Blend'].default_value = .5; r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs['To Min'].default_value = 1.55; r.inputs['To Max'].default_value = .80; t.links.new(w_.outputs['Facing'], r.inputs['Value']); t.links.new(r.outputs[0], m['Emission Strength'])
        x, y, z = LAMPADA[0], LAMPADA[1], CENTRO_GLOBO; nuova('bulbo', 'POINT', (x, y, z), (x, y, 0), energy=17, shadow_soft_size=.055, color=(1, .72, .45))
        nuova('luna', 'AREA', (-2.0, -.6, 1.7), (0, 0, 0), energy=34, size=1.3, color=(.52, .66, 1))
def camera(nome, dove, verso, fov, W, H, verticale=True):
    c = bpy.data.cameras.new(nome); o = bpy.data.objects.new(nome, c); bpy.context.collection.objects.link(o); o.location = dove
    o.rotation_euler = (Vector(verso)-Vector(dove)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.clip_start = .02; return o
def motore(campioni=48, soglia=.03):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = campioni; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.adaptive_threshold = soglia
    s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False; s.render.threads_mode = 'AUTO'
    s.view_settings.view_transform = 'Raw' if False else 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
