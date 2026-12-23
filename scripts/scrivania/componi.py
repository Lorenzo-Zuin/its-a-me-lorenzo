"""Quarta fase: dalle cotture alle immagini della pagina. uso: componi.py <cartella> [giorno] [sera]"""
import bpy, sys, os, math; import numpy as np; from PIL import Image
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI); import resa; from resa import *; from mod import LEGNO, schiarisci; DEST = sys.argv[1]; ORE = sys.argv[2:] or ['giorno', 'sera']; os.makedirs(DEST, exist_ok=True)
MASSIMA = 5.; ALBEDO = {'piano': LEGNO, 'tappeto': (.037, .0475, .063), 'muro': (.18, .18, .18)}
# Il tappetino è cotto con il suo riflesso opaco: diviso per questi valori, la sua luce è la stessa del legno accanto.
def salva(a, nome, q, lati=None): resa.salva(a, nome, q, lati, DEST)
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
