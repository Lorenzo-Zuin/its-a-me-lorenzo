/** Le immagini che la pagina disegna da sé: il documento, le pagine del quaderno, le carte, la cartolina, il blocco schermo. */
import segno from '@/marchio/segno.json';
import colori from '@/marchio/colori.json';
type P = [number, number];
const NERO = '600', TESTO = '450';
const tela = (l: number, a: number) => { const c = document.createElement('canvas'); c.width = l; c.height = a; return [c, c.getContext('2d')!] as const; };

export const caratteri = () => Promise.all([document.fonts.load(`${NERO} 80px Outfit`), document.fonts.load(`${TESTO} 40px Outfit`)]);

/** Il percorso della penna: tratti di punti, ognuno con il suo momento fra 0 e 1. */
export class Tracciato {
  private tratti: { p: P[]; da: number; a: number }[] = [];
  private lungo = 0;
  constructor(public l: number, public a: number, private spessore: number) {}

  /** Una linea che passa per i punti, con il tremolio della mano. */
  linea(punti: P[], trema = 1) {
    const q: P[] = [];
    for (let i = 0; i < punti.length - 1; i++) {
      const a = punti[Math.max(0, i - 1)]!, b = punti[i]!, c = punti[i + 1]!, d = punti[Math.min(punti.length - 1, i + 2)]!;
      const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
        const s = this.lungo + q.length * 0.31;
        q.push([f(0) + Math.sin(s) * trema, f(1) + Math.sin(s * 0.73 + 2) * trema]);
      }
    }
    return this.metti(q);
  }
  /** Un segmento dritto, senza curva agli estremi. */
  retta(a: P, b: P, trema = 0.7) { return this.linea([a, b], trema); }
  giro(x: number, y: number, rx: number, ry: number, da = -0.6, giri = 1.05, ruota = 0) {
    const p: P[] = [];
    for (let i = 0; i <= 26; i++) { const t = (da + (i / 26) * giri) * Math.PI * 2, a = Math.cos(t) * rx * (1 + i * 0.0012), b = Math.sin(t) * ry * (1 + i * 0.0016); p.push([x + a * Math.cos(ruota) - b * Math.sin(ruota), y + a * Math.sin(ruota) + b * Math.cos(ruota)]); }
    return this.linea(p, 0.6);
  }
  private metti(p: P[]) {
    let l = 0;
    for (let i = 1; i < p.length; i++) l += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
    this.lungo += 46; // la penna si stacca dal foglio e va al tratto dopo
    this.tratti.push({ p, da: this.lungo, a: (this.lungo += l + 12) });
    return this;
  }
  get fine() { return this.lungo; }
  /** Il momento in cui finisce il tratto i, fra 0 e 1. */
  quando(i: number) { return this.tratti[i]!.a / this.lungo; }

  disegna(c: CanvasRenderingContext2D) {
    c.lineCap = c.lineJoin = 'round'; c.lineWidth = this.spessore;
    for (const t of this.tratti) for (let i = 1; i < t.p.length; i++) {
      const k = (t.da + ((t.a - t.da) * i) / t.p.length) / this.lungo;
      c.strokeStyle = `rgb(${Math.round(k * 255)} 0 255)`;
      c.beginPath(); c.moveTo(...t.p[i - 1]!); c.lineTo(...t.p[i]!); c.stroke();
    }
  }
  /** Dove sta la punta al momento t: x e y da 0 a 1 sul foglio, e quanto è alzata. */
  punta(t: number): [number, number, number] {
    const s = t * this.lungo; let prima: P = this.tratti[0]!.p[0]!;
    for (const q of this.tratti) {
      if (s < q.da) { const f = 1 - (q.da - s) / 46, e = f * f * (3 - 2 * f), d = q.p[0]!; return [(prima[0] + (d[0] - prima[0]) * e) / this.l, (prima[1] + (d[1] - prima[1]) * e) / this.a, Math.sin(Math.max(0, Math.min(1, f)) * Math.PI)]; }
      if (s <= q.a) { const i = Math.min(q.p.length - 1, Math.floor(((s - q.da) / (q.a - q.da)) * q.p.length)); return [q.p[i]![0] / this.l, q.p[i]![1] / this.a, 0]; }
      prima = q.p.at(-1)!;
    }
    return [prima[0] / this.l, prima[1] / this.a, 0];
  }
}

/** Compone testo stampato (verde) e tratti della penna (rosso e blu) nella stessa immagine. */
function componi(l: number, a: number, stampa: (c: CanvasRenderingContext2D) => void, penna: Tracciato) {
  const [c, x] = tela(l, a), [i, y] = tela(l, a);
  x.fillStyle = '#000'; x.fillRect(0, 0, l, a); x.fillStyle = x.strokeStyle = '#0f0'; stampa(x);
  penna.disegna(y); x.globalCompositeOperation = 'lighter'; x.drawImage(i, 0, 0);
  return c;
}

/** Il logo a tre strati, con il centro in x e y. `k`: pixel per unità del disegno. */
export function marchio(c: CanvasRenderingContext2D, x: number, y: number, k: number, tinte: { dietro: string; centro: string; davanti: string }) {
  for (const [n, g] of [['dietro', -4], ['centro', 4], ['davanti', 0]] as const) { c.save(); c.translate(x, y); c.scale(k, k); c.rotate((g * Math.PI) / 180); c.translate(-120, -130); c.fillStyle = tinte[n]; c.fill(new Path2D(segno[n].d), 'evenodd'); c.restore(); }
}

/** Il telefono bloccato: l'ora vera e il logo. */
export function blocco(su: HTMLCanvasElement | null) {
  const l = 512, a = 1106, c = su ?? tela(l, a)[0], x = c.getContext('2d')!, ora = new Date();
  const f = x.createLinearGradient(0, 0, l * 0.4, a); f.addColorStop(0, '#17558f'); f.addColorStop(1, colori.notte); x.fillStyle = f; x.fillRect(0, 0, l, a);
  x.fillStyle = '#f2f8fc'; x.textAlign = 'center'; x.font = `500 172px Outfit`; x.fillText(ora.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), l / 2, 300);
  x.font = `450 40px Outfit`; x.fillText(ora.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), l / 2, 128);
  marchio(x, l / 2, a * 0.66, 0.98, colori.tessera);
  return c;
}

/** Il documento di Docs Review: quattro segni, uno per giudizio. */
export function documento(righe: string[]) {
  const l = 760, a = 1048, t = new Tracciato(l, a, 5.5), corpo = 31, x0 = 104, passo = 118, y0 = 330;
  const [, m] = tela(8, 8); m.font = `${TESTO} ${corpo}px Outfit`;
  const largo = (s: string) => m.measureText(s).width, dove = (i: number, parola: string) => { const r = righe[i]!, k = r.indexOf(parola); return [x0 + largo(r.slice(0, k)), x0 + largo(r.slice(0, k + parola.length)), y0 + (i - 1) * passo] as const; };
  let [d, e, y] = [0, 0, y0]; // va bene: una spunta a margine
  t.linea([[40, y - 14], [54, y + 6], [86, y - 40]]);
  [d, e, y] = dove(2, 'con forza'); // non convince: un cerchio
  t.giro((d + e) / 2, y - 11, (e - d) / 2 + 20, 30, -0.35);
  [d, e, y] = dove(3, 'bassa'); // importante: due righe sotto
  t.linea([[d - 3, y + 12], [(d + e) / 2, y + 15], [e + 5, y + 11]]).linea([[d + 2, y + 22], [(d + e) / 2, y + 24], [e, y + 20]]);
  [d, e, y] = dove(4, righe[4]!); // da tagliare: la frase barrata
  t.linea([[d - 8, y - 5], [d + (e - d) * 0.35, y - 13], [d + (e - d) * 0.7, y - 7], [e + 10, y - 14]]);
  const c = componi(l, a, (x) => {
    x.font = `${NERO} 57px Outfit`; x.fillText(righe[0]!, x0 - 3, 190); x.font = `${TESTO} ${corpo}px Outfit`;
    righe.slice(1).forEach((r, i) => x.fillText(r, x0, y0 + i * passo));
  }, t);
  return { c, t, momenti: [0, 1, 3, 4].map((i) => t.quando(i)) };
}

const PAGINA: P = [640, 955];
/** Pagina di sinistra: orbite e un prisma che apre la luce. */
export function paginaCielo() {
  const [l, a] = PAGINA, t = new Tracciato(l, a, 4);
  const cx = 318, cy = 270, r = -0.34;
  t.giro(cx, cy, 26, 26, 0, 1.08);
  for (let i = 0; i < 5; i++) t.retta([cx - 16 + i * 7, cy + 16 - i * 2], [cx - 8 + i * 7, cy - 14 + i * 2], 0.4);
  for (const [i, k] of [92, 158, 236].entries()) {
    t.giro(cx, cy, k, k * 0.42, 0.1 * i, 1.02, r);
    const g = [2.5, 5.6, 3.9][i]!, q = Math.cos(g) * k, s = Math.sin(g) * k * 0.42;
    t.giro(cx + q * Math.cos(r) - s * Math.sin(r), cy + q * Math.sin(r) + s * Math.cos(r), [8, 12, 17][i]!, [8, 12, 17][i]!, 0, 1.1);
    if (i === 2) t.linea([[cx + q * Math.cos(r) - s * Math.sin(r) - 34, cy + q * Math.sin(r) + s * Math.cos(r) + 9], [cx + q * Math.cos(r) - s * Math.sin(r), cy + q * Math.sin(r) + s * Math.cos(r) + 5], [cx + q * Math.cos(r) - s * Math.sin(r) + 34, cy + q * Math.sin(r) + s * Math.cos(r) - 11]]);
  }
  const A: P = [310, 560], B: P = [196, 770], C: P = [424, 770];
  t.retta(A, B).retta(B, C).retta(C, A);
  t.retta([54, 712], [250, 664]);
  for (let i = 0; i < 5; i++) t.retta([250, 664], [368 + i * 4, 668 + i * 13], 0.3).retta([368 + i * 4, 668 + i * 13], [590, 690 + i * 38], 0.5);
  return { c: componi(l, a, () => {}, t), t };
}

/** Pagina di destra: la caffeina, una battuta di batteria e i quattro semi. */
export function paginaCarte() {
  const [l, a] = PAGINA, t = new Tracciato(l, a, 4), R = 72, cx = 262, cy = 236;
  const v = (i: number, k = R): P => [cx + k * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), cy + k * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)];
  // Anello a sei: 0 in basso a destra, poi in senso orario. Gli atomi con la lettera lasciano spazio al segno.
  const lettere: [string, P][] = [];
  const legame = (p: P, q: P, da = 0, al = 0, doppio = 0) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]), u: P = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], n: P = [-u[1] * doppio, u[0] * doppio];
    const x: P = [p[0] + u[0] * da, p[1] + u[1] * da], y: P = [q[0] - u[0] * al, q[1] - u[1] * al];
    t.retta(x, y, 0.4); if (doppio) t.retta([x[0] + n[0] + u[0] * 6, x[1] + n[1] + u[1] * 6], [y[0] + n[0] - u[0] * 6, y[1] + n[1] - u[1] * 6], 0.4);
  };
  const c4 = v(0), n3 = v(1), c2 = v(2), n1 = v(3), c6 = v(4), c5 = v(5), g = 17;
  const c8: P = [cx + R * 2.12, cy], n7: P = [cx + R * 1.68, cy - R * 0.79], n9: P = [cx + R * 1.68, cy + R * 0.79];
  legame(c4, n3, 0, g); legame(n3, c2, g, 0); legame(c2, n1, 0, g); legame(n1, c6, g, 0); legame(c6, c5); legame(c5, c4, 0, 0, 9);
  legame(c5, n7, 0, g); legame(n7, c8, g, 0); legame(c8, n9, 0, g, 8); legame(n9, c4, g, 0);
  const oltre = (p: P, k: number): P => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k];
  legame(c6, oltre(c6, 1.86), 0, 16, 8); legame(c2, oltre(c2, 1.86), 0, 16, 8); legame(n1, oltre(n1, 1.8), g, 24); legame(n3, oltre(n3, 1.8), g, 18);
  const m7: P = [n7[0] + 34, n7[1] - 62]; legame(n7, m7, g, 18);
  lettere.push(['N', n1], ['N', n3], ['N', n7], ['N', n9], ['O', oltre(c6, 1.86)], ['O', oltre(c2, 1.86)], ['CH₃', oltre(n1, 1.95)], ['CH₃', oltre(n3, 1.8)], ['CH₃', m7]);
  // Una battuta: charleston sugli ottavi, rullante su due e quattro, cassa su uno e tre.
  const y0 = 505, x0 = 70, largo = 500;
  for (let i = 0; i < 5; i++) t.retta([x0, y0 + i * 20], [x0 + largo, y0 + i * 20], 0.5);
  t.retta([x0 + largo, y0], [x0 + largo, y0 + 80], 0.4);
  for (let i = 0; i < 8; i++) {
    const x = x0 + 40 + i * 57;
    t.retta([x - 8, y0 - 18], [x + 8, y0 - 2], 0.3).retta([x + 8, y0 - 18], [x - 8, y0 - 2], 0.3).retta([x + 8, y0 - 14], [x + 8, y0 - 62], 0.3);
    if (i % 2) t.retta([x - 49, y0 - 62], [x + 8, y0 - 62], 0.3);
    if (i === 2 || i === 6) t.giro(x, y0 + 30, 10, 8, 0, 1.1).giro(x, y0 + 30, 5, 4, 0, 1.1);
    if (i === 0 || i === 4 || i === 5) t.giro(x, y0 + 70, 10, 8, 0, 1.1).giro(x, y0 + 70, 5, 4, 0, 1.1);
  }
  // I semi delle carte
  const s = 770;
  t.linea([[110, s - 52], [76, s - 6], [82, s + 20], [106, s + 14], [110, s + 4], [100, s + 46], [122, s + 46], [111, s + 4], [116, s + 14], [140, s + 20], [146, s - 6], [110, s - 52]]);
  t.linea([[250, s + 46], [210, s - 6], [212, s - 38], [236, s - 42], [250, s - 18], [264, s - 42], [288, s - 38], [290, s - 6], [250, s + 46]]);
  t.retta([390, s - 54], [356, s - 4]).retta([356, s - 4], [390, s + 46]).retta([390, s + 46], [424, s - 4]).retta([424, s - 4], [390, s - 54]);
  t.giro(530, s - 30, 20, 20, 0.2, 1.05).giro(508, s + 4, 20, 20, 0.1, 1.05).giro(552, s + 4, 20, 20, 0.4, 1.05).linea([[529, s + 2], [520, s + 46], [542, s + 46], [532, s + 2]]);
  const c = componi(l, a, () => {}, t), x = c.getContext('2d')!;
  x.globalCompositeOperation = 'lighter'; x.font = '600 25px Outfit'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgb(82 0 255)';
  for (const [q, [px, py]] of lettere) x.fillText(q, px, py + 1);
  return { c, t };
}

/** Sei facce di carta in una sola immagine, tre per riga. */
export function facce(nomi: string[]) {
  const l = 336, a = 469, [c, x] = tela(l * 3, a * 2);
  nomi.forEach((n, i) => {
    x.save(); x.translate((i % 3) * l, Math.floor(i / 3) * a); x.beginPath(); x.rect(0, 0, l, a); x.clip();
    x.fillStyle = '#f7fafc'; x.fillRect(0, 0, l, a);
    x.fillStyle = i % 2 ? '#0f3d6e' : '#c23a24';
    const indice = () => { x.textAlign = 'left'; x.textBaseline = 'alphabetic'; let k = 50; x.font = `${NERO} ${k}px Outfit`; const m = x.measureText(n).width; if (m > l - 52) { k *= (l - 52) / m; x.font = `${NERO} ${k}px Outfit`; } x.fillText(n, 26, 68); };
    indice();
    x.save(); x.translate(l, a); x.rotate(Math.PI); indice(); x.restore();
    x.font = `${NERO} 250px Outfit`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const g = n[0]!.toUpperCase(), m = x.measureText(g); x.fillText(g, l / 2, a / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    x.restore();
  });
  return c;
}

/** Il lato della cartolina con l'indirizzo. */
export function cartolina(righe: { nome: string; testo: string }[]) {
  const l = 1024, a = 648, [c, x] = tela(l, a);
  x.fillStyle = '#f1f5f8'; x.fillRect(0, 0, l, a);
  x.fillStyle = '#0f3d6e'; x.font = `${NERO} 92px Outfit`; x.fillText('Contatti', 54, 148);
  x.font = `${TESTO} 31px Outfit`; ['Per un progetto,', 'una domanda', 'o una partita.'].forEach((r, i) => x.fillText(r, 58, 226 + i * 44));
  x.fillRect(l * 0.52, 60, 3, a - 120);
  righe.forEach((r, i) => { const y = 380 + i * 88; x.font = '600 33px Outfit'; x.fillText(r.nome, l * 0.57, y - 10); const m = x.measureText(r.nome).width; x.font = `${TESTO} 33px Outfit`; x.fillText(r.testo, l * 0.57 + m + 16, y - 10); });
  x.globalAlpha = 0.45; for (let i = 0; i < 3; i++) x.fillRect(l * 0.57, 380 + i * 88 + 6, l * 0.37, 2); x.globalAlpha = 1;
  // Il francobollo, con la dentellatura
  const fx = l - 214, fy = 56, fl = 152, fa = 190; x.fillStyle = '#ffffff'; x.shadowColor = 'rgb(0 0 0 / .28)'; x.shadowBlur = 8; x.fillRect(fx, fy, fl, fa); x.shadowBlur = 0; x.shadowColor = 'transparent';
  x.fillStyle = '#f1f5f8';
  for (let i = 0; i <= 10; i++) for (const y of [fy, fy + fa]) { x.beginPath(); x.arc(fx + (i * fl) / 10, y, 5, 0, 7); x.fill(); }
  for (let i = 0; i <= 12; i++) for (const q of [fx, fx + fl]) { x.beginPath(); x.arc(q, fy + (i * fa) / 12, 5, 0, 7); x.fill(); }
  x.fillStyle = colori.tessera.fondo; x.fillRect(fx + 16, fy + 16, fl - 32, fa - 32); marchio(x, fx + fl / 2, fy + fa / 2, 0.4, colori.tessera);
  return c;
}
