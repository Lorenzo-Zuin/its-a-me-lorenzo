"""Seconda fase: cuoce la luce. uso: cuoci.py <giorno|sera> <chiuso|aperto|sollevati|con|senza|muro|mensola|smontata|libera> <lato> <campioni>"""
import sys, os, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
from mensola import MATTONI, FERMI
modo, cosa, lato, camp = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=QUI+'/scena.blend'); O = {o.name: o for o in bpy.data.objects if 'pezzo' in o}
luce(modo, O); motore(camp); s = bpy.context.scene; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; s.render.use_persistent_data = True; s.cycles.sample_clamp_indirect = 4
s.camera = camera('c', (0, -1.36, .92), (0, .06, .10), 36, 1440, 900)
b = s.render.bake; b.use_pass_direct = b.use_pass_indirect = b.use_pass_diffuse = b.use_pass_glossy = b.use_pass_transmission = b.use_pass_emit = b.use_pass_color = True; b.view_from = 'ACTIVE_CAMERA'; b.margin = 0; b.target = 'IMAGE_TEXTURES'
# Le monete sono piccole e piane: metallo troppo lucido significa macchie bianche sotto la lampada.
for m in bpy.data.materials:
    if m.name.split('.')[0] in ('oro', 'argento', 'rame', 'oro_fondo', 'argento_fondo', 'rame_fondo'): q = m.node_tree.nodes['Principled BSDF'].inputs; q['Metallic'].default_value = .55; q['Roughness'].default_value = .55
STACCATI = ['telefono', 'moneta_1', 'moneta_2', 'moneta_3', 'tavoletta', 'bacchetta_1', 'bacchetta_2', 'biglietto', 'tovagliolo', 'penna']+INGREDIENTI
FONDO = ['piano', 'tappeto', 'muro']
def cuoci(gruppi, W, H, file, prima=lambda n: None):
    im = bpy.data.images.new(file, W, H, alpha=True, float_buffer=True); im.generated_color = (0, 0, 0, 0)
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        n = m.node_tree.nodes.get('cottura') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'cottura'; n.image = im; m.node_tree.nodes.active = n
        for x in m.node_tree.nodes: x.select = x == n
    for g, nomi in enumerate(gruppi):
        prima(nomi); bpy.ops.object.select_all(action='DESELECT')
        for k in nomi: O[k].select_set(True); u = O[k].data.uv_layers; u.active = u['atlante']
        bpy.context.view_layer.objects.active = O[nomi[0]]
        bpy.ops.object.bake(type='COMBINED', use_clear=g == 0, margin=0)
    im.filepath_raw = f'{os.environ.get('COTTO', QUI+'/cotto')}/{file}.exr'; im.file_format = 'OPEN_EXR'; im.save(); print(file, W, H, round(time.time()-t0), 's', flush=True)
if cosa in ('chiuso', 'aperto'):
    if cosa == 'aperto': O['quaderno_copertina'].rotation_euler.y = math.radians(-177); bpy.context.view_layer.update(); nomi = ['quaderno', 'quaderno_interno', 'brodo', 'ciotola']
    else: nomi = [k for k in O if k not in FONDO+['quaderno', 'quaderno_interno', 'brodo', 'ciotola']+MATTONI+FERMI]
    if cosa == 'aperto':  # il brodo e la ciotola si cuociono senza ciò che ci sta sopra: quando si solleva non resta un'ombra vuota
        for k in INGREDIENTI: O[k].hide_render = True
    cuoci([nomi], lato, lato, f'{modo}-{cosa}')
elif cosa == 'sollevati':  # ogni ingrediente da solo: la parte che gli altri coprono si vede quando sale
    def solo(k):
        for i in INGREDIENTI+['ciotola', 'brodo']: O[i].hide_render = i != k
    cuoci([[i] for i in INGREDIENTI], lato, lato, f'{modo}-{cosa}', lambda n: solo(n[0]))
elif cosa == 'mensola': cuoci([MATTONI+FERMI], lato, lato, f'{modo}-mensola')
elif cosa == 'smontata':  # ogni mattone da solo, per le facce che gli altri coprono
    def solo(k):
        for i in MATTONI: O[i].hide_render = i != k
    cuoci([[i] for i in MATTONI], lato, lato, f'{modo}-smontata', lambda n: solo(n[0]))
elif cosa == 'libera':  # la mensola senza razzo e torii
    for i in MATTONI: O[i].hide_render = True
    cuoci([FERMI], lato, lato, f'{modo}-libera')
elif cosa in ('con', 'senza'):
    # Colore uniforme: la venatura la rimette la pagina, qui interessa solo la luce che arriva.
    for k, (c, r) in {'piano': (LEGNO, .42), 'tappeto': (FELTRO, .95)}.items(): O[k].data.materials[0] = mat('uniforme_'+k, c, r)
    if cosa == 'senza':
        for k in STACCATI: O[k].hide_render = True
    for k in ('piano', 'tappeto'): cuoci([[k]], lato, round(lato*1.12/1.96), f'{modo}-{cosa}-{k}')
else:
    # Il muro si cuoce grigio: il colore lo mette la pagina.
    bpy.data.materials['muro'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.18, .18, .18, 1)
    cuoci([['muro']], lato, round(lato*2.7/4.4), f'{modo}-muro')
