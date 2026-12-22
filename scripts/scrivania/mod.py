"""Pezzi della scrivania costruiti qui: misure in metri, piano a z = 0, x a destra, y verso il muro."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
RIS = ''  # cartella delle risorse, impostata da scena.py

def mat(nome, colore=(.8,.8,.8), rug=.5, metallo=0., **k):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colore, 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metallo
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
def hexa(h):
    """Da colore scritto come nelle pagine a luce lineare."""
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)
def rilievo(m, scala=400., forza=.1, dist=.0005, tipo='ShaderNodeTexNoise', dettaglio=4., stira=None, varia=None):
    n, l = m.node_tree.nodes, m.node_tree.links
    c = n.new('ShaderNodeTexCoord'); t = n.new(tipo); b = n.new('ShaderNodeBump')
    v = c.outputs['Object']
    if stira:
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stira; l.new(v, mp.inputs['Vector']); v = mp.outputs['Vector']
    l.new(v, t.inputs['Vector']); t.inputs['Scale'].default_value = scala
    if 'Detail' in t.inputs: t.inputs['Detail'].default_value = dettaglio
    b.inputs['Strength'].default_value = forza; b.inputs['Distance'].default_value = dist
    o = t.outputs['Fac'] if 'Fac' in t.outputs else t.outputs[0]
    l.new(o, b.inputs['Height']); l.new(b.outputs['Normal'], n['Principled BSDF'].inputs['Normal'])
    if varia:  # il colore oscilla fra due toni insieme al rilievo
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*varia[0], 1); r.color_ramp.elements[1].color = (*varia[1], 1)
        r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        l.new(o, r.inputs['Fac']); l.new(r.outputs['Color'], n['Principled BSDF'].inputs['Base Color'])
    return m
def immagine(m, percorso, uv=None, su='Base Color'):
    n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(percorso, check_existing=True)
    if uv: u = n.new('ShaderNodeUVMap'); u.uv_map = uv; l.new(u.outputs[0], t.inputs[0])
    l.new(t.outputs['Color'], n['Principled BSDF'].inputs[su]); return m

def oggetto(nome, bm, mats, liscio=30):
    me = bpy.data.meshes.new(nome); bm.normal_update(); bm.to_mesh(me); bm.free()
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
    if liscio is not None: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(liscio))
    return o
def contorno(l, h, r, n=8):
    p = []
    for cx, cy, a in ((l/2-r, h/2-r, 0), (-l/2+r, h/2-r, 90), (-l/2+r, -h/2+r, 180), (l/2-r, -h/2+r, 270)):
        for i in range(n+1): t = math.radians(a+90*i/n); p.append((cx+r*math.cos(t), cy+r*math.sin(t)))
    return p
def lastra(nome, l, h, s, r, m, smusso=0., n=8, seg=3, z=0.):
    """Rettangolo con gli angoli tondi e i bordi smussati, appoggiato a z."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in contorno(l, h, r, n)])
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, s))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if smusso:
        b = [x for x in bm.edges if len(x.link_faces) == 2 and abs(x.verts[0].co.z-x.verts[1].co.z) < 1e-7]
        bmesh.ops.bevel(bm, geom=b, offset=smusso, segments=seg, profile=.5, affect='EDGES')
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, z)); return oggetto(nome, bm, m)
def tornio(nome, profilo, m, n=48, asse='Z'):
    """Solido di rotazione da punti (raggio, quota)."""
    bm = bmesh.new(); giri = []
    for r, z in profilo:
        giri.append([bm.verts.new((r*math.cos(2*math.pi*i/n), r*math.sin(2*math.pi*i/n), z)) for i in range(n)] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    for a, b in zip(giri, giri[1:]):
        for i in range(n):
            j = (i+1) % n
            q = [a[i], a[j], b[j], b[i]] if len(a) > 1 and len(b) > 1 else ([a[0], b[j], b[i]] if len(a) == 1 else [a[i], a[j], b[0]])
            bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if asse == 'X': bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi/2, 3, 'Y'))
    return oggetto(nome, bm, m, 40)
def avanti(o):
    """Una superficie aperta non ha un fuori: qui la si gira verso l'alto, dov'è chi guarda."""
    if sum(f.normal.z*f.area for f in o.data.polygons) < 0: o.data.flip_normals()
    return o
def scritta(testo, alta, m, font='archivo.ttf', dove=(0, 0, 0), allinea='CENTER', gira=0.):
    c = bpy.data.curves.new('scritta', 'FONT'); c.body = testo; c.size = alta; c.font = bpy.data.fonts.load(RIS+'/'+font, check_existing=True)
    c.align_x = allinea; c.align_y = 'CENTER'; c.resolution_u = 2; c.fill_mode = 'FRONT'
    o = bpy.data.objects.new('scritta', c); bpy.context.collection.objects.link(o); o.location = dove; o.rotation_euler.z = gira
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(m); r = bpy.data.objects.new('scritta', me); bpy.context.collection.objects.link(r); return r
def unisci(nome, pezzi):
    bpy.ops.object.select_all(action='DESELECT')
    for p in pezzi: p.select_set(True)
    bpy.context.view_layer.objects.active = pezzi[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = nome; o.data.name = nome
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def metti(o, x, y, z=0., gradi=0., scala=1.):
    o.location = (x, y, z); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(gradi)); o.scale = (scala,)*3; return o
def importa(cartella, nome, solo=None):
    prima = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{cartella}/{nome}/{nome}.gltf'); nuovi = [o for o in bpy.data.objects if o not in prima]
    tieni = [o for o in nuovi if o.type == 'MESH' and (solo is None or any(s in o.name for s in solo))]
    for o in tieni: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
    for o in nuovi:
        if o not in tieni: bpy.data.objects.remove(o)
    return tieni

# I colori del marchio (tavola Oceano) sugli oggetti: cambiarli qui e ricuocere. Il feltro sta anche nell'ombreggiatore del piano.
COLORI = dict(muro=hexa('#0f3d6e'), tazza=(.80, .81, .82), taccuino=hexa('#c8412c'), filo=hexa('#1f9bb5'), feltro=(hexa('#1c2836'), hexa('#2c3b4d')))
FELTRO = (.018, .029, .047); LEGNO = (.52, .44, .345)  # i toni medi, per la cottura della luce
def schiarisci(da, a):
    """Il rovere diventa frassino chiaro: resta la venatura, cambia il tono."""
    import numpy as np; from PIL import Image
    x = (np.asarray(Image.open(da).convert('RGB'))/255.)**2.2; l = x @ np.array([.3, .55, .15]); l = (l/l.mean())**.62; l /= l.mean()
    y = np.array(LEGNO)*l[..., None]*(1+(1-l[..., None])*np.array([-.06, 0, .10])); Image.fromarray((np.clip(y, 0, 1)**(1/2.2)*255+.5).astype('u1')).save(a, quality=95)

# Oggetti ---------------------------------------------------------------------------------------------------------------
def portatile():
    allu = rilievo(mat('allu', (.56, .57, .58), .34, 1.), 3000, .03); nero = mat('tasti', (.012, .012, .014), .55); vetro = mat('vetro', (.004, .004, .005), .06); bianco = mat('sigle', (.55, .55, .55), .6)
    pozzo = mat('pozzo', (.02, .02, .022), .7); tocco = rilievo(mat('tocco', (.60, .61, .62), .36, 1.), 3000, .03)
    L, P = .304, .212
    base = lastra('b', L, P, .0112, .011, allu, .0012, 10); pezzi = [base]
    pezzi.append(lastra('w', .268, .098, .0002, .003, pozzo, z=.0112)); pezzi[-1].location.y = .040
    for l, h, z, m in ((.1190, .0750, .0112, pozzo), (.1180, .0740, .01135, tocco)): pezzi.append(lastra('t', l, h, .0002, .004, m, z=z)); pezzi[-1].location.y = -.058
    file = [['esc']+['']*12+[''], list('\\1234567890\'ì')+['⌫'], ['⇥']+list('QWERTYUIOPè+'), ['⇪']+list('ASDFGHJKLòàù')+['↵'], ['⇧']+list('ZXCVBNM,.-')+['⇧'], ['fn', '⌃', '⌥', '⌘', ' ', '⌘', '⌥', '◂', '▾', '▸']]
    y = .040+.049-.0095
    for r, riga in enumerate(file):
        pesi = [1.]*len(riga); h = .0148
        if r == 0: h = .0085; y += .0028
        if r in (1, 2): pesi[-1] = 1.55 if r == 1 else 1.; pesi[0] = 1.5 if r == 2 else 1.
        if r == 3: pesi[0] = 1.7; pesi[-1] = 1.3
        if r == 4: pesi[0] = 2.1; pesi[-1] = 2.2
        if r == 5: pesi[4] = 5.2; pesi[3] = pesi[5] = 1.25
        u = (.262-.003*(len(riga)-1))/sum(pesi); x = -.131
        for t, p in zip(riga, pesi):
            w = u*p; k = lastra('k', w, h, .0011, .0018, nero, .0003, 3, 1, z=.0114); k.location.x = x+w/2; k.location.y = y; pezzi.append(k)
            if len(t) == 1 and t.isalnum(): pezzi.append(scritta(t, .0052, bianco, dove=(x+w/2, y, .01255)))
            x += w+.003
        y -= (h/2+.003+.0148/2) if r else (.0085/2+.003+.0148/2)
    base = unisci('portatile', pezzi)
    # Lo schermo sta in piedi sulla cerniera (origine), con il vetro verso chi guarda. A rotazione x = +90 gradi è chiuso.
    lid = lastra('l', L, P, .0045, .011, allu, .0010, 10); fr = lastra('f', L-.0035, P-.0035, .0002, .0095, vetro, z=.0045)
    for o in (lid, fr): o.location.y = P/2
    lid = unisci('portatile_schermo', [lid, fr]); lid.data.transform(Matrix.Rotation(math.pi/2, 4, 'X'))
    return base, lid
def telefono():
    nero = mat('tel_vetro', (.004, .004, .006), .05); bordo = mat('tel_bordo', (.10, .11, .12), .3, 1.)
    c = lastra('c', .0715, .1495, .0079, .0115, bordo, .0016, 12, 4); v = lastra('v', .0688, .1468, .0003, .0102, nero, z=.0078, n=12)
    fc = tornio('fc', [(0, 0), (.0019, 0)], mat('lente', (.01, .012, .03), .03)); fc.location = (0, .0665, .00815)
    return unisci('telefono', [c, v, fc])
def quaderno():
    pelle = rilievo(mat('copertina', COLORI['taccuino'], .5), 900, .35, .0002, dettaglio=8); carta = mat('pagine', (.80, .81, .82), .9); el = mat('elastico', (.03, .012, .01), .7)
    L, H, S = .142, .210, .015
    rilievo(carta, 1, .5, .0002, 'ShaderNodeTexWave', stira=(0, 0, 3500))
    sotto = lastra('q', L, H, .0022, .006, pelle, .0006); dorso = lastra('d', .004, H, S, .0015, pelle, .0008); dorso.location.x = -L/2+.002
    blocco = lastra('p', L-.006, H-.007, S-.0044, .005, carta, .0002, z=.0022); blocco.location.x = .001
    c = unisci('quaderno', [sotto, dorso, blocco])
    cop = lastra('quaderno_copertina', L, H, .0022, .006, pelle, .0006, z=0); e = lastra('e', .006, H+.0012, .0009, .0004, el, .0002, 2, z=.0021); e.location.x = L/2-.016
    cop = unisci('quaderno_copertina', [cop, e]); cop.data.transform(Matrix.Translation((L/2, 0, 0)))  # origine sul dorso
    return c, cop, (L, H, S)
def mazzo(dorso):
    bianco = rilievo(mat('taglio', (.78, .77, .74), .8), 1, .9, .0004, 'ShaderNodeTexWave', stira=(0, 0, 5200)); retro = mat('dorso', rug=.32)
    immagine(retro, dorso, 'UVMap')
    m = lastra('m', .0630, .0879, .0125, .0034, bianco, .0001, 6, 1); bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, .01256)) for x, y in contorno(.0630, .0879, .0034, 6)])
    uv = bm.loops.layers.uv.new('UVMap')
    for l in f.loops: l[uv].uv = (l.vert.co.x/.063+.5, l.vert.co.y/.0879+.5)
    t = oggetto('t', bm, retro); return unisci('mazzo', [m, t])
def bacchetta(nome):
    legno = rilievo(mat('hickory', (.62, .40, .20), .42), 60, .12, .0002, stira=(.35, 6, 6), varia=(hexa('#d9ab72'), hexa('#c08d54')))
    p = [(0, 0), (.0042, .0004), (.0066, .0028), (.0072, .008), (.0072, .29)]
    p += [(.0072-(.0072-.0034)*t**1.25, .29+.092*t) for t in (.15, .3, .45, .6, .75, .9, 1)]
    p += [(.0033, .3835), (.0041, .3855), (.0050, .390), (.0052, .3945), (.0045, .400), (.0028, .4035), (0, .4046)]
    o = tornio(nome, p, legno, 24, 'X'); return o
def pad():
    nero = mat('pad_base', (.02, .02, .022), .6); gomma = rilievo(mat('pad_gomma', hexa('#5b6670'), .82), 1400, .25, .0002); filo = mat('pad_filo', COLORI['filo'], .5)
    b = tornio('b', [(0, 0), (.098, 0), (.102, .003), (.102, .012), (.099, .015), (0, .015)], nero, 72); g = tornio('g', [(0, .021), (.080, .021), (.0835, .0195), (.0845, .015)][::-1], gomma, 72); f = tornio('f', [(.0855, .0151), (.0875, .0154), (.0895, .0151)], filo, 72)
    return unisci('pad', [b, g, f])
def tazza():
    cer = mat('ceramica', COLORI['tazza'], .16); cer.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5; dentro = mat('smalto', (.80, .79, .76), .2); caffe = mat('caffe', (.018, .007, .003), .04)
    e = tornio('e', [(0, .0), (.030, .0), (.033, .002), (.0385, .010), (.0405, .030), (.0405, .088), (.0398, .0905)], cer, 56); i = tornio('i', [(.0398, .0905), (.0378, .0900), (.0368, .086), (.0366, .03), (.032, .008), (0, .006)], dentro, 56); c = tornio('c', [(0, .0745), (.03675, .0745)], caffe, 56)
    bm = bmesh.new(); n, k = 20, 12; giri = []
    for a in range(n+1):
        t = -math.pi*.52+math.pi*1.04*a/n; cx, cz = .0385+.0265*math.cos(t), .046+.0275*math.sin(t); d = Vector((math.cos(t), 0, math.sin(t)))
        giri.append([bm.verts.new(Vector((cx, 0, cz))+d*(.0042*math.cos(q))+Vector((0, .0062*math.sin(q), 0))) for q in [2*math.pi*j/k for j in range(k)]])
    for a, b in zip(giri, giri[1:]):
        for j in range(k): bm.faces.new((a[j], a[(j+1) % k], b[(j+1) % k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return unisci('tazza', [e, i, c, oggetto('h', bm, cer)])
def moneta(nome, tipo, r):
    oro, arg, rame = mat('oro', (.78, .56, .24), .3, 1.), mat('argento', (.62, .61, .58), .28, 1.), mat('rame', (.62, .30, .17), .34, 1.)
    est, cen, s = {'2': (arg, oro, '2'), '1': (oro, arg, '1'), '50': (oro, oro, '50'), '5': (rame, rame, '5')}[tipo]; h = .0022
    c = tornio('c', [(0, 0), (r-.0004, 0), (r, .0004), (r, h-.0004), (r-.0004, h), (r-.0014, h), (r-.0017, h-.00035), (r*.7, h-.00035)], est, 48); d = tornio('d', [(0, h-.0003), (r*.7, h-.0003)], cen, 48)
    return unisci(nome, [c, d, scritta(s, r*1.05, cen if tipo in '12' else est, 'archivo-nero.ttf', (0, 0, h-.00012))])
def dado(nome):
    b = mat('dado', hexa('#eef1f4'), .25); p = mat('punti', (.02, .02, .025), .5); l = .0155; o = lastra('d', l, l, l, .0022, b, .0021, 5, 3, z=-l/2); pezzi = [o]
    facce = {1: Matrix(), 6: Matrix.Rotation(math.pi, 4, 'X'), 2: Matrix.Rotation(math.pi/2, 4, 'X'), 5: Matrix.Rotation(-math.pi/2, 4, 'X'), 3: Matrix.Rotation(math.pi/2, 4, 'Y'), 4: Matrix.Rotation(-math.pi/2, 4, 'Y')}
    a = .0042; dis = {1: [(0, 0)], 2: [(-a, a), (a, -a)], 3: [(-a, a), (0, 0), (a, -a)], 4: [(-a, a), (a, a), (-a, -a), (a, -a)], 5: [(-a, a), (a, a), (0, 0), (-a, -a), (a, -a)], 6: [(-a, a), (-a, 0), (-a, -a), (a, a), (a, 0), (a, -a)]}
    for n, M in facce.items():
        for x, y in dis[n]: q = avanti(tornio('q', [(0, 0), (.00135, 0)], p, 14)); q.data.transform(M @ Matrix.Translation((x, y, l/2+.00006))); pezzi.append(q)
    return unisci(nome, pezzi)

def buca(o, dove, r, fondo, alto=.05):
    """Fori tondi lungo z, dalla quota `fondo` in su."""
    for x, y in dove:
        c = tornio('foro', [(0, fondo), (r, fondo), (r, fondo+alto), (0, fondo+alto)], o.data.materials[0], 72); c.location = (x, y, 0)
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
    o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(30)); return o
def cassa():
    """Una cassa sola con due altoparlanti. I coni sono un pezzo a parte: la pagina li fa muovere. La faccia guarda chi sta seduto."""
    bianco = mat('cassa_bianco', (.78, .79, .80), .38); nero = rilievo(mat('cassa_faccia', (.020, .023, .028), .62), 2600, .12, .0002); gomma = mat('cassa_gomma', (.012, .012, .014), .42); cono = rilievo(mat('cassa_cono', (.055, .060, .068), .5), 1800, .2, .0002); allu = mat('cassa_allu', (.60, .61, .62), .3, 1.); punta = mat('cassa_punta', (.030, .033, .038), .30)
    L, H, P, X, R = .350, .152, .150, .0955, .0560
    corpo = buca(lastra('c', L, H, P, H/2-.0005, bianco, .006, 24, 5), ((-X, 0), (X, 0)), R+.004, P-.03); faccia = buca(lastra('f', L-.017, H-.017, .0016, (H-.017)/2-.0005, nero, .0005, 24, 2, z=P-.0002), ((-X, 0), (X, 0)), R, P-.02)
    pezzi, coni = [corpo, faccia], []
    for x in (-X, X):
        a = tornio('a', [(R+.0004, P-.03), (R+.0004, P+.0012), (R-.0008, P+.0024), (R-.0026, P+.0018), (R-.0030, P-.002)], allu, 72); a.location.x = x; pezzi.append(a)
        g = tornio('g', [(R-.0028, P-.0020)]+[(R-.0070+.0042*math.cos(t), P-.0020+.0046*math.sin(t)) for t in [math.pi*i/8 for i in range(1, 8)]]+[(R-.0112, P-.0020)], gomma, 64)
        c = tornio('c', [(R-.0112, P-.0020), (.030, P-.0095), (.0165, P-.0165)], cono, 64); d = tornio('d', [(.0165, P-.0165)]+[(.0165*math.cos(t), P-.0165+.0085*math.sin(t)) for t in [math.pi/2*i/7 for i in range(1, 8)]], punta, 48)
        for o in (g, c, d): avanti(o).location.x = x; coni.append(o)
    m = tornio('m', [(0, .008), (.0125, .008), (.0135, .0072), (.0138, 0)], allu, 48); m.rotation_euler.x = -math.pi/2; m.location = (.040, H/2-.0006, P*.5); pezzi.append(m)
    for x in (-.03, -.012): b = tornio('b', [(0, .0012), (.0046, .0012), (.0052, 0)], nero, 32); b.rotation_euler.x = -math.pi/2; b.location = (x, H/2-.0002, P*.5); pezzi.append(b)
    piede = lastra('p', .206, .134, .004, .02, nero, .0008, 8); piede.rotation_euler.x = -math.pi/2; piede.location = (0, -H/2-.003, P*.5); pezzi.append(piede)
    a, b = unisci('cassa', pezzi), unisci('coni', coni)
    for o in (a, b): o.data.transform(Matrix.Rotation(math.pi/2, 4, 'X')); o.data.transform(Matrix.Translation((0, P/2, H/2+.003)))
    return a, b
def lampada():
    """Un globo opalino su uno stelo sottile. Il globo è un pezzo a parte: di sera è lui la luce."""
    v = mat('lampada', COLORI['taccuino'], .36); G, A = .062, .372
    base = tornio('b', [(0, .0105), (.060, .0105), (.0655, .0088), (.0670, .005), (.0670, 0)][::-1], v, 72); base.location.x = .036
    stelo = tornio('s', [(.0042, .008), (.0042, A)], v, 24); coppa = tornio('c', [(0, A-.006), (.0068, A-.006), (.0205, A+.0046), (.0232, A+.0078), (.0236, A+.0094), (.0228, A+.0097), (.0210, A+.0086)], v, 48)
    globo = tornio('globo', [(G*math.sin(t), A+.0045+G-G*math.cos(t)) for t in [math.pi*i/40 for i in range(41)]], mat('globo', (.84, .84, .82), .22), 72)
    return unisci('lampada', [base, stelo, coppa]), globo
CENTRO_GLOBO = .372+.0045+.062
def tavoletta():
    allu = mat('tav_bordo', (.50, .51, .53), .32, 1.); vetro = mat('tav_vetro', (.004, .004, .006), .05); L, H = .2476, .1785
    c = lastra('c', L, H, .0058, .0125, allu, .0013, 12, 4); v = lastra('v', L-.0024, H-.0024, .0003, .0114, vetro, z=.0057, n=12); o = avanti(tornio('o', [(0, 0), (.0014, 0)], mat('tav_lente', (.01, .012, .03), .03), 20)); o.location = (0, H/2-.0046, .00604)
    return unisci('tavoletta', [c, v, o])
def stilo():
    b = mat('stilo', (.80, .80, .81), .34); p = [(0, 0), (.0034, .0002), (.0044, .0014), (.0044, .1480), (.0036, .1545), (.0014, .1642), (.0007, .1658), (0, .1661)]
    return tornio('stilo', p, b, 28, 'X')
def biglietti():
    """Il mazzetto di biglietti da visita e quello in cima, che si alza."""
    carta = mat('biglietto', (.82, .82, .82), .62); taglio = rilievo(mat('biglietti', (.80, .80, .80), .8), 1, .7, .0003, 'ShaderNodeTexWave', stira=(0, 0, 2400)); L, H = .088, .056
    pila = lastra('biglietti', L, H, .0062, .0022, taglio, .0001, 5, 1); uno = lastra('biglietto', L, H, .00055, .0022, carta, .0001, 5, 1); return pila, uno

def smerlo(l, h, passo=.005, fondo=.0011, n=6):
    """Il contorno di un tovagliolo piegato: tre lati smerlati, dritto quello della piega (in basso)."""
    def lato(a, b, fuori):
        d = Vector(b)-Vector(a); k = round(d.length/passo); return [Vector(a)+d*(i/(k*n))+Vector(fuori)*(fondo*abs(math.sin(math.pi*i/n))) for i in range(k*n)]
    x, y = l/2, h/2; return [Vector((-x, -y))]+lato((x, -y), (x, y), (1, 0))+lato((x, y), (-x, y), (0, 1))+lato((-x, y), (-x, -y), (-1, 0))
def tovagliolo():
    """Un tovagliolo di carta piegato in due: la piega sta verso chi guarda, il foglio sopra è un po' sollevato. Il segno a penna lo mette la pagina."""
    L, H = .140, .100; carta = mat('tovagliolo', hexa('#f9b3c6'), .92); n, l = carta.node_tree.nodes, carta.node_tree.links
    # Carta goffrata: fibre fini e una fila di puntini lungo l'orlo
    c = n.new('ShaderNodeTexCoord'); f = n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 900; f.inputs['Detail'].default_value = 6; l.new(c.outputs['Object'], f.inputs['Vector'])
    v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 420; v.inputs['Randomness'].default_value = 0; l.new(c.outputs['Object'], v.inputs['Vector'])
    m = n.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = .55; l.new(v.outputs['Distance'], m.inputs[0]); l.new(f.outputs[0], m.inputs[2])
    b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .0004; l.new(m.outputs[0], b.inputs['Height']); l.new(b.outputs[0], n['Principled BSDF'].inputs['Normal'])
    pezzi = []
    for z, s, alza in ((0, .0008, 0), (.0008, .0006, .35), (.0019, .0008, 1.5)):
        bm = bmesh.new(); g = bm.faces.new([bm.verts.new((*p, 0)) for p in smerlo(L, H)]); e = bmesh.ops.extrude_face_region(bm, geom=[g]); bmesh.ops.translate(bm, verts=[q for q in e['geom'] if isinstance(q, bmesh.types.BMVert)], vec=(0, 0, s)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = oggetto('t', bm, carta); o.data.transform(Matrix.Translation((0, -H/2, z)) @ Matrix.Rotation(math.radians(alza), 4, 'X') @ Matrix.Translation((0, H/2, 0))); pezzi.append(o)
    bm = bmesh.new(); r = .00135; giri = [[bm.verts.new((x, -H/2-r*math.sin(t), r-r*math.cos(t))) for t in [math.pi*i/8 for i in range(9)]] for x in (-L/2+.0004, L/2-.0004)]
    for i in range(8): bm.faces.new((giri[0][i], giri[1][i], giri[1][i+1], giri[0][i+1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); pezzi.append(oggetto('piega', bm, carta)); q = pezzi[-1].data
    if sum(f.normal.y for f in q.polygons) > 0: q.flip_normals()
    return unisci('tovagliolo', pezzi)
def penna():
    """La penna che ha fatto il segno sul tovagliolo."""
    blu = mat('penna', hexa('#22389f'), .3); allu = mat('penna_allu', (.60, .61, .62), .28, 1.); R = .0047
    corpo = tornio('p', [(.0032, .0135), (.0043, .0150), (R, .0230), (R, .1290), (.0044, .1310), (0, .1310)], blu, 32, 'X'); punta = tornio('q', [(0, 0), (.0005, .0002), (.0009, .0032), (.0030, .0125), (.0033, .0136)], allu, 28, 'X'); anello = tornio('a', [(R, .0855), (R+.00025, .0857), (R+.00025, .0880), (R, .0882)], allu, 32, 'X'); tasto = tornio('t', [(.0024, .1308), (.0024, .1385), (.0019, .1395), (0, .1395)], allu, 20, 'X')
    clip = lastra('c', .036, .0030, .0007, .0014, allu, .0002, 5); clip.location = (.110, 0, R+.0011); perno = lastra('k', .0040, .0030, .0014, .0006, allu, 0, 3); perno.location = (.1255, 0, R-.0002)
    return unisci('penna', [corpo, punta, anello, tasto, clip, perno])
def insegna(segno, spesso=4.2, smusso=.55):
    """Il logo in rilievo: tre strati e il nome, nelle unità del disegno, con l'origine al centro del segno e la faccia verso chi guarda."""
    import re
    m = mat('insegna', (.8, .8, .8), .5); fatti = {}
    for k, d in (('segno_dietro', segno['dietro']['d']), ('segno_centro', segno['centro']['d']), ('segno_davanti', segno['davanti']['d']), ('segno_nome', segno['nome'])):
        c = bpy.data.curves.new(k, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = spesso/2-smusso; c.bevel_depth = smusso; c.bevel_resolution = 1; c.offset = -smusso
        for sub in re.findall(r'M([^Z]*)Z', d):
            p = [tuple(map(float, q.split())) for q in sub.split('L')]; sp = c.splines.new('POLY'); sp.points.add(len(p)-1); sp.use_cyclic_u = True
            for a, (x, y) in zip(sp.points, p): a.co = (x-120, 130-y, 0, 1)
        o = bpy.data.objects.new(k, c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        me.transform(Matrix.Translation((0, 0, spesso/2))); me.transform(Matrix.Rotation(math.pi/2, 4, 'X'))
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .9], context='FACES'); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bm.to_mesh(me); bm.free()  # il retro sta contro il muro
        me.materials.clear(); me.materials.append(m); o = bpy.data.objects.new(k, me); bpy.context.collection.objects.link(o); fatti[k] = o
    return fatti
