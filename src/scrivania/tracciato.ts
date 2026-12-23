/**
 * Un disegno fatto di tratti: ogni punto sa quando la penna ci passa, quindi si può rifare davanti a chi guarda.
 * Nell'immagine: blu quanto inchiostro c'è, rosso il momento (per il blu), verde quanto è corallo (per il blu).
 */
export type P = [number, number];
interface Tratto { p: P[]; da: number; a: number; spesso: number; tinta: 0 | 1 }
interface Campo { p: P[]; da: number; a: number; forza: number; tinta: 0 | 1; verso: P }

const FITTO = 5; // unità fra un punto e l'altro

export class Tracciato {
  private tratti: Tratto[] = []; private campi: Campo[] = []; private davanti: P[][] = []; private lungo = 0;
  private tinta: 0 | 1 = 0;
  constructor(readonly l: number, readonly a: number, private spesso = 3.4) {}

  /** Cambia inchiostro o spessore solo per i tratti di `f`. */
  corallo(f: () => void) { this.tinta = 1; f(); this.tinta = 0; return this; }
  fine(f: () => void, spesso = 2.3) { const s = this.spesso; this.spesso = spesso; f(); this.spesso = s; return this; }
  /** Da qui in poi ciò che cade dentro questa forma resta nascosto: si disegna prima quello che sta davanti. */
  copri(p: P[]) { this.davanti.push(p); return this; }
  scopri() { this.davanti = []; return this; }

  /** Una linea morbida che passa per i punti, con un filo di tremolio. */
  linea(punti: P[], trema = 0.5) {
    return this.metti(morbida(punti).map(([x, y], i) => { const s = this.lungo + i * 0.31; return [x + Math.sin(s) * trema, y + Math.sin(s * 0.73 + 2) * trema]; }));
  }
  /** Una spezzata con gli spigoli vivi, in un solo gesto. */
  spezzata(punti: P[], trema = 0.4) {
    const q: P[] = [];
    for (let i = 0; i < punti.length - 1; i++) {
      const a = punti[i]!, b = punti[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / FITTO));
      for (let k = i ? 1 : 0; k <= n; k++) { const s = this.lungo + q.length * 0.31; q.push([a[0] + ((b[0] - a[0]) * k) / n + Math.sin(s) * trema, a[1] + ((b[1] - a[1]) * k) / n + Math.sin(s * 0.73 + 2) * trema]); }
    }
    return this.metti(q);
  }
  /** Ellisse o arco. `da` e `giri` in giri interi. */
  giro(x: number, y: number, rx: number, ry = rx, da = -0.6, giri = 1.02, ruota = 0) { return this.metti(arco(x, y, rx, ry, da, giri, ruota)); }
  scatola(x: number, y: number, l: number, a: number, r = 10, ruota = 0) { return this.metti(riquadro(x, y, l, a, r, ruota)); }

  /** Un velo di colore, steso in un verso mentre si disegnano gli ultimi tratti. */
  campo(p: P[], forza = 0.16, verso: P = [1, 0], durata = 520) { this.campi.push({ p, forza, tinta: this.tinta, verso, da: Math.max(0, this.lungo - durata), a: this.lungo }); return this; }
  /** Righe fitte e parallele dentro una forma. */
  ombreggia(forma: P[], passo = 11, angolo = -0.9) {
    const u: P = [Math.cos(angolo), Math.sin(angolo)], n: P = [-u[1], u[0]], q = forma.map((p) => p[0] * n[0] + p[1] * n[1]), da = Math.min(...q), a = Math.max(...q); let volta = 0;
    for (let k = da + passo * 0.6; k < a; k += passo) {
      const x: number[] = [];
      forma.forEach((p, i) => { const r = forma[(i + 1) % forma.length]!, s = q[i]!, t = q[(i + 1) % forma.length]!; if ((s - k) * (t - k) < 0) { const f = (k - s) / (t - s); x.push((p[0] + (r[0] - p[0]) * f) * u[0] + (p[1] + (r[1] - p[1]) * f) * u[1]); } });
      x.sort((c, d) => c - d);
      for (let i = 0; i + 1 < x.length; i += 2) { const [c, d] = volta++ % 2 ? [x[i + 1]! - 4, x[i]! + 4] : [x[i]! + 4, x[i + 1]! - 4]; if (Math.abs(d - c) > 5) this.spezzata([[c * u[0] + k * n[0], c * u[1] + k * n[1]], [d * u[0] + k * n[0], d * u[1] + k * n[1]]], 0.5); }
    }
    return this;
  }

  /** Aggiunge un tratto: ciò che sta dietro a qualcosa si interrompe. Fra un tratto e l'altro la penna si alza e si sposta. */
  metti(p: P[], salto = 1) {
    let pezzo: P[] = [];
    const chiudi = () => {
      if (pezzo.length > 1) {
        const prima = this.tratti.at(-1)?.p.at(-1), via = prima ? Math.hypot(pezzo[0]![0] - prima[0], pezzo[0]![1] - prima[1]) : 0;
        let l = 0; for (let i = 1; i < pezzo.length; i++) l += Math.hypot(pezzo[i]![0] - pezzo[i - 1]![0], pezzo[i]![1] - pezzo[i - 1]![1]);
        const da = this.lungo + (prima ? 26 * salto + via * 0.45 : 0); this.lungo = da + l + 6;
        this.tratti.push({ p: pezzo, da, a: this.lungo, spesso: this.spesso, tinta: this.tinta });
      }
      pezzo = [];
    };
    for (const q of p) if (this.davanti.some((f) => dentro(q, f))) chiudi(); else pezzo.push(q);
    chiudi(); return this;
  }

  get lunghezza() { return this.lungo; }
  /** Dov'è la punta al momento `k` (0-1), e quanto è alzata dal foglio. */
  punta(k: number): { x: number; y: number; su: number } {
    const t = k * this.lungo; let a = 0, b = this.tratti.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; if (this.tratti[m]!.da <= t) a = m; else b = m - 1; }
    const s = this.tratti[a]!, dopo = this.tratti[a + 1];
    if (t <= s.a || !dopo) { const f = Math.min(1, Math.max(0, (t - s.da) / (s.a - s.da))) * (s.p.length - 1), i = Math.min(s.p.length - 2, Math.floor(f)), u = s.p[i]!, v = s.p[i + 1]!; return { x: u[0] + (v[0] - u[0]) * (f - i), y: u[1] + (v[1] - u[1]) * (f - i), su: 0 }; }
    const u = s.p.at(-1)!, v = dopo.p[0]!, f = (t - s.a) / (dopo.da - s.a), d = Math.hypot(v[0] - u[0], v[1] - u[1]);
    return { x: u[0] + (v[0] - u[0]) * f, y: u[1] + (v[1] - u[1]) * f, su: Math.sin(f * Math.PI) * Math.min(1, 0.2 + d / 160) };
  }

  /** L'immagine intera. `k`: pixel per unità. */
  immagine(k = 1) {
    const c = document.createElement('canvas'); c.width = Math.round(this.l * k); c.height = Math.round(this.a * k);
    const x = c.getContext('2d')!, tot = this.lungo, quando = (t: number) => Math.round((t / tot) * 255);
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.lineCap = x.lineJoin = 'round';
    for (const f of this.campi) {
      const s = f.p.map((p) => p[0] * f.verso[0] + p[1] * f.verso[1]), i = f.p[s.indexOf(Math.min(...s))]!, m = Math.max(...s) - Math.min(...s), v = Math.hypot(...f.verso);
      const g = x.createLinearGradient(i[0], i[1], i[0] + (f.verso[0] / v / v) * m, i[1] + (f.verso[1] / v / v) * m);
      for (const [q, t] of [[0, f.da], [1, f.a]] as const) g.addColorStop(q, `rgb(${quando(t)} ${f.tinta * 255} 255 / ${f.forza})`);
      x.fillStyle = g; x.beginPath(); f.p.forEach((p, j) => (j ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill();
    }
    // Dall'ultimo al primo: dove due tratti si incrociano resta il momento del più vecchio, e la linea non si interrompe.
    for (const t of [...this.tratti].reverse()) {
      x.lineWidth = t.spesso;
      for (let i = t.p.length - 1; i > 0; i -= 2) { const j = Math.max(0, i - 2); x.strokeStyle = `rgb(${quando(t.da + ((t.a - t.da) * i) / t.p.length)} ${t.tinta * 255} 255)`; x.beginPath(); x.moveTo(...t.p[i]!); if (i - 1 > j) x.lineTo(...t.p[i - 1]!); x.lineTo(...t.p[j]!); x.stroke(); }
    }
    return c;
  }
}

// ---- Forme ---------------------------------------------------------------------------------------------------------------------
export const fitti = (p: P[]) => { const q: P[] = [p[0]!]; for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / FITTO)); for (let k = 1; k <= n; k++) q.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return q; };
export const arco = (x: number, y: number, rx: number, ry: number, da: number, giri: number, ruota = 0): P[] => {
  const n = Math.max(8, Math.ceil((Math.abs(giri) * Math.PI * (rx + ry)) / FITTO)), c = Math.cos(ruota), s = Math.sin(ruota);
  return Array.from({ length: n + 1 }, (_, i) => { const t = (da + (i / n) * giri) * Math.PI * 2, a = Math.cos(t) * rx, b = Math.sin(t) * ry; return [x + a * c - b * s, y + a * s + b * c] as P; });
};
/** La curva che passa per i punti. */
export const morbida = (punti: P[]) => {
  const q: P[] = [];
  for (let i = 0; i < punti.length - 1; i++) {
    const a = punti[Math.max(0, i - 1)]!, b = punti[i]!, c = punti[i + 1]!, d = punti[Math.min(punti.length - 1, i + 2)]!;
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / FITTO));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      q.push([f(0), f(1)]);
    }
  }
  return q;
};
export const gira = (p: P[], x: number, y: number, t: number): P[] => p.map(([a, b]) => [x + (a - x) * Math.cos(t) - (b - y) * Math.sin(t), y + (a - x) * Math.sin(t) + (b - y) * Math.cos(t)]);
/** Rettangolo con gli angoli tondi, girato attorno al suo centro. */
export const riquadro = (x: number, y: number, l: number, a: number, r: number, ruota = 0): P[] => {
  const q: P[] = []; for (const [cx, cy, da] of [[x + l - r, y + r, -0.25], [x + l - r, y + a - r, 0], [x + r, y + a - r, 0.25], [x + r, y + r, 0.5]] as const) q.push(...arco(cx, cy, r, r, da, 0.25));
  return gira(fitti([...q, q[0]!]), x + l / 2, y + a / 2, ruota);
};
export const dentro = ([x, y]: P, f: P[]) => { let si = false; for (let i = 0, j = f.length - 1; i < f.length; j = i++) { const [a, b] = f[i]!, [c, d] = f[j]!; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) si = !si; } return si; };
export const sposta = (p: P[], x: number, y: number, k = 1): P[] => p.map(([a, b]) => [x + a * k, y + b * k]);
