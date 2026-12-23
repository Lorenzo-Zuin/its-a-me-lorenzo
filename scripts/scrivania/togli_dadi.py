"""Toglie dalla luce cotta del piano l'ombra dei due dadi: nella pagina si lanciano, e la loro ombra li segue.
uso: python3 togli_dadi.py ../../public/scrivania. Richiede numpy e Pillow. Lo lancia tutto.sh, una volta sola: le immagini rifatte hanno di nuovo l'ombra.

Dentro un cerchio attorno ai dadi la luce viene ricostruita dal bordo (equazione di Laplace)."""
import sys, numpy as np
from PIL import Image
QUI = sys.argv[1]; X, Z = (-.98, .98), (-.46, .66)  # il piano visto dall'alto, in metri
ZONE = {'giorno': ((-.0325, .306, .046, .036),), 'sera': ((-.044, .316, .055, .0365),)}  # centro x, z e semiassi: l'ombra va a destra di giorno, a sinistra di sera
for ora, zone in ZONE.items():
    f = f'{QUI}/luce-{ora}.webp'; im = np.asarray(Image.open(f).convert('RGB')).astype(np.float64); a, l = im.shape[:2]
    x = X[0] + (np.arange(l)+.5)/l*(X[1]-X[0]); z = Z[0] + (np.arange(a)+.5)/a*(Z[1]-Z[0]); xx, zz = np.meshgrid(x, z)
    dentro = np.zeros((a, l), bool)
    for cx, cz, rx, rz in zone: dentro |= ((xx-cx)/rx)**2 + ((zz-cz)/rz)**2 < 1
    r, c = np.where(dentro); r0, r1, c0, c1 = r.min()-2, r.max()+3, c.min()-2, c.max()+3; p = im[r0:r1, c0:c1].copy(); m = dentro[r0:r1, c0:c1]
    p[m] = p[~m].mean(0)
    for _ in range(6000): p[m] = ((np.roll(p, 1, 0)+np.roll(p, -1, 0)+np.roll(p, 1, 1)+np.roll(p, -1, 1))/4)[m]
    print(ora, 'pixel', int(m.sum()), 'prima', im[dentro].min(0), 'dopo', p[m].min(0).round())
    im[r0:r1, c0:c1] = p; Image.fromarray(im.round().clip(0, 255).astype(np.uint8)).save(f, quality=92, method=6)
