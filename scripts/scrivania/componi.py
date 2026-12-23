"""Quarta fase: dalle cotture alle immagini della pagina. uso: componi.py <cartella> [giorno] [sera]"""
import bpy, sys, os, math; import numpy as np; from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI); from mod import LEGNO, schiarisci; DEST = sys.argv[1]; ORE = sys.argv[2:] or ['giorno', 'sera']; os.makedirs(DEST, exist_ok=True)
ESPOSIZIONE = {'giorno': .12, 'sera': .55}; MASSIMA = 5.; ALBEDO = {'piano': LEGNO, 'tappeto': (.037, .0475, .063), 'muro': (.18, .18, .18)}
# Il tappetino è cotto con il suo riflesso opaco: diviso per questi valori, la sua luce è la stessa del legno accanto.
def leggi(f):
    i = bpy.data.images.load(f'{os.environ.get('COTTO', QUI+'/cotto')}/{f}.exr'); W, H = i.size; a = np.empty(W*H*4, 'f'); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(H, W, 4)  # la prima riga è quella in basso
def curva(a, exp=0.):
    """La stessa resa dei colori di Blender (AgX, contrasto medio alto): da luce lineare a immagine."""
    H, W = a.shape[:2]; i = bpy.data.images.new('x', W, H, float_buffer=True); b = np.ones((H, W, 4), 'f'); b[..., :3] = a[..., :3]; i.pixels.foreach_set(b.ravel())
    s = bpy.context.scene; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = exp; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGB'; s.render.image_settings.color_depth = '16'
    f = f'{os.environ.get('COTTO', QUI+'/cotto')}/_resa.png'; i.save_render(f, scene=s); bpy.data.images.remove(i); s.view_settings.exposure = 0
    import subprocess
    j = bpy.data.images.load(f); j.colorspace_settings.name = 'Non-Color'; c = np.empty(W*H*4, 'f'); j.pixels.foreach_get(c); bpy.data.images.remove(j); os.remove(f); return c.reshape(H, W, 4)[::-1, :, :3]
def scopri(x, s, n):
    """Le parti nere sono quelle coperte da un altro pezzo: lì vale la luce che il pezzo prende da solo."""
    t = np.clip((x.sum(-1)/np.maximum(s.sum(-1), 1e-4)-.09)/.22, 0, 1); return x+(s*.85-x)*((1-t*t*(3-2*t))*n)[..., None]
def riempi(a, m):
    """Le zone vuote prendono il colore più vicino: niente bordi scuri quando l'immagine si rimpicciolisce."""
    if min(a.shape[:2]) <= 2 or m.all(): return a
    H, W = a.shape[0]//2*2, a.shape[1]//2*2; p = (a*m[..., None])[:H, :W].reshape(H//2, 2, W//2, 2, 3).sum((1, 3)); n = m[:H, :W].reshape(H//2, 2, W//2, 2).sum((1, 3)).astype('f')
    g = riempi(p/np.maximum(n, 1)[..., None], n > 0); return np.where(m[..., None], a, np.repeat(np.repeat(g, 2, 0), 2, 1)[:a.shape[0], :a.shape[1]])
def salva(a, nome, q, lati=None):
    im = Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('u1'))
    if lati: im = im.resize(lati, Image.LANCZOS)
    im.save(f'{DEST}/{nome}.webp', quality=q, method=6); print(nome, im.size, os.path.getsize(f'{DEST}/{nome}.webp')//1024, 'KB', flush=True)
rapporti = []
for o in ORE:
    x, m = 0, False
    for k in ('chiuso', 'aperto'): n = leggi(f'{o}-{k}')[..., 3] > .5; x = np.where(n[..., None], leggi(f'{o}-{k}-pulito')[..., :3], x); m = m | n
    n = leggi(f'{o}-sollevati')[..., 3] > .5; x = scopri(x, leggi(f'{o}-sollevati-pulito')[..., :3], n); m = m | n
    x = curva(riempi(x, m), ESPOSIZIONE[o])
    if x.shape[0] >= 4096: salva(x, f'oggetti-{o}-4', 80)
    salva(x, f'oggetti-{o}-2', 84, (2048, 2048))
    y = scopri(leggi(f'{o}-mensola-pulito')[..., :3], leggi(f'{o}-smontata-pulito')[..., :3], leggi(f'{o}-smontata')[..., 3] > .5)
    y = np.maximum(y, leggi(f'{o}-libera-pulito')[..., :3]*(leggi(f'{o}-libera')[..., 3] > .5)[..., None]*.2); y = curva(riempi(y, leggi(f'{o}-mensola')[..., 3] > .5), ESPOSIZIONE[o])
    salva(y, f'mensola-{o}-2', 84); salva(y, f'mensola-{o}-1', 86, (1024, 1024))
    m = leggi(f'{o}-muro-pulito')[::-1, :, :3]/np.array(ALBEDO['muro']); print(o, 'muro, luce', m.min(), np.percentile(m, 50), m.max())
    salva(np.sqrt(np.clip(m*2**ESPOSIZIONE[o]/MASSIMA, 0, 1)), f'muro-{o}', 95)
    L = {}
    for k in ('con', 'senza'):
        p, t, mt = leggi(f'{o}-{k}-piano-pulito')[..., :3]/np.array(ALBEDO['piano']), leggi(f'{o}-{k}-tappeto-pulito')[..., :3]/np.array(ALBEDO['tappeto']), leggi(f'{o}-{k}-tappeto')[..., 3] > .5
        L[k] = np.where(mt[..., None], t, p)[::-1]
    print(o, 'luce massima', L['senza'].max(), np.percentile(L['senza'], 99))
    salva(np.sqrt(np.clip(L['senza']*2**ESPOSIZIONE[o]/MASSIMA, 0, 1)), f'luce-{o}', 88)
    w = np.array([.3, .5, .2]); rapporti.append(np.clip((L['con'] @ w+1e-4)/(L['senza'] @ w+1e-4), 0, 1.25)*.8)
r = rapporti+[rapporti[-1]]*(3-len(rapporti)); salva(np.stack(r[:3], -1), 'ombre', 86)
# La curva come tabella 32x32x32, una striscia di 32 quadrati
n = 32; v = 2.**(np.arange(n)/(n-1)*14-10); t = np.zeros((n, n*n, 3), 'f'); t[..., 0] = np.tile(v, n)[None]; t[..., 1] = v[:, None]; t[..., 2] = np.repeat(v, n)[None]
Image.fromarray((np.clip(curva(t[::-1]), 0, 1)*255+.5).astype('u1')).save(f'{DEST}/curva.png', optimize=True)
schiarisci(f'{QUI}/modelli/oak_veneer_01/textures/oak_veneer_01_diff_4k.jpg', f'{QUI}/out/legno_4k.jpg')
Image.open(f'{QUI}/out/legno_4k.jpg').resize((2048, 2048), Image.LANCZOS).save(f'{DEST}/legno.webp', quality=72, method=6)
print({x: os.path.getsize(f'{DEST}/{x}')//1024 for x in sorted(os.listdir(DEST))})
