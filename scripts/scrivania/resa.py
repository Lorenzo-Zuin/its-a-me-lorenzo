"""Dalle cotture alle immagini: la resa dei colori e le correzioni comuni a componi.py e ramen.py."""
import bpy, os; import numpy as np; from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__)); ESPOSIZIONE = {'giorno': .12, 'sera': .55}
def leggi(f):
    i = bpy.data.images.load(f'{os.environ.get('COTTO', QUI+'/cotto')}/{f}.exr'); W, H = i.size; a = np.empty(W*H*4, 'f'); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(H, W, 4)  # la prima riga è quella in basso
def curva(a, exp=0.):
    """La stessa resa dei colori di Blender (AgX, contrasto medio alto): da luce lineare a immagine."""
    H, W = a.shape[:2]; i = bpy.data.images.new('x', W, H, float_buffer=True); b = np.ones((H, W, 4), 'f'); b[..., :3] = a[..., :3]; i.pixels.foreach_set(b.ravel())
    s = bpy.context.scene; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = exp; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.render.image_settings.color_depth = '16'
    f = f'{os.environ.get('COTTO', QUI+'/cotto')}/_resa.png'; i.save_render(f, scene=s); bpy.data.images.remove(i); s.view_settings.exposure = 0
    import subprocess
    j = bpy.data.images.load(f); j.colorspace_settings.name = 'Non-Color'; c = np.empty(W*H*4, 'f'); j.pixels.foreach_get(c); bpy.data.images.remove(j); os.remove(f); return c.reshape(H, W, 4)[::-1, :, :3]
def scopri(x, s, n, da=.09, largo=.22):
    """Le parti nere sono quelle coperte da un altro pezzo: lì vale la luce che il pezzo prende da solo."""
    t = np.clip((x.sum(-1)/np.maximum(s.sum(-1), 1e-4)-da)/largo, 0, 1); return x+(s*.85-x)*((1-t*t*(3-2*t))*n)[..., None]
def riempi(a, m):
    """Le zone vuote prendono il colore più vicino: niente bordi scuri quando l'immagine si rimpicciolisce."""
    if min(a.shape[:2]) <= 2 or m.all(): return a
    H, W = a.shape[0]//2*2, a.shape[1]//2*2; p = (a*m[..., None])[:H, :W].reshape(H//2, 2, W//2, 2, 3).sum((1, 3)); n = m[:H, :W].reshape(H//2, 2, W//2, 2).sum((1, 3)).astype('f')
    g = riempi(p/np.maximum(n, 1)[..., None], n > 0); return np.where(m[..., None], a, np.repeat(np.repeat(g, 2, 0), 2, 1)[:a.shape[0], :a.shape[1]])
def salva(a, nome, q, lati=None, dest=None):
    im = Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('u1'))
    if lati: im = im.resize(lati, Image.LANCZOS)
    im.save(f'{dest}/{nome}.webp', quality=q, method=6); print(nome, im.size, os.path.getsize(f'{dest}/{nome}.webp')//1024, 'KB', flush=True)
