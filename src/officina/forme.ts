/** Forme semplici costruite nella pagina: ognuna aggiunge vertici, normali e tinte a un unico pezzo. */
import { Geometry, Mesh, Vec3, type Palco } from '@/scrivania/palco';
import { LAMPADINA } from '@/scrivania/palco';
import type { Terna } from '@/scrivania/geometria';
import { lineare } from '@/scrivania/insegna';
import * as luci from './luci';

export class Forma {
  p: number[] = []; n: number[] = []; t: number[] = []; i: number[] = [];
  punto(p: ArrayLike<number>, n: ArrayLike<number>, t: Terna) { this.p.push(p[0]!, p[1]!, p[2]!); this.n.push(n[0]!, n[1]!, n[2]!); this.t.push(...t); return this.p.length / 3 - 1; }
  /** Un profilo (raggio, altezza) girato attorno all'asse verticale. */
  tornio(profilo: [number, number][], tinta: Terna, lati = 32, cx = 0, cz = 0) {
    const da = this.p.length / 3, m = profilo.length;
    profilo.forEach(([r, y], k) => {
      const a = profilo[Math.max(0, k - 1)]!, b = profilo[Math.min(m - 1, k + 1)]!, dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      for (let j = 0; j <= lati; j++) { const w = (j / lati) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); this.punto([cx + c * r, y, cz + s * r], [(c * dy) / l, -dr / l, (s * dy) / l], tinta); }
    });
    for (let k = 1; k < m; k++) for (let j = 1; j <= lati; j++) { const q = da + k * (lati + 1) + j; this.i.push(q, q - 1, q - lati - 2, q, q - lati - 2, q - lati - 1); }
    return this;
  }
  geometria(palco: Palco, altro: Record<string, { size: number; data: Float32Array }> = {}) {
    return new Geometry(palco.gl, { position: { size: 3, data: new Float32Array(this.p) }, normal: { size: 3, data: new Float32Array(this.n) }, tinta: { size: 3, data: new Float32Array(this.t) }, index: { data: new Uint16Array(this.i) }, ...altro });
  }
}
export const tinta = lineare;

/** Un pezzo con la luce calcolata dal vivo. */
export function pezzo(palco: Palco, f: Forma, { lucido = 0.12, punta = 30, su = { value: 0 } } = {}) {
  const m = new Mesh(palco.gl, { geometry: f.geometria(palco), program: palco.programma(luci.forma, { uLampada: { value: LAMPADINA }, uLucido: { value: lucido }, uPunta: { value: punta }, uSu: su }, { vertex: luci.verticeForma }), frustumCulled: false });
  m.setParent(palco.scena); return m;
}
/** Un cubo dagli spigoli tondi: un reticolo per faccia, tirato verso un cubo più piccolo e gonfiato del raggio. */
export function cubo(mezzo: number, raggio: number, n = 8) {
  const f = new Forma(), dentro = mezzo - raggio, assi: [Terna, Terna, Terna][] = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  // I passi si infittiscono vicino agli spigoli, dove la superficie curva.
  const passi = Array.from({ length: n + 1 }, (_, i) => { const x = (i / n) * 2 - 1; return Math.sign(x) * (Math.abs(x) < 0.5 ? Math.abs(x) * 2 * dentro : dentro + (Math.abs(x) - 0.5) * 2 * raggio); });
  for (const [z, x, y] of assi) {
    const da = f.p.length / 3;
    for (const a of passi) for (const b of passi) {
      const q = [0, 1, 2].map((k) => z[k]! * mezzo + x[k]! * a + y[k]! * b), c = q.map((v) => Math.min(dentro, Math.max(-dentro, v))), d = q.map((v, k) => v - c[k]!), l = Math.hypot(...d) || 1, m = d.map((v) => v / l);
      f.punto(c.map((v, k) => v + m[k]! * raggio), m, [1, 1, 1]);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = da + i * (n + 1) + j; f.i.push(q, q + n + 1, q + n + 2, q, q + n + 2, q + 1); }
  }
  return f;
}
/** Una sfera, eventualmente schiacciata. */
export function sfera(f: Forma, c: Terna, r: number, tinta_: Terna, alta = 1, lati = 18) {
  return f.tornio(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.sin(a) * r, c[1] - Math.cos(a) * r * alta] as [number, number]; }), tinta_, lati, c[0], c[2]);
}
export const v3 = (a: ArrayLike<number>) => new Vec3(a[0], a[1], a[2]);
