"""Pezzi della scrivania costruiti qui: misure in metri, piano a z = 0, x a destra, y verso il muro."""
import bpy, bmesh, math, json, os
from mathutils import Vector, Matrix
RIS = NOCE = ''  # la cartella delle risorse e la fotografia del noce, impostate da scena.py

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
COLORI = dict(muro=hexa('#0f3d6e'), tazza=(.80, .81, .82), taccuino=hexa('#c8412c'), feltro=(hexa('#1c2836'), hexa('#2c3b4d')))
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
def dipinto(m, percorso, largo, su='Base Color'):
    """Un'immagine stesa in piano su un pezzo, centrata sulla sua origine e larga `largo` metri."""
    n, l = m.node_tree.nodes, m.node_tree.links; c = n.new('ShaderNodeTexCoord'); p = n.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = (1/largo, 1/largo, 0); p.inputs['Location'].default_value = (.5, .5, 0)
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(percorso, check_existing=True); l.new(c.outputs['Object'], p.inputs[0]); l.new(p.outputs[0], t.inputs[0]); l.new(t.outputs[0], n['Principled BSDF'].inputs[su]); return m
def onde(percorso):
    """Il motivo a onde, seigaiha: una tessera che si ripete, blu su bianco."""
    from PIL import Image, ImageDraw
    k = 3; L, H = 512*k, 256*k; im = Image.new('RGB', (L, H), (246, 247, 248)); d = ImageDraw.Draw(im)
    for riga in range(-1, 6):  # dall'alto in basso: ogni fila copre quella dietro
        y = riga*H/2+H/2
        for c in range(-1, 3):
            x = c*L+(L/2 if riga % 2 else 0)
            for r, tinta in ((1, (24, 50, 118)), (.84, (246, 247, 248)), (.68, (24, 50, 118)), (.50, (246, 247, 248)), (.34, (24, 50, 118))): R = r*L/2; d.ellipse((x-R, y-R, x+R, y+R), fill=tinta)
    im.resize((L//k, H//k), Image.LANCZOS).save(percorso)
def carne(percorso):
    """Una fetta di chashu: pancia arrotolata, quindi strati di carne e di grasso a spirale, le fibre lungo la spirale, il bordo laccato e qualche bruciatura."""
    import numpy as np; from PIL import Image, ImageFilter
    N = 1024; g = np.random.default_rng(8); y, x = np.mgrid[0:N, 0:N]/N*2-1
    def rumore(s, t=None): return np.asarray(Image.fromarray((g.random((t or s, s))*255).astype('uint8')).resize((N, N), Image.BICUBIC), float)/255
    liscio = lambda a, b, v: (lambda t: t*t*(3-2*t))(np.clip((v-a)/(b-a), 0, 1))
    xx, yy = x+.10*(rumore(6)-.5)+.04*(rumore(15)-.5), y+.10*(rumore(6)-.5)+.04*(rumore(15)-.5); r, a = np.hypot(xx, yy*1.06), np.arctan2(yy, xx)
    giro = r*2.35-a/(2*np.pi); strato = giro % 1  # un giro di spirale: carne scura, carne chiara, grasso
    spesso = .15+.16*rumore(9)+.05*np.sin(a*3+1); grasso = liscio(1-spesso-.05, 1-spesso+.03, strato)*(1-liscio(.955, 1., strato))*liscio(.10, .22, r)*(1-liscio(.86, .93, r))
    fini = np.maximum(liscio(.62, .72, rumore(26))*liscio(.5, .7, rumore(110))*.55, liscio(.30, .34, strato)*(1-liscio(.35, .40, strato))*liscio(.45, .75, rumore(12))*.7)*(1-grasso)*(1-liscio(.82, .9, r))
    # Le fibre corrono lungo la spirale: rumore allungato in coordinate polari.
    pol = rumore(64, 512); u = ((a/(2*np.pi)+.5)*(N-1)).astype(int), (np.clip(r, 0, 1.2)/1.2*(N-1)).astype(int); fibra = pol[u[1], u[0]]*.65+rumore(170)*.35
    c = np.array([172, 104, 80])*(1-strato[..., None]*.25)+np.array([205, 150, 122])*strato[..., None]*.25; c = c*(.74+.46*fibra[..., None])*(.90+.2*rumore(5)[..., None])
    m = np.clip(grasso+fini, 0, 1)[..., None]; c = c*(1-m)+np.array([240, 216, 184])*(.94+.08*rumore(60)[..., None])*m
    b = liscio(.80, .97, r+.05*(rumore(30)-.5))[..., None]; c = c*(1-b)+np.array([104, 50, 24])*(.75+.5*rumore(40)[..., None])*b
    q = (liscio(.60, .78, rumore(8))*liscio(.42, .66, rumore(48))*liscio(.35, .75, r)*.62)[..., None]; c = c*(1-q)+np.array([70, 34, 18])*q  # le bruciature del cannello
    Image.fromarray(np.clip(c, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1)).save(percorso)
def ramen(cartella):
    """Una ciotola di ramen: porcellana bianca con le onde blu, spaghetti, uovo, chashu, naruto, nori, cipollotto e bacchette. Rende i pezzi per nome."""
    import random; g = random.Random(11); B, O = .0505, {}; onde(cartella+'/onde.png'); carne(cartella+'/carne.png')
    # Ciotola. Le onde girano attorno: la tessera si ripete lungo l'angolo e lungo la quota.
    porc = mat('porcellana', (.90, .91, .92), .16); n, l = porc.node_tree.nodes, porc.node_tree.links; c = n.new('ShaderNodeTexCoord'); q = n.new('ShaderNodeSeparateXYZ'); l.new(c.outputs['Object'], q.inputs[0])
    def conto(op, a, b=None):
        k = n.new('ShaderNodeMath'); k.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): k.inputs[i].default_value = v
            else: l.new(v, k.inputs[i])
        return k.outputs[0]
    ang = conto('MULTIPLY', conto('ARCTAN2', q.outputs[1], q.outputs[0]), 13/(2*math.pi)); quota = conto('DIVIDE', q.outputs[2], .0155); v = n.new('ShaderNodeCombineXYZ'); l.new(ang, v.inputs[0]); l.new(quota, v.inputs[1])
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(cartella+'/onde.png', check_existing=True); l.new(v.outputs[0], t.inputs[0])
    raggio = conto('SQRT', conto('ADD', conto('MULTIPLY', q.outputs[0], q.outputs[0]), conto('MULTIPLY', q.outputs[1], q.outputs[1])))
    fuori = lambda z: .0335+.0465*max(0, (z-.008)/.060)**.60
    # Le onde stanno solo fuori, fra il piede e il filo blu sotto l'orlo.
    fascia = conto('MULTIPLY', conto('GREATER_THAN', q.outputs[2], .0135), conto('LESS_THAN', q.outputs[2], .0555)); filo = conto('MAXIMUM', conto('MULTIPLY', conto('GREATER_THAN', q.outputs[2], .0590), conto('LESS_THAN', q.outputs[2], .0606)), conto('MULTIPLY', conto('GREATER_THAN', q.outputs[2], .0066), conto('LESS_THAN', q.outputs[2], .0080)))
    def misto_(f, a, b):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(f, x.inputs['Factor'])
        for k, w in (('A', a), ('B', b)):
            if isinstance(w, tuple): x.inputs[k].default_value = (*w, 1)
            else: l.new(w, x.inputs[k])
        return x.outputs['Result']
    l.new(misto_(filo, misto_(fascia, (.90, .91, .92), t.outputs[0]), hexa('#1e3a7a')), n['Principled BSDF'].inputs['Base Color'])
    est = [(0, .0030), (.0275, .0030), (.0285, 0), (.0325, 0), (.0335, .0012), (.0335, .0080)]+[(fuori(z), z) for z in [.0095, .0125, .017, .023, .030, .038, .047, .056, .063, .0672]]+[(.0799, .0683), (.0790, .0688), (.0780, .0684)]
    ciotola = tornio('ciotola', est, porc, 96)
    dentro_ = mat('porcellana_dentro', (.90, .91, .92), .16); interno = avanti(tornio('d', [(.0780, .0684), (.0772, .0665), (.0740, .0600), (.0690, .0520), (.0640, .0455)], dentro_, 96)); O['ciotola'] = unisci('ciotola', [ciotola, interno])
    # Brodo: più scuro verso il bordo, con gli occhi di grasso, tondi e di misure diverse
    brodo = mat('brodo', (.30, .125, .030), .07); n2, l2 = brodo.node_tree.nodes, brodo.node_tree.links; c2 = n2.new('ShaderNodeTexCoord')
    def nodo(tipo, *ingressi, **k):
        x = n2.new(tipo)
        for a_, v_ in k.items(): setattr(x, a_, v_)
        for i, v_ in enumerate(ingressi):
            if v_ is None: continue
            if isinstance(v_, (int, float, tuple)): x.inputs[i].default_value = v_
            else: l2.new(v_, x.inputs[i])
        return x
    conta = lambda op, a_, b_=None, **k: nodo('ShaderNodeMath', a_, b_, operation=op, **k).outputs[0]
    def tinge(f, a_, b_):
        x = n2.new('ShaderNodeMix'); x.data_type = 'RGBA'; l2.new(f, x.inputs['Factor'])
        for k, w in (('A', a_), ('B', b_)): (setattr(x.inputs[k], 'default_value', (*w, 1)) if isinstance(w, tuple) else l2.new(w, x.inputs[k]))
        return x.outputs['Result']
    lontano = nodo('ShaderNodeVectorMath', c2.outputs['Object'], operation='LENGTH').outputs['Value']; velo = nodo('ShaderNodeTexNoise', c2.outputs['Object']); velo.inputs['Scale'].default_value = 55; velo.inputs['Detail'].default_value = 5
    bordo = nodo('ShaderNodeMapRange', conta('ADD', lontano, conta('MULTIPLY', velo.outputs[0], .014)), .050, .078).outputs[0]
    colore = tinge(bordo, tinge(velo.outputs[0], (.40, .165, .036), (.30, .108, .022)), (.17, .052, .012)); lucido = None
    for scala, largo in ((62, .40), (150, .36), (330, .30)):
        v3 = nodo('ShaderNodeTexVoronoi', c2.outputs['Object']); v3.inputs['Scale'].default_value = scala; sep = nodo('ShaderNodeSeparateColor', v3.outputs['Color']); raggio_ = conta('MULTIPLY', conta('SUBTRACT', sep.outputs[0], .45), largo*1.6)
        d_ = conta('SUBTRACT', raggio_, v3.outputs['Distance']); dentro_o = nodo('ShaderNodeMapRange', d_, 0, .035).outputs[0]; filo_o = conta('MULTIPLY', nodo('ShaderNodeMapRange', d_, 0, .02).outputs[0], conta('SUBTRACT', 1, nodo('ShaderNodeMapRange', d_, .03, .075).outputs[0]))
        colore = tinge(conta('MULTIPLY', filo_o, .75), tinge(conta('MULTIPLY', dentro_o, .55), colore, (.62, .27, .050)), (.80, .43, .12))
    l2.new(colore, n2['Principled BSDF'].inputs['Base Color'])
    pasta = mat('pasta', (.80, .55, .22), .26, Subsurface_Weight=.15); n3, l3 = pasta.node_tree.nodes, pasta.node_tree.links; c3 = n3.new('ShaderNodeTexCoord'); ns = n3.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 90; l3.new(c3.outputs['Object'], ns.inputs['Vector'])
    ra = n3.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].position = .3; ra.color_ramp.elements[0].color = (.74, .43, .115, 1); ra.color_ramp.elements[1].position = .7; ra.color_ramp.elements[1].color = (.92, .64, .235, 1); l3.new(ns.outputs[0], ra.inputs[0]); l3.new(ra.outputs[0], n3['Principled BSDF'].inputs['Base Color'])
    pezzi = [avanti(tornio('b', [(0, B), (.030, B), (.055, B), (.0681, B)], brodo, 96))]
    def filo_(punti, r, m, lati=6):
        bm = bmesh.new(); giri = []
        for i, p in enumerate(punti):
            d = (punti[min(i+1, len(punti)-1)]-punti[max(i-1, 0)]).normalized(); a = d.cross(Vector((0, 0, 1))).normalized(); b = a.cross(d); giri.append([bm.verts.new(p+(a*math.cos(2*math.pi*k/lati)+b*math.sin(2*math.pi*k/lati))*r) for k in range(lati)])
        # La mappa di un filo è una striscia diritta: nell'immagine non resta spazio perso fra una curva e l'altra (vedi ramen.py).
        striscia = bm.loops.layers.uv.new('filo'); lungo_ = [0]; passo_ = 2*r*math.sin(math.pi/lati)
        for p, q in zip(punti, punti[1:]): lungo_.append(lungo_[-1]+(q-p).length)
        for i, (u, w) in enumerate(zip(giri, giri[1:])):
            for k in range(lati):
                f_ = bm.faces.new([u[k], u[(k+1) % lati], w[(k+1) % lati], w[k]])
                for l_, (a_, b_) in zip(f_.loops, ((i, k), (i, k+1), (i+1, k+1), (i+1, k))): l_[striscia].uv = (lungo_[a_], b_*passo_)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return oggetto('s', bm, m, 180)
    def curva_(p, t):
        """Un punto della linea morbida che passa per tutti i punti `p`."""
        x = min(t*(len(p)-1), len(p)-1.0001); i = int(x); u = x-i; q = [Vector(p[max(0, min(len(p)-1, i+k))]) for k in (-1, 0, 1, 2)]
        return .5*((2*q[1])+(q[2]-q[0])*u+(2*q[0]-5*q[1]+4*q[2]-q[3])*u*u+(3*q[1]-q[0]-3*q[2]+q[3])*u**3)
    def matassa(spina, quanti, largo, su, torce=.7):
        """Fili quasi paralleli lungo una linea: ondeggiano insieme, si torcono, e i capi si tuffano nel brodo."""
        f1, f2, f3 = (g.uniform(0, 6.28) for _ in range(3)); P = 40
        for i in range(quanti):
            v = (i-(quanti-1)/2)/max(1, quanti-1); mio, piano_ = g.uniform(-.0007, .0007), g.uniform(-.0005, .0007); t0, t1 = g.uniform(0, .07), 1-g.uniform(0, .07); fase = g.uniform(-.5, .5); pp = []
            for k in range(P+1):
                t = t0+(t1-t0)*k/P; c = curva_(spina, t); d = (curva_(spina, min(1, t+.01))-curva_(spina, max(0, t-.01))).normalized(); nn = Vector((-d.y, d.x)); gira_ = torce*math.sin(t*5.2+f3)
                l_ = v*largo*(1+.22*math.sin(t*7+f1))*math.cos(gira_)+mio+.0010*math.sin(t*21+f2+fase)+.0006*math.sin(t*37+fase*4); z = B+su+v*largo*.42*math.sin(gira_)+piano_+.0012*math.sin(t*13+f1+v*2.4)+.0007*math.sin(t*29+fase*3); e = max(0, abs(2*(k/P)-1)-.84)/.16
                x, y = c.x+nn.x*l_, c.y+nn.y*l_; z = max(z, B-.0002)*(1-e*e)+(B-.0065)*e*e; q_ = math.hypot(x, y); lim = .0668
                if q_ > lim: x *= lim/q_; y *= lim/q_
                pp.append(Vector((x, y, z)))
            pezzi.append(filo_(pp, .00122, pasta))
    matassa([(-.056, .016), (-.020, .010), (.018, .014), (.054, .006)], 15, .044, .0004, .3)
    matassa([(-.046, .042), (-.018, .050), (.014, .054), (.044, .044)], 9, .018, .0012)
    matassa([(-.064, .010), (-.055, -.018), (-.034, -.040), (-.002, -.050), (.030, -.050)], 17, .024, .0026)
    matassa([(.006, -.058), (.036, -.048), (.056, -.024), (.062, .006), (.052, .032)], 12, .018, .0016)
    matassa([(-.050, -.030), (-.026, -.022), (.004, -.030), (.032, -.030), (.056, -.014)], 13, .022, .0052, .9)
    matassa([(-.030, -.054), (-.018, -.030), (.006, -.016), (.030, -.010)], 7, .012, .0074, 1.1)
    for capi in ([(-.058, -.010), (-.030, -.012), (-.012, -.040), (.014, -.052)], [(-.052, -.034), (-.030, -.036), (-.014, -.024), (.004, -.034)]): matassa(capi, 2, .003, .0082, .4)
    # Semi di sesamo, sul brodo e sugli spaghetti
    sesamo = mat('sesamo', (.80, .62, .36), .5)
    for _ in range(26):
        a, d = g.uniform(0, 6.28), g.uniform(.022, .064); m_ = bmesh.new(); bmesh.ops.create_icosphere(m_, subdivisions=1, radius=.0011); o_ = oggetto('s', m_, sesamo, 180); o_.data.transform(Matrix.Translation((d*math.cos(a), d*math.sin(a), 0)) @ Matrix.Rotation(g.uniform(0, 6.28), 4, 'Z') @ Matrix.Diagonal((1.35, .8, .5, 1))); pezzi.append(o_)
    semi = pezzi[-26:]; bpy.context.view_layer.update(); dg_ = bpy.context.evaluated_depsgraph_get()
    for o_ in semi:  # ognuno si appoggia su ciò che ha sotto
        c = sum((v.co for v in o_.data.vertices), Vector())/len(o_.data.vertices); alto_ = B
        for p_ in pezzi[1:-26]:
            for v in p_.data.vertices:
                if (v.co.x-c.x)**2+(v.co.y-c.y)**2 < 2.6e-6: alto_ = max(alto_, v.co.z)
        o_.data.transform(Matrix.Translation((0, 0, alto_+.0003)))
    O['brodo'] = unisci('brodo', pezzi)
    def posa(nome, o, x, y, z, rx=0., ry=0., rz=0.): o.name = nome; o.location = (x, y, z); o.rotation_euler = [math.radians(k) for k in (rx, ry, rz)]; O[nome] = o
    # Uovo marinato, a metà
    bruno = rilievo(mat('uovo_fuori', (.40, .185, .070), .35), 130, .15, .0003, dettaglio=6, varia=((.30, .125, .042), (.52, .27, .115))); bianco = mat('uovo_bianco', (.86, .80, .68), .30, Subsurface_Weight=.2); tuorlo = mat('uovo_tuorlo', (.86, .28, .018), .10)
    def sfuma(m, centro, stira, passi, mosso=.0):
        """Il colore cambia con la distanza dal centro: `passi` sono coppie (distanza, colore)."""
        n4, l4 = m.node_tree.nodes, m.node_tree.links; c4 = n4.new('ShaderNodeTexCoord'); mp = n4.new('ShaderNodeMapping'); mp.vector_type = 'TEXTURE'; mp.inputs['Location'].default_value = (*centro, 0); mp.inputs['Scale'].default_value = (*stira, 1e3); l4.new(c4.outputs['Object'], mp.inputs[0])
        lu = n4.new('ShaderNodeVectorMath'); lu.operation = 'LENGTH'; l4.new(mp.outputs[0], lu.inputs[0]); nz = n4.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 420; l4.new(c4.outputs['Object'], nz.inputs['Vector']); so = n4.new('ShaderNodeMath'); so.operation = 'MULTIPLY_ADD'; l4.new(nz.outputs[0], so.inputs[0]); so.inputs[1].default_value = mosso; l4.new(lu.outputs['Value'], so.inputs[2])
        rr = n4.new('ShaderNodeValToRGB'); ee = rr.color_ramp.elements
        while len(ee) < len(passi): ee.new(.5)
        for q, (d, col) in zip(ee, passi): q.position = d; q.color = (*col, 1)
        l4.new(so.outputs[0], rr.inputs[0]); l4.new(rr.outputs[0], n4['Principled BSDF'].inputs['Base Color'])
    sfuma(tuorlo, (-.0022, 0), (.0098, .0098), ((0, (.70, .135, .004)), (.50, (.80, .19, .007)), (.80, (.90, .32, .018)), (.97, (.93, .47, .055))), .08)
    sfuma(bianco, (0, 0), (.0225, .0172), ((.0, (.88, .82, .70)), (.80, (.88, .82, .69)), (.93, (.78, .60, .38)), (1., (.52, .27, .11))), .05)
    for i in (0, 1):
        def uovo(u, k=1.): r = 1-.10*math.cos(u); return (.0225*k*math.cos(u), .0172*k*r*math.sin(u))
        bm = bmesh.new(); M, J = 56, 7; giri = [[bm.verts.new((uovo(2*math.pi*a/M, math.cos(math.pi/2*j/J))[0], uovo(2*math.pi*a/M, math.cos(math.pi/2*j/J))[1], -.0145*math.sin(math.pi/2*j/J))) for a in range(M)] for j in range(J)]; fondo = bm.verts.new((0, 0, -.0145))
        for p, w in zip(giri, giri[1:]):
            for a in range(M): bm.faces.new([p[a], p[(a+1) % M], w[(a+1) % M], w[a]])
        for a in range(M): bm.faces.new([giri[-1][a], giri[-1][(a+1) % M], fondo])
        anelli = [[bm.verts.new((*uovo(2*math.pi*a/M, k), z)) for a in range(M)] for k, z in ((.965, .0004), (.60, .0004))]; tondo = [[bm.verts.new((-.0022+r*math.cos(2*math.pi*a/M), r*math.sin(2*math.pi*a/M), z)) for a in range(M)] for r, z in ((.0098, .0004), (.0088, .0012), (.0050, .0017))]; alto = bm.verts.new((-.0022, 0, .0018)); quali = {}
        for indice, (p, w) in enumerate(((giri[0], anelli[0]), (anelli[0], anelli[1]), (anelli[1], tondo[0]), (tondo[0], tondo[1]), (tondo[1], tondo[2]))):
            for a in range(M): f = bm.faces.new([p[a], p[(a+1) % M], w[(a+1) % M], w[a]]); f.material_index = 1 if indice < 3 else 2
        for a in range(M): f = bm.faces.new([tondo[2][a], tondo[2][(a+1) % M], alto]); f.material_index = 2
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = oggetto('uovo', bm, [bruno, bianco, tuorlo], 50); posa(f'uovo_{i+1}', o, *((.0350, .0200, B+.0100, 15, 9, 66), (.0310, -.0125, B+.0136, 17, 3, -12))[i])
    # Chashu
    crosta = mat('chashu_crosta', (.13, .045, .018), .38); fetta = dipinto(mat('chashu', rug=.34), cartella+'/carne.png', .0505)
    for i in (0, 1):
        bm = bmesh.new(); M = 64; R = [.0236*(1+.05*math.sin(a*2+i)+.035*math.sin(a*3+1.3*i)+.012*math.sin(a*7)) for a in [2*math.pi*k/M for k in range(M)]]
        giri = [[bm.verts.new((R[k]*q*math.cos(2*math.pi*k/M), R[k]*q*math.sin(2*math.pi*k/M), z)) for k in range(M)] for q, z in ((.95, 0), (1, .0009), (1.004, .0030), (.985, .0043), (.955, .0048))]
        for p, w in zip(giri, giri[1:]):
            for a in range(M): bm.faces.new([p[a], p[(a+1) % M], w[(a+1) % M], w[a]]).material_index = 0
        bm.faces.new(giri[-1]).material_index = 1; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = oggetto('chashu', bm, [crosta, fetta], 40); posa(f'chashu_{i+1}', o, *((-.0350, .0230, B+.0060, 15, -7, 20), (-.0320, -.0020, B+.0095, 14, -6, 118))[i])
    # Naruto
    pesce, rosa = mat('naruto', (.88, .87, .85), .42, Subsurface_Weight=.2), mat('naruto_rosa', (.80, .12, .20), .45)
    for i in (0, 1):
        bm = bmesh.new(); M = 96; R = [.0136*(1+.045*math.cos(12*2*math.pi*k/M)) for k in range(M)]; giri = [[bm.verts.new((R[k]*q*math.cos(2*math.pi*k/M), R[k]*q*math.sin(2*math.pi*k/M), z)) for k in range(M)] for q, z in ((1, 0), (1, .0032), (.965, .0037))]
        for p, w in zip(giri, giri[1:]):
            for a in range(M): bm.faces.new([p[a], p[(a+1) % M], w[(a+1) % M], w[a]])
        bm.faces.new(giri[-1]); K = 70; lato = []
        for k in range(K+1): u = k/K; a = u*2.35*2*math.pi; r = .0012+.0086*u; h = .00125*min(1, (1-u)*7+.12, u*9+.3); lato.append([bm.verts.new(((r+w)*math.cos(a), (r+w)*math.sin(a), .00378)) for w in (-h, h)])
        for p, w in zip(lato, lato[1:]): f = bm.faces.new([p[0], p[1], w[1], w[0]]); f.material_index = 1; f.normal_update(); f.normal.z < 0 and f.normal_flip()
        o = oggetto('naruto', bm, [pesce, rosa], 40); posa(f'naruto_{i+1}', o, *((.0020, .0290, B+.0085, 26, 0, 30), (.0210, -.0445, B+.0075, 13, 3, 200))[i])
    # Nori: due fogli appoggiati al bordo, dietro
    alga = rilievo(mat('nori', (.010, .020, .013), .38), 900, .5, .0004, dettaglio=6, varia=((.006, .012, .008), (.022, .042, .020)))
    for i in (0, 1):
        bm = bmesh.new(); X, Z = 9, 6; gr = [[[bm.verts.new((-.021+.042*a/X, .0045*((a/X*2-1)**2)+.0025*(b/Z)**2+d, .050*b/Z)) for b in range(Z+1)] for a in range(X+1)] for d in (0, .0005)]
        for d in (0, 1):
            for a in range(X):
                for b in range(Z): f = [gr[d][a][b], gr[d][a+1][b], gr[d][a+1][b+1], gr[d][a][b+1]]; bm.faces.new(f if not d else f[::-1])
        orlo = [(a, 0) for a in range(X)]+[(X, b) for b in range(Z)]+[(a, Z) for a in range(X, 0, -1)]+[(0, b) for b in range(Z, 0, -1)]
        for u, w in zip(orlo, orlo[1:]+orlo[:1]): bm.faces.new([gr[1][u[0]][u[1]], gr[1][w[0]][w[1]], gr[0][w[0]][w[1]], gr[0][u[0]][u[1]]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = oggetto('nori', bm, alga, 40); posa(f'nori_{i+1}', o, *((-.0130, .0455, B-.0060, -17, 0, 13), (.0170, .0480, B-.0060, -20, 0, -9))[i])
    # Cipollotto: anelli sparsi al centro
    verdi = [mat('negi_scuro', (.095, .28, .030), .30), mat('negi_medio', (.22, .44, .075), .30), mat('negi_chiaro', (.56, .70, .30), .32)]; dentro_n = mat('negi_dentro', (.66, .76, .42), .34); pezzi = []
    from mathutils.bvhtree import BVHTree
    sotto = []  # ogni anello si appoggia su ciò che trova: ingredienti, spaghetti, altri anelli
    for o_ in O.values(): m4 = o_.matrix_basis; sotto.append(BVHTree.FromPolygons([m4 @ v.co for v in o_.data.vertices], [tuple(f.vertices) for f in o_.data.polygons]))
    posati = []
    for i in range(46):
        sparso = i >= 38; r, h = g.uniform(.0025, .0041), g.uniform(.0014, .0025); st = r*g.uniform(.70, .80); an = tornio('n', [(st, h*.12), (r*.97, 0), (r, h*.1), (r, h*.9), (r*.97, h), (st, h*.94), (st, h*.12)], [verdi[0], verdi[1], verdi[0], verdi[2]][i % 4], 16); an.data.materials.append(dentro_n)
        for f in an.data.polygons:
            if math.hypot(f.center.x, f.center.y) < r*.93: f.material_index = 1
        if i % 3 == 0: an2 = tornio('n', [(st*.52, h*.2), (st*.80, h*.1), (st*.80, h*.86), (st*.52, h*.80), (st*.52, h*.2)], dentro_n, 12); an = unisci('n', [an, an2])
        a, d = g.uniform(0, 6.28), .0165*math.sqrt(g.random())
        if sparso: a, d = g.uniform(3.4, 6.0), g.uniform(.020, .040)
        x, y = .0010+d*math.cos(a)*1.05, .0045+d*math.sin(a)*.95; colpi = [b_.ray_cast(Vector((x, y, .2)), Vector((0, 0, -1)))[0] for b_ in sotto]; z = max([c.z for c in colpi if c] or [B])+r*.35
        for x_, y_, z_, r_ in posati:
            if math.hypot(x-x_, y-y_) < (r+r_)*.55: z = max(z, z_+r*.55)
        posati.append((x, y, z, r)); an.data.transform(Matrix.Translation((x, y, z-B)) @ Matrix.Rotation(g.uniform(-.8, .8), 4, 'X') @ Matrix.Rotation(g.uniform(-.8, .8), 4, 'Y') @ Matrix.Translation((0, 0, -h/2))); pezzi.append(an)
    posa('negi', unisci('negi', pezzi), 0, 0, B)
    # Bacchette, posate sull'orlo. L'origine è la punta.
    scuro, lacca = mat('hashi', (.060, .020, .012), .26), mat('hashi_lacca', (.62, .075, .040), .30)
    for i in (0, 1):
        a = tornio('h', [(0, 0), (.0012, 0), (.0015, .0006), (.0029, .140)], scuro, 14); b = tornio('h', [(.0029, .140), (.0036, .205), (.0033, .2062), (0, .2062)], lacca, 14); o = unisci('hashi', [a, b]); o.data.transform(Matrix.Rotation(math.pi/2, 4, 'Y')); posa(f'hashi_{i+1}', o, *((.0560, .0900, .0702, 0, .7, -97), (.0660, .0880, .0702, 0, .7, -95.5))[i])
    return O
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
def noce(nome='noce'):
    """Impiallacciatura di noce (Poly Haven, CC0), più scura della fotografia. Sul piano di sopra la venatura corre lungo x."""
    m = mat(nome, rug=.44); n, l = m.node_tree.nodes, m.node_tree.links; c = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.6,)*3
    l.new(c.outputs['Object'], mp.inputs[0]); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(NOCE, check_existing=True); t.projection = 'BOX'; t.projection_blend = .12; l.new(mp.outputs[0], t.inputs[0])
    g = n.new('ShaderNodeGamma'); g.inputs[1].default_value = 1.75; h = n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .82; h.inputs['Value'].default_value = .98
    l.new(t.outputs[0], g.inputs[0]); l.new(g.outputs[0], h.inputs['Color']); l.new(h.outputs[0], n['Principled BSDF'].inputs['Base Color']); return m
def rullante():
    """Un rullante: fusto di noce, cerchi e tiranti cromati, pelle bianca sabbiata con il segno lasciato dalle bacchette."""
    R, H = .112, .088; cromo = mat('cromo', (.66, .67, .69), .17, 1.); legno = noce('noce_fusto'); pelle = mat('pelle', (.80, .80, .78), .75); n, l = pelle.node_tree.nodes, pelle.node_tree.links
    c = n.new('ShaderNodeTexCoord'); d = n.new('ShaderNodeVectorMath'); d.operation = 'MULTIPLY'; d.inputs[1].default_value = (1, 1, 0); l.new(c.outputs['Object'], d.inputs[0]); q = n.new('ShaderNodeVectorMath'); q.operation = 'LENGTH'; l.new(d.outputs[0], q.inputs[0])
    r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs['From Min'].default_value = .010; r.inputs['From Max'].default_value = .062; r.inputs['To Min'].default_value = 1; r.inputs['To Max'].default_value = 0; l.new(q.outputs['Value'], r.inputs[0])
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 420; t.inputs['Detail'].default_value = 5; l.new(c.outputs['Object'], t.inputs['Vector']); k = n.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; l.new(r.outputs[0], k.inputs[0]); l.new(t.outputs[0], k.inputs[1])
    x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs['A'].default_value = (.80, .80, .78, 1); x.inputs['B'].default_value = (.40, .41, .42, 1); l.new(k.outputs[0], x.inputs['Factor']); l.new(x.outputs['Result'], n['Principled BSDF'].inputs['Base Color'])
    b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .25; b.inputs['Distance'].default_value = .0002; l.new(t.outputs[0], b.inputs['Height']); l.new(b.outputs[0], n['Principled BSDF'].inputs['Normal'])
    pezzi = [tornio('f', [(R, .010), (R, H-.010)], legno, 96), tornio('p', [(0, H-.0012), (R-.007, H-.0012), (R-.0015, H-.0020), (R+.0012, H-.0050)], pelle, 96)]
    cerchio = [(R+.0010, H-.0135), (R+.0052, H-.0130), (R+.0058, H-.0112), (R+.0040, H-.0092), (R+.0040, H+.0016), (R+.0054, H+.0028), (R+.0052, H+.0042), (R+.0024, H+.0042), (R+.0012, H+.0024), (R+.0012, H-.0040)]
    pezzi += [tornio('c', cerchio, cromo, 96), tornio('c', [(r, H-z) for r, z in cerchio], cromo, 96)]
    for i in range(8):
        g = math.pi*2*(i+.5)/8; u = []
        blocco = lastra('b', .0120, .0360, .0088, .0028, cromo, .0012, 4, 2); blocco.data.transform(Matrix.Translation((0, 0, .0885/2)) @ Matrix.Rotation(math.pi/2, 4, 'X') @ Matrix.Rotation(math.pi, 4, 'Y')); blocco.data.transform(Matrix.Translation((0, -.0005, 0))); u.append(blocco)
        for su in (1, -1):
            z0 = H/2; asta = tornio('t', [(.0015, .016), (.0015, H/2-.004)], cromo, 12); testa = tornio('t', [(.0031, H/2-.0085), (.0031, H/2-.0070), (.0021, H/2-.0068), (.0021, H/2-.0022), (0, H/2-.0020)], cromo, 12); orecchio = lastra('o', .0125, .0078, .0024, .0022, cromo, .0005, 4, 2, z=H/2-.0125)
            for o in (asta, testa, orecchio): o.data.transform(Matrix.Translation((0, .0072, 0))); u.append(o)
            if su < 0:
                for o in u[-3:]: o.data.transform(Matrix.Rotation(math.pi, 4, 'Y'))
            for o in u[-3:]: o.data.transform(Matrix.Translation((0, 0, z0)))
        for o in u: o.data.transform(Matrix.Rotation(g-math.pi/2, 4, 'Z') @ Matrix.Translation((0, R, 0))); pezzi.append(o)
    return unisci('rullante', pezzi)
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
CORONA = json.loads(open(os.path.dirname(os.path.abspath(__file__))+'/corona.json').read())  # l'icona «crown» di Phosphor (MIT), in poligoni
def moneta(nome, tipo):
    """Tre monete straniere, un terzo più grandi del vero: un cent degli Stati Uniti, cinque yen, una sterlina. I rilievi sono semplificati."""
    r, lati, foro = {'cent': (.0095, 0, 0), 'yen': (.0110, 0, .0025), 'sterlina': (.0117, 12, 0)}[tipo]; h, alto, N = .0018, .00024, 96
    oro, arg, rame = mat('oro', (.80, .58, .24), .3, 1.), mat('argento', (.66, .66, .64), .28, 1.), mat('rame', (.66, .31, .17), .34, 1.); est = {'cent': rame, 'yen': oro, 'sterlina': oro}[tipo]; cen = arg if tipo == 'sterlina' else est
    fondi = {rame: mat('rame_fondo', (.30, .125, .065), .5, 1.), oro: mat('oro_fondo', (.40, .26, .085), .48, 1.), arg: mat('argento_fondo', (.30, .31, .32), .46, 1.)}  # il fondo è brunito: i rilievi si leggono
    def bordo(q, a):  # dodici lati con gli angoli arrotondati
        if not lati: return q
        f = (a+math.pi/lati) % (2*math.pi/lati)-math.pi/lati; return min(q*math.cos(math.pi/lati)/math.cos(f), q*.986)
    def giri(profilo, m):
        bm = bmesh.new(); g = [[bm.verts.new((bordo(q, 2*math.pi*i/N)*math.cos(2*math.pi*i/N), bordo(q, 2*math.pi*i/N)*math.sin(2*math.pi*i/N), z)) for i in range(N)] for q, z in profilo]
        for a, b in zip(g, g[1:]):
            for i in range(N): bm.faces.new([a[i], a[(i+1) % N], b[(i+1) % N], b[i]])
        return bm, g
    def tondo(profilo, m, tappo):
        bm, g = giri(profilo, m)
        if tappo: bm.faces.new(g[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces: f.material_index = int(max(v.co.z for v in f.verts) < h-alto*.5 and f.normal.z > .5)
        return oggetto('c', bm, [m, fondi[m]], 24)
    campo = h-alto; pezzi = []
    if tipo == 'sterlina': pezzi += [tondo([(r-.0004, 0), (r, .0004), (r, h-.0004), (r-.0004, h), (r-.0011, h), (r-.0014, campo), (r*.66, campo)], est, False), tornio('d', [(r*.66, campo), (r*.655, campo-.00006), (0, campo-.00006)], fondi[cen], 64)]
    elif foro: pezzi.append(tondo([(r-.0004, 0), (r, .0004), (r, h-.0004), (r-.0004, h), (r-.0011, h), (r-.0014, campo), (foro+.0009, campo), (foro+.0007, h), (foro+.0002, h), (foro, h-.0002), (foro, .0002), (foro+.0002, 0)], est, False))
    else: pezzi.append(tondo([(r-.0004, 0), (r, .0004), (r, h-.0004), (r-.0004, h), (r-.0010, h), (r-.0013, campo)], est, True))
    def rilievo_(forme, m, k=1., dx=0., dy=0.):
        c = bpy.data.curves.new('r', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'FRONT'; c.extrude = alto*.42; c.bevel_depth = alto*.16; c.bevel_resolution = 0; c.offset = -alto*.16
        for f in forme:
            sp = c.splines.new('POLY'); sp.points.add(len(f)-1); sp.use_cyclic_u = True
            for a, (x, y) in zip(sp.points, f): a.co = (x*k+dx, y*k+dy, 0, 1)
        o = bpy.data.objects.new('r', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        me.transform(Matrix.Translation((0, 0, campo+alto*.45))); me.materials.clear(); me.materials.append(m); o = bpy.data.objects.new('r', me); bpy.context.collection.objects.link(o); pezzi.append(o)
    def riga(x0, y0, x1, y1, w): d = Vector((x1-x0, y1-y0)).normalized(); n = Vector((-d.y, d.x))*w/2; return [(x0+n.x, y0+n.y), (x0-n.x, y0-n.y), (x1-n.x, y1-n.y), (x1+n.x, y1+n.y)]
    def attorno(testo, alta, raggio, centro, m, sotto=False):
        """Un testo lungo il bordo, centrato all'angolo `centro` (gradi, zero a destra)."""
        from PIL import ImageFont
        f = ImageFont.truetype(RIS+'/archivo.ttf', 200); passi = [(f.getlength(c)/200*alta*.72+alta*.10)/raggio for c in testo]; a = math.radians(centro)+(sum(passi)/2)*(-1 if sotto else 1)
        for c, p in zip(testo, passi):
            a += p/2*(1 if sotto else -1)
            if c != ' ':
                k = bpy.data.curves.new('l', 'FONT'); k.body = c; k.size = alta; k.font = bpy.data.fonts.load(RIS+'/archivo-nero.ttf', check_existing=True); k.align_x = 'CENTER'; k.align_y = 'CENTER'; k.resolution_u = 2; k.fill_mode = 'FRONT'; k.extrude = alto*.5; k.offset = alta*.012
                o = bpy.data.objects.new('l', k); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
                me.transform(Matrix.Translation((raggio*math.cos(a), raggio*math.sin(a), campo+alto*.5)) @ Matrix.Rotation(a+(math.pi/2 if sotto else -math.pi/2), 4, 'Z')); me.materials.clear(); me.materials.append(m); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); pezzi.append(o)
            a += p/2*(1 if sotto else -1)
    mm = .001
    if tipo == 'cent':  # il Lincoln Memorial
        R_ = lambda x0, y0, x1, y1: [(x0*mm, y0*mm), (x1*mm, y0*mm), (x1*mm, y1*mm), (x0*mm, y1*mm)]
        rilievo_([R_(-5.4, -2.9, 5.4, -2.35)], est); rilievo_([R_(-5.0, -2.2, 5.0, -1.75)], est); rilievo_([R_(-4.6, 1.15, 4.6, 1.85)], est); rilievo_([R_(-3.5, 2.0, 3.5, 2.9)], est)
        rilievo_([R_(x-.21, -1.6, x+.21, 1.0) for x in [-4.2+i*8.4/9 for i in range(10)]], est)
        attorno('UNITED STATES OF AMERICA', .0017, .0070, 90, est); attorno('ONE CENT', .0021, .0066, 270, est, True)
    elif tipo == 'yen':  # la spiga di riso, la ruota dentata attorno al foro, l'acqua, il valore
        rilievo_([[(q*math.cos(a+e), q*math.sin(a+e)) for q, e in ((.0035, -.11), (.0043, -.09), (.0043, .09), (.0035, .11))] for a in [math.pi*2*i/16 for i in range(16)]], est)
        for i in range(17):
            a = math.radians(176-i*9.0)
            for lato in (-1, 1): q = .0072+lato*.00072; cx, cy, g = q*math.cos(a+lato*.02), q*math.sin(a+lato*.02), a-math.pi/2+lato*.55; rilievo_([[(cx+.00078*math.cos(t)*math.cos(g)-.00036*math.sin(t)*math.sin(g), cy+.00078*math.cos(t)*math.sin(g)+.00036*math.sin(t)*math.cos(g)) for t in [math.pi*2*j/10 for j in range(10)]]], est)
        for i in range(5): y = -.0053-i*.00082; x = math.sqrt(max(0, .0090**2-y*y)); rilievo_([riga(-x, y, x, y, .00026)], est)
        cinque = [(.1, .93, .9, .93), (0, .05, 1, .05), (.46, .93, .30, .05), (.14, .55, .78, .55), (.76, .55, .70, .05)]; en = [(.1, .93, .1, 0), (.1, .93, .9, .93), (.9, .93, .9, 0), (.1, .47, .9, .47), (.5, .93, .5, .47)]
        for tratti, dx in ((cinque, -.0083), (en, .0050)):
            for x0, y0, x1, y1 in tratti: rilievo_([riga(dx+x0*.0034, -.0046+y0*.0034, dx+x1*.0034, -.0046+y1*.0034, .00044)], est)
    else:
        rilievo_(CORONA, cen, .0000285, 0, .0002)
        attorno('ONE POUND', .0024, .0095, 270, est, True); attorno('2016', .0022, .0095, 90, est)
    return unisci(nome, pezzi)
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
def stereo():
    """Uno stereo da scaffale: mobile di noce, frontale nero incassato, due altoparlanti e due manopole. I coni sono un pezzo a parte: la pagina li fa muovere."""
    legno = noce(); nero = rilievo(mat('stereo_frontale', (.022, .022, .024), .6), 2600, .12, .0002); gomma = mat('stereo_gomma', (.012, .012, .013), .45); cono = rilievo(mat('stereo_cono', (.075, .072, .068), .72), 900, .3, .0003, dettaglio=8); punta = mat('stereo_punta', (.030, .029, .028), .42); allu = mat('stereo_allu', (.62, .62, .62), .27, 1.); segni = mat('stereo_segni', (.50, .50, .48), .6)
    L, H, P, X, R = .360, .166, .172, .1090, .0590; F = P-.0050
    def taglia(o, c):
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
    corpo = lastra('c', L, H, P, .0055, legno, .0014, 6, 3); taglia(corpo, lastra('t', L-.021, H-.021, .05, .0030, legno, 0, 4, z=F-.0030)); corpo = buca(corpo, ((-X, 0), (X, 0)), R+.001, P-.036)
    faccia = buca(lastra('f', L-.0212, H-.0212, .0030, .0030, nero, 0, 4, z=F-.0030), ((-X, 0), (X, 0)), R-.0015, P-.03); pezzi, coni = [corpo, faccia], []
    for x in (-X, X):
        a = tornio('a', [(R+.0030, F), (R+.0030, F+.0014), (R+.0022, F+.0022), (R-.0008, F+.0022), (R-.0030, F+.0006), (R-.0034, F-.0030)], gomma, 72); a.location.x = x; pezzi.append(a)
        for i in range(4): g = math.pi/4+i*math.pi/2; v = tornio('v', [(0, F+.0026), (.0011, F+.0026), (.0019, F+.0020)], allu, 12); v.location = (x+(R+.0008)*math.cos(g), (R+.0008)*math.sin(g), .0002); pezzi.append(v)
        g = tornio('g', [(R-.0034, F-.0018)]+[(R-.0082+.0046*math.cos(t), F-.0018+.0044*math.sin(t)) for t in [math.pi*i/8 for i in range(1, 8)]]+[(R-.0128, F-.0018)], gomma, 64)
        c = tornio('c', [(R-.0128, F-.0018), (.038, F-.0070), (.0165, F-.0190)], cono, 64); d = tornio('d', [(.0170, F-.0188)]+[(.0170*math.cos(t), F-.0188+.0095*math.sin(t)) for t in [math.pi/2*i/7 for i in range(1, 8)]], punta, 48)
        for o in (g, c, d): avanti(o).location.x = x; coni.append(o)
    for x, verso in ((-.0195, 40), (.0195, -25)):  # manopole con l'indice, e le tacche attorno
        y = -.0360; m = tornio('m', [(0, F+.0150), (.0098, F+.0150), (.0108, F+.0140), (.0113, F+.0010), (.0113, F)], allu, 48); m.location = (x, y, 0); pezzi.append(m); g = math.radians(90+verso)
        i = lastra('i', .0012, .0070, .0003, .0004, nero, 0, 2, z=F+.0150); i.data.transform(Matrix.Translation((x+.0062*math.cos(g), y+.0062*math.sin(g), 0)) @ Matrix.Rotation(g-math.pi/2, 4, 'Z')); pezzi.append(i)
        for k in range(11): g = math.radians(225-k*27); t = lastra('t', .0007, .0021 if k % 5 else .0030, .0001, .0001, segni, 0, 1, z=F+.0001); t.data.transform(Matrix.Translation((x+.0150*math.cos(g), y+.0150*math.sin(g), 0)) @ Matrix.Rotation(g-math.pi/2, 4, 'Z')); pezzi.append(t)
    for x in (-L/2+.03, L/2-.03):
        for z in (.025, P-.025): p = tornio('p', [(0, -.004), (.0085, -.004), (.0095, -.003), (.0095, 0)], gomma, 24); p.rotation_euler.x = -math.pi/2; p.location = (x, -H/2, z); p.data.transform(Matrix.Rotation(0, 4, 'X')); pezzi.append(p)
    a, b = unisci('stereo', pezzi), unisci('coni', coni)
    for o in (a, b): o.data.transform(Matrix.Rotation(math.pi/2, 4, 'X')); o.data.transform(Matrix.Translation((0, P/2, H/2+.004)))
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
    for z, s, alza in ((0, .0008, 0), (.0008, .0008, 1.1), (.0024, .0008, 3.4)):
        bm = bmesh.new(); g = bm.faces.new([bm.verts.new((*p, 0)) for p in smerlo(L, H)]); e = bmesh.ops.extrude_face_region(bm, geom=[g]); bmesh.ops.translate(bm, verts=[q for q in e['geom'] if isinstance(q, bmesh.types.BMVert)], vec=(0, 0, s)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = oggetto('t', bm, carta); o.data.transform(Matrix.Translation((0, -H/2, z)) @ Matrix.Rotation(math.radians(alza), 4, 'X') @ Matrix.Translation((0, H/2, 0))); pezzi.append(o)
    bm = bmesh.new(); r = .00135; giri = [[bm.verts.new((x, -H/2-r*math.sin(t), r-r*math.cos(t))) for t in [math.pi*i/8 for i in range(9)]] for x in (-L/2+.0004, L/2-.0004)]
    for i in range(8): bm.faces.new((giri[0][i], giri[1][i], giri[1][i+1], giri[0][i+1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); pezzi.append(oggetto('piega', bm, carta)); q = pezzi[-1].data
    if sum(f.normal.y for f in q.polygons) > 0: q.flip_normals()
    return unisci('tovagliolo', pezzi)
def scavalca(o, y0, alto, largo=.022, passi=6):
    """Posa un oggetto sottile a cavallo di un bordo: di qua da y0 (coordinate della scena) sta alto `alto`, di là scende fino al piano."""
    bpy.context.view_layer.update(); M = o.matrix_world.copy(); I = M.inverted(); bm = bmesh.new(); bm.from_mesh(o.data)
    for i in range(passi+1): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=I @ Vector((0, y0+largo*i/passi, 0)), plane_no=(I.to_3x3() @ Vector((0, 1, 0))).normalized(), dist=1e-6)
    s = M.to_scale().z
    for v in bm.verts: t = min(1, max(0, ((M @ v.co).y-y0)/largo)); v.co.z += alto/s*(1-t*t*(3-2*t))
    bm.to_mesh(o.data); bm.free(); return o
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
