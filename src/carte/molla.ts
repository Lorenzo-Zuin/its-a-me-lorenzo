/** Una molla smorzata: posizione, velocità, rigidezza e attrito. Tutto il movimento del sito passa da qui. */
export class Molla {
  v = 0;
  constructor(public x: number, public k: number, public c: number) {}

  passo(meta: number, dt: number) {
    // Passi piccoli e fissi: la molla si comporta allo stesso modo a 60, 90 e 120 Hz.
    const n = Math.max(1, Math.ceil(dt / 0.0042)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (meta - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  }

  metti(x: number) { this.x = x; this.v = 0; }

  ferma(meta: number, quanto: number) { return Math.abs(meta - this.x) < quanto && Math.abs(this.v) < quanto * 8; }
}

export const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const tratto = (t: number, a: number, b: number) => limita((t - a) / (b - a), 0, 1);
