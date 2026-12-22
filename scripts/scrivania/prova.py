import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *
O = costruisci(); modo = sys.argv[1]; vista = sys.argv[2]; W, H, camp = int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
luce(modo, O); motore(camp, .06); s = bpy.context.scene
V = {'tovagliolo': ((.44, -.36, .36), (.46, .09, .01), 30), 'globo': ((.45, -.5, .55), (.59, .255, .38), 24), 'casa': ((0, -1.36, .92), (0, .06, .10), 36), 'tel': ((0, -1.30, 1.36), (0, .07, .05), 45), 'alto': ((0, -.05, 2.1), (0, 0, 0), 46), 'destra': ((.55, -.75, .5), (.55, 0, .05), 40), 'sinistra': ((-.5, -.8, .5), (-.5, .05, .08), 40), 'centro': ((.05, -.62, .42), (.05, -.02, .04), 44)}
s.camera = camera('c', *V[vista], W, H); s.render.resolution_x, s.render.resolution_y = W, H; s.render.image_settings.file_format = 'PNG'; s.render.filepath = f'{QUI}/out/{modo}-{vista}.png'; bpy.ops.render.render(write_still=True)
