/**
 * Dalla formula alla forma: un oggetto morbido è descritto da quanto ogni punto dello spazio dista dalla sua superficie (negativo dentro).
 * Qui una griglia di campioni diventa triangoli: un vertice per ogni cella attraversata dalla superficie, nella media dei punti di passaggio.
 */
import type { Terna } from '@/scrivania/geometria';
import { Forma } from './forme';

export type Distanza = (x: number, y: number, z: number) => number;
export const unione = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Un ellissoide, girato di `giro` radianti nel piano xy. La distanza è approssimata: vicino alla superficie è giusta. */
export const uovo = (c: Terna, r: Terna, giro = 0): Distanza => { const s = Math.sin(giro), k = Math.cos(giro), [ra, rb, rc] = r; return (x, y, z) => { const u = x - c[0], v = y - c[1], w = z - c[2], a = u * k + v * s, b = v * k - u * s, p = Math.hypot(a / ra, b / rb, w / rc), q = Math.hypot(a / (ra * ra), b / (rb * rb), w / (rc * rc)); return q < 1e-6 ? -Math.min(...r) : (p * (p - 1)) / q; }; };

/** `passo`: il lato della cella. `scala`: metri per unità della formula. */
export function scolpisci(f: Distanza, da: Terna, a: Terna, passo: number, tinta: Terna, scala: number, forma = new Forma()): Forma {
  const n = da.map((x, i) => Math.ceil((a[i]! - x) / passo) + 1) as Terna, [nx, ny, nz] = n, v = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), dove = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[dove(i, j, k)] = f(da[0] + i * passo, da[1] + j * passo, da[2] + k * passo);
  const E = passo * 0.4;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let x = 0, y = 0, z = 0, m = 0;
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) {
      if (c & b) continue; const d = c | b, p = v[dove(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!, q = v[dove(i + (d & 1), j + ((d >> 1) & 1), k + (d >> 2))]!;
      if (p < 0 === q < 0) continue; const t = p / (p - q); m++; x += (c & 1) + (b === 1 ? t : 0); y += ((c >> 1) & 1) + (b === 2 ? t : 0); z += (c >> 2) + (b === 4 ? t : 0);
    }
    if (!m) continue; const X = da[0] + (i + x / m) * passo, Y = da[1] + (j + y / m) * passo, Z = da[2] + (k + z / m) * passo;
    const g = [f(X + E, Y, Z) - f(X - E, Y, Z), f(X, Y + E, Z) - f(X, Y - E, Z), f(X, Y, Z + E) - f(X, Y, Z - E)], l = Math.hypot(...g) || 1;
    id[dove(i, j, k)] = forma.punto([X * scala, Y * scala, Z * scala], g.map((w) => w / l), tinta);
  }
  // Un quadrato per ogni lato della griglia che la superficie attraversa: i suoi angoli sono le quattro celle attorno.
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = v[dove(i, j, k)]! < 0;
    for (const [q, A, B, C, D] of [[dove(i + 1, j, k), dove(i, j - 1, k - 1), dove(i, j, k - 1), dove(i, j, k), dove(i, j - 1, k)], [dove(i, j + 1, k), dove(i - 1, j, k - 1), dove(i, j, k - 1), dove(i, j, k), dove(i - 1, j, k)], [dove(i, j, k + 1), dove(i - 1, j - 1, k), dove(i, j - 1, k), dove(i, j, k), dove(i - 1, j, k)]] as const)
      if (p !== v[q]! < 0) forma.i.push(id[A]!, id[B]!, id[C]!, id[A]!, id[C]!, id[D]!);
  }
  return forma;
}
