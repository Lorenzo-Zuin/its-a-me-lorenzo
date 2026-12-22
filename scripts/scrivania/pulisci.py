"""Toglie il rumore: un piano con l'immagine, ripreso di fronte da Cycles con il suo denoiser. uso: pulisci.py <file>..."""
import bpy, sys, os
QUI = os.path.dirname(os.path.abspath(__file__))
for f in sys.argv[1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; im = bpy.data.images.load(f'{os.environ.get('COTTO', QUI+'/cotto')}/{f}.exr'); W, H = im.size
    bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.object; p.scale = (W/H, 1, 1); m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    i = t.nodes.new('ShaderNodeTexImage'); i.image = im; i.interpolation = 'Closest'; e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(i.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0]); p.data.materials.append(m)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(W/H, 1); k = bpy.data.objects.new('c', c); s.collection.objects.link(k); k.location.z = 1; s.camera = k
    s.render.engine = 'CYCLES'; s.cycles.samples = 1; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.denoising_input_passes = 'RGB'; s.cycles.pixel_filter_type = 'BOX'; s.cycles.filter_width = .01; s.render.resolution_x, s.render.resolution_y = W, H
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = f'{os.environ.get('COTTO', QUI+'/cotto')}/{f}-pulito.exr'; bpy.ops.render.render(write_still=True); print('pulito', f, W, H)
