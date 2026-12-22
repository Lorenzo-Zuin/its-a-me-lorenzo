/** Curve e filtri del movimento. Ogni valore insegue la sua meta: si può cambiare idea a metà strada senza scatti. */
export const limita = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const tratto = (t: number, a: number, b: number) => limita((t - a) / (b - a));
export const liscia = (t: number) => t * t * (3 - 2 * t);
export const morbida = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const esce = (t: number) => 1 - (1 - t) ** 3;
export const misto = (a: number, b: number, t: number) => a + (b - a) * t;
/** Arriva, supera di poco e si ferma. */
export const rimbalza = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-6.2 * t) * Math.cos(8.4 * t) * (1 - t * t * t));

/** Due filtri smorzati in fila per ogni valore: partenza e arrivo dolci, anche se la meta cambia durante il viaggio. */
export class Inseguitore {
  x: Float64Array; private m: Float64Array; private v: Float64Array; private w: Float64Array;
  constructor(inizio: number[]) { this.x = Float64Array.from(inizio); this.m = Float64Array.from(inizio); this.v = new Float64Array(inizio.length); this.w = new Float64Array(inizio.length); }
  passo(meta: number[], forza: number, dt: number) {
    const e = Math.exp(-forza * dt); let resta = 0;
    for (let i = 0; i < meta.length; i++) {
      const a = this.m[i]! - meta[i]!, p = (this.v[i]! + forza * a) * dt;
      this.m[i] = meta[i]! + (a + p) * e; this.v[i] = (this.v[i]! - forza * p) * e;
      const b = this.x[i]! - this.m[i]!, q = (this.w[i]! + forza * b) * dt;
      this.x[i] = this.m[i]! + (b + q) * e; this.w[i] = (this.w[i]! - forza * q) * e;
      resta = Math.max(resta, Math.abs(meta[i]! - this.x[i]!));
    }
    return resta;
  }
  /** Porta un solo valore in un altro punto, senza cambiargli la velocità. */
  sposta(i: number, x: number) { this.x[i] = this.m[i] = x; }
  /** Gli dà una velocità: al rilascio del dito il movimento continua da dov'era. */
  lancia(i: number, v: number) { this.v[i] = this.w[i] = v; }
  metti(meta: number[]) { this.x.set(meta); this.m.set(meta); this.v.fill(0); this.w.fill(0); }
}
