/**
 * Il globo di vetro della lampada. Troppi clic in fretta lo crepano e poi lo rompono: i cocci cadono con la fisica di fisica.ts e
 * restano sulla scrivania finché qualcuno non li rimette al loro posto. Le giunture si riempiono d'oro, come nel kintsugi giapponese, e
 * l'oro resta anche alla visita successiva.
 *
 * Il globo è diviso in celle di Voronoi sulla sfera. Le stesse celle danno la forma ai cocci (qui) e il disegno a crepe e oro
 * (l'ombreggiatore `vetro`), così ogni coccio torna esattamente nel suo vuoto.
 */
import { LAMPADINA, Mesh, Quat, Vec3, type Palco } from '@/scrivania/palco';
import type { Ombre, Raggio } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita, morbida, tratto } from '@/scrivania/moto';
import { comune, testa } from '@/scrivania/ombreggiatori';
import { Mondo, corpo, type Corpo3 } from './fisica';
import { Forma, pezzo } from './forme';
import type { Grani } from './grani';
import { caso } from './rete';
import { memoria } from './memoria';

const RAGGIO = 0.062, SPESSO = 0.0022, MASSIMI = 30, C = new Vec3(...LAMPADINA), ROTTURA = 8;
/** A ogni riparazione il vetro è più fragile: i cocci aumentano, e con loro l'oro. */
const quanti = (volte: number) => Math.min(MASSIMI, 15 + volte * 4);

/** Semi quasi regolari sulla sfera (spirale di Fibonacci), spostati a caso: cocci diversi ma nessuno minuscolo. */
function semi(n: number): Vec3[] {
  const r = caso(100 + n), oro = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => { const y = 1 - ((i + 0.5) / n) * 2, a = i * oro, q = Math.sqrt(1 - y * y), d = 1.3 / Math.sqrt(n); return new Vec3(Math.cos(a) * q + (r() - 0.5) * d, y + (r() - 0.5) * d, Math.sin(a) * q + (r() - 0.5) * d).normalize(); });
}

/** Il vetro: la luce cotta, più crepe e oro. `uMessi`: ogni cella da 0 (manca) a 1 (al suo posto) e fino a 2, quando l'oro è arrivato. */
export const vetro = `${testa}
centroid in vec2 vUv; centroid in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera; uniform vec3 uCentro, uSemi[${MASSIMI}], uVecchi[${MASSIMI}], uColpo, cameraPosition; uniform float uMessi[${MASSIMI}], uCrepe, uScatola; uniform int uQuanti, uQuantiVecchi;
${comune}
float caso(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float nuvola(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(caso(i), caso(i + vec3(1, 0, 0)), f.x), mix(caso(i + vec3(0, 1, 0)), caso(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(caso(i + vec3(0, 0, 1)), caso(i + vec3(1, 0, 1)), f.x), mix(caso(i + vec3(0, 1, 1)), caso(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
/** La cella di un punto, la vicina più vicina e la distanza dal confine, in radianti. */
#define CELLA(NOME, SEMI, N) vec3 NOME(vec3 d) { int a = 0; float m = -2.; for (int i = 0; i < N; i++) { float k = dot(d, SEMI[i]); if (k > m) { m = k; a = i; } } float e = 9.; int b = 0; for (int i = 0; i < N; i++) if (i != a) { float k = dot(d, normalize(SEMI[a] - SEMI[i])); if (k < e) { e = k; b = i; } } return vec3(e, float(a), float(b)); }
CELLA(cella, uSemi, uQuanti)
CELLA(vecchia, uVecchi, uQuantiVecchi)
vec3 dora(vec3 c, float e, float forza, vec3 d) {
  float w = fwidth(e) + .002, largo = .021 + .012 * nuvola(d * 9.), a = (1. - smoothstep(largo - w, largo + w, e)) * forza; if (a <= 0.) return c;
  // Il cordone d'oro è tondo: brilla dove la sua curva guarda la luce.
  float t = e / largo, su = sqrt(max(1. - t * t, 0.)), riga = pow(clamp(su * (.55 + .45 * d.y) + .35 * nuvola(d * 40.), 0., 1.), 5.);
  vec3 oro = vec3(.83, .50, .13) * (.45 + .6 * su) * (uOra.x * 1.1 + uOra.y * .75) + vec3(1., .86, .5) * riga * (.75 * uOra.x + .55 * uOra.y);
  return mix(c, oro, a);
}
void main() {
  vec3 v = normalize(vMondo - uCentro), d = normalize(v + .034 * (vec3(nuvola(v * 7.), nuvola(v * 7. + 9.), nuvola(v * 7. + 23.)) - .5) + .014 * (vec3(nuvola(v * 27.), nuvola(v * 27. + 9.), nuvola(v * 27. + 23.)) - .5));
  vec3 q = cella(d); int a = int(q.y), b = int(q.z); if (uMessi[a] < 1.) discard;
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  if (!gl_FrontFacing) c *= .55;
  if (uQuantiVecchi > 0 && uCrepe < 9.) { vec3 o = vecchia(d); c = dora(c, o.x, 1., v); }
  if (uCrepe > 0. && uCrepe < 9.) {
    float h = fract(sin(min(q.y, q.z) * 12.9 + max(q.y, q.z) * 78.2) * 437.5), arriva = uCrepe * (.55 + .9 * h) - acos(clamp(dot(v, uColpo), -1., 1.)), w = fwidth(q.x);
    float riga = (1. - smoothstep(.0035, .0035 + w * 1.6, q.x)) * smoothstep(0., .15, arriva), orlo = (1. - smoothstep(.0, .05, q.x)) * smoothstep(0., .15, arriva);
    c = mix(c * (1. + .10 * orlo), vec3(.10, .11, .14) * uOra.x + vec3(.24, .13, .06) * uOra.y, riga * .85);
  }
  if (uCrepe >= 9.) c = dora(c, q.x, smoothstep(0., .3, min(uMessi[a], uMessi[b]) - 1. - .7 * nuvola(d * 3.)), v);
  colore = fuori(schermo(c * (1. + uScatola)), 1.);
}`;

interface Coccio { m: Mesh; c: Corpo3; casa: Vec3; volo: number; da: { p: Vec3; g: Quat }; messo: boolean }

export class Globo {
  rotta = false; private daRotta = 0; private stress = 0; private crepe = 0; private cocci: Coccio[] = []; private mondo!: Mondo; private coda: { i: number; fra: number }[] = []; private mano = 0; private spina: Mesh; private volte: number; private su = { value: 0 };
  private u; readonly globo: Mesh;
  /** `finita`: l'ultimo coccio è al suo posto. */
  constructor(palco: Palco, private ombre: Ombre, private grani: Grani, private scatole: [Terna, Terna][], private suona: (nome: string, alto?: number, forte?: number) => void, private finita: () => void) {
    this.volte = memoria.leggi<number>('oro', 0); const { giorno: g, sera: s } = palco.luce, vuoti = () => Array.from({ length: MASSIMI }, () => [0, 1, 0] as number[]);
    this.u = { uGiorno: g.atlante, uSera: s.atlante, uCentro: { value: LAMPADINA }, uSemi: { value: vuoti() }, uVecchi: { value: vuoti() }, uColpo: { value: [0, 0, 1] as number[] }, uMessi: { value: new Array<number>(MASSIMI).fill(1) }, uCrepe: { value: 0 }, uScatola: { value: 0 }, uQuanti: { value: 0 }, uQuantiVecchi: { value: 0 } };
    this.globo = palco.pezzi.globo!; this.globo.program = palco.programma(vetro, this.u); this.disegni();
    // Sotto il vetro ci sono un portalampada e una lampadina: si vedono solo quando il globo manca.
    const f = new Forma().tornio([[0.0115, 0.376], [0.0115, 0.394], [0.0135, 0.395], [0.0135, 0.402], [0, 0.402]], [0.03, 0.035, 0.045], 24).tornio([[0.0085, 0.402], [0.009, 0.408], [0.0135, 0.418], [0.0158, 0.429], [0.0142, 0.439], [0.0085, 0.4465], [0, 0.449]], [0.55, 0.56, 0.58], 24);
    this.spina = pezzo(palco, f, { lucido: 0.4, punta: 50 }); this.spina.position.set(C.x, 0, C.z); this.spina.visible = false; this.palco = palco;
  }
  private palco: Palco;
  /** Il prossimo disegno di crepe, e quello d'oro dell'ultima riparazione. */
  private disegni() {
    const nuovi = semi(quanti(this.volte)), vecchi = this.volte ? semi(quanti(this.volte - 1)) : [];
    nuovi.forEach((s, i) => { this.u.uSemi.value[i] = [...s]; }); vecchi.forEach((s, i) => { this.u.uVecchi.value[i] = [...s]; }); this.u.uQuanti.value = nuovi.length; this.u.uQuantiVecchi.value = vecchi.length; this.u.uCrepe.value = 0; this.u.uMessi.value.fill(1);
  }

  /** Un clic sulla lampada: vero se il vetro non ha retto. Un clic ogni tanto non fa niente. */
  colpisci(da: Vec3): boolean {
    if (this.rotta) return false; this.stress += 1; const d = new Vec3().copy(da).sub(C).normalize(); if (!this.crepe) this.u.uColpo.value = [...d];
    if (this.stress >= ROTTURA) { this.rompi(d); return true; }
    if (this.stress >= 4) { this.crepe = Math.max(this.crepe, (this.stress - 3) * 0.55); this.suona('crepa', 0.9 + this.stress * 0.04, 0.6 + this.stress * 0.05); }
    return false;
  }
  /** Quanto manca, da 0 a 1: la luce traballa e il cartello avverte. */
  get tesa() { return limita(this.stress / ROTTURA); }
  get crepata() { return this.crepe > 0; }

  private rompi(colpo: Vec3) {
    this.rotta = true; this.daRotta = 0; this.stress = 0; this.crepe = 0; this.mano = 0; this.coda = []; this.suona('vetro'); this.u.uQuantiVecchi.value = 0; this.u.uCrepe.value = 9; this.u.uMessi.value.fill(0); this.spina.visible = true;
    for (const c of this.cocci) c.m.setParent(null); this.cocci = this.taglia(); this.mondo = new Mondo(this.scatole, (_, f) => { if (f > 0.5 && Math.random() < 0.5) this.suona('coccio', 0.8 + Math.random() * 0.6, limita(f * 0.22, 0.05, 0.4)); });
    for (const { c, casa } of this.cocci) {
      const via = new Vec3().copy(casa).sub(C).normalize(), r = () => Math.random() - 0.5;
      // Il colpo arriva da chi guarda: i cocci davanti rientrano un po', gli altri schizzano fuori.
      c.v.copy(via).multiply(0.35 + Math.random() * 0.4).sub(new Vec3().copy(colpo).multiply(0.25 * Math.max(0, via.dot(colpo)))).add(new Vec3(r() * 0.35, 0.15 + Math.random() * 0.35, r() * 0.3 + 0.12)); c.w.set(r() * 16, r() * 16, r() * 16);
    }
    this.mondo.corpi = this.cocci.map((x) => x.c);
    for (let i = 0; i < 70; i++) { const d = new Vec3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize(), v = 0.2 + Math.random() * 0.9; this.grani.nasce({ p: [C.x + d.x * RAGGIO, C.y + d.y * RAGGIO, C.z + d.z * RAGGIO], v: [d.x * v, d.y * v, d.z * v], tinta: [0.95, 0.97, 1], grande: 0.0022 + Math.random() * 0.004, vita: 0.7 + Math.random() * 1.2, peso: 3.4, freno: 0.8, piano: 0.002, forte: 0.9 }); }
  }

  /** I cocci: ogni cella, vista dal suo seme, è un poligono piano; tagliato dai vicini e poi riportato sulla sfera, con il suo spessore. */
  private taglia(): Coccio[] {
    const tutti = this.u.uSemi.value.slice(0, this.u.uQuanti.value).map((s) => new Vec3(...(s as Terna)));
    return tutti.map((s, i) => {
      const u = new Vec3().cross(Math.abs(s.y) < 0.9 ? new Vec3(0, 1, 0) : new Vec3(1, 0, 0), s).normalize(), w = new Vec3().cross(s, u); let poli: [number, number][] = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
      tutti.forEach((altro, k) => {
        if (k === i) return; const n = new Vec3().copy(s).sub(altro), a = u.dot(n), b = w.dot(n), c = s.dot(n), f = ([x, y]: [number, number]) => a * x + b * y + c, esce: [number, number][] = [];
        poli.forEach((p, j) => { const q = poli[(j + 1) % poli.length]!, fp = f(p), fq = f(q); if (fp >= 0) esce.push(p); if (fp >= 0 !== fq >= 0) { const t = fp / (fp - fq); esce.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); poli = esce;
      });
      const cx = poli.reduce((t, p) => t + p[0], 0) / poli.length, cy = poli.reduce((t, p) => t + p[1], 0) / poli.length, sulla = (x: number, y: number) => new Vec3().copy(s).add(new Vec3().copy(u).multiply(x)).add(new Vec3().copy(w).multiply(y)).normalize();
      const casa = sulla(cx, cy).multiply(RAGGIO * 0.985), f = new Forma(), LATI = poli.length * 5, ANELLI = 4, bianco: Terna = [0.76, 0.77, 0.77], orlo: Terna = [0.5, 0.56, 0.58];
      const bordo = Array.from({ length: LATI }, (_, k) => { const p = poli[Math.floor(k / 5)]!, q = poli[(Math.floor(k / 5) + 1) % poli.length]!, t = (k % 5) / 5; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const; });
      const strato = (r: number, verso: number) => { const da = f.p.length / 3; for (let a = 0; a <= ANELLI; a++) for (let k = 0; k <= LATI; k++) { const b = bordo[k % LATI]!, t = a / ANELLI, d = sulla(cx + (b[0] - cx) * t, cy + (b[1] - cy) * t); f.punto(new Vec3().copy(d).multiply(r).sub(casa), new Vec3().copy(d).multiply(verso), bianco); if (a && k) { const q = da + a * (LATI + 1) + k, o = q - LATI - 1; f.i.push(q, q - 1, o - 1, q, o - 1, o); } } };
      strato(RAGGIO, 1); strato(RAGGIO - SPESSO, -1);
      for (let k = 0; k < LATI; k++) { const a = sulla(...(bordo[k]! as [number, number])), b = sulla(...(bordo[(k + 1) % LATI]! as [number, number])), n = new Vec3().cross(b, a).normalize(), v = [[a, RAGGIO], [b, RAGGIO], [b, RAGGIO - SPESSO], [a, RAGGIO - SPESSO]].map(([d, r]) => f.punto(new Vec3().copy(d as Vec3).multiply(r as number).sub(casa), n, orlo)); f.i.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!); }
      const m = pezzo(this.palco, f, { lucido: 0.32, punta: 70, su: this.su }), posto = new Vec3().copy(casa).add(C), punti = poli.map(([x, y]) => sulla(x, y).multiply(RAGGIO).sub(casa)); punti.push(sulla(cx, cy).multiply(RAGGIO).sub(casa), new Vec3(0, 0, 0));
      m.position.copy(posto); return { m, c: corpo(punti, posto, { rimbalzo: 0.22, attrito: 0.4 }), casa: posto, volo: -1, da: { p: new Vec3(), g: new Quat() }, messo: false };
    });
  }

  /** Il coccio sotto il raggio, o -1. */
  sotto(g: Raggio): number { if (!this.rotta) return -1; let chi = -1, vicino = 9; this.cocci.forEach((x, i) => { if (x.messo || x.volo >= 0 || x.c.via) return; const v = new Vec3().copy(x.c.p).sub(g.o), t = v.dot(g.d); if (t < vicino && v.sub(new Vec3().copy(g.d).multiply(t)).len() < x.c.raggio * 0.75 + 0.004) { vicino = t; chi = i; } }); return chi; }
  posto(i: number): Vec3 | null { return this.cocci[i]?.c.p ?? null; }
  punta(i: number) { this.su.value = i >= 0 ? 0.35 : 0; }
  /** Rimette un coccio. Dopo il quarto a mano, gli altri seguono da soli. */
  /** I colpi in più di chi stava cliccando veloce non contano: per due secondi e mezzo i cocci cadono e basta. */
  private get cade() { return this.daRotta < 2.5; }
  metti(i: number) { if (this.cade) return; this.coda.push({ i, fra: 0 }); if (++this.mano === 4) this.ripara(); }
  ripara() { if (!this.rotta || this.cade) return; const gia = new Set(this.coda.map((x) => x.i)), resta = this.cocci.map((_, i) => i).filter((i) => !gia.has(i) && !this.cocci[i]!.messo && this.cocci[i]!.volo < 0).sort((a, b) => this.cocci[a]!.casa.y - this.cocci[b]!.casa.y); resta.forEach((i, k) => this.coda.push({ i, fra: 0.35 + k * 0.13 })); }
  get alLavoro() { return this.coda.length > 0 || this.cocci.some((c) => c.volo >= 0); }

  passo(dt: number, forza: number) {
    this.u.uScatola.value = forza;
    if (!this.rotta) { this.stress = Math.max(0, this.stress - dt * 1.7); const c = this.u.uCrepe; if (c.value < this.crepe) c.value = Math.min(this.crepe, c.value + dt * 6); for (let i = 0; i < MASSIMI; i++) if (this.u.uCrepe.value >= 9 && this.u.uMessi.value[i]! < 2) this.u.uMessi.value[i] = Math.min(2, this.u.uMessi.value[i]! + dt / 0.9); return; }
    this.daRotta += dt; this.mondo.passo(dt); for (const q of this.coda) q.fra -= dt;
    for (const { i } of this.coda.filter((x) => x.fra <= 0)) { const x = this.cocci[i]!; if (x.volo >= 0 || x.messo) continue; x.volo = 0; x.da.p.copy(x.m.position); x.da.g.copy(x.m.quaternion); x.c.dorme = true; x.c.via = true; }
    this.coda = this.coda.filter((x) => x.fra > 0); const messi = this.u.uMessi.value;
    this.cocci.forEach((x, i) => {
      if (x.messo) { messi[i] = Math.min(2, messi[i]! + dt / 0.9); return; }
      if (x.volo < 0) { x.m.position.copy(x.c.p); x.m.quaternion.copy(x.c.g); x.m.visible = !x.c.via; if (x.m.visible) this.ombre.sotto(x.c.p.x, x.c.p.z, Math.max(0.0005, x.c.p.y - 0.006), x.c.raggio * 1.25, x.c.raggio * 1.1, 0.4, 0.7); return; }
      x.volo = Math.min(1, x.volo + dt / 0.85); const k = morbida(x.volo), fuori = new Vec3().copy(x.casa).sub(C).normalize(), prima = new Vec3().copy(x.casa).add(fuori.multiply(0.05));
      // Arriva davanti al suo vuoto, poi si infila.
      x.m.visible = true; x.m.position.copy(x.da.p).lerp(prima, tratto(k, 0, 0.8)); x.m.position.y += Math.sin(tratto(k, 0, 0.8) * Math.PI) * 0.06; if (k > 0.8) x.m.position.copy(prima).lerp(x.casa, morbida(tratto(k, 0.8, 1))); x.m.quaternion.copy(x.da.g).slerp(new Quat(), tratto(k, 0, 0.85)).normalize();
      if (x.volo >= 1) { x.messo = true; x.m.visible = false; messi[i] = 1; this.suona('coccio', 1 + this.cocci.filter((c) => c.messo).length * 0.03, 0.5); for (let n = 0; n < 5; n++) this.grani.nasce({ p: [x.casa.x, x.casa.y, x.casa.z], v: [(Math.random() - 0.5) * 0.12, Math.random() * 0.1, (Math.random() - 0.5) * 0.12], tinta: [1, 0.75, 0.3], grande: 0.005, vita: 0.8, brilla: true, forte: 0.7, freno: 2 }); }
    });
    if (this.cocci.length && this.cocci.every((x) => x.messo)) {
      for (const x of this.cocci) x.m.setParent(null); this.cocci = []; this.rotta = false; this.spina.visible = false; this.su.value = 0; this.volte++; memoria.scrivi('oro', this.volte); this.suona('oro'); this.finita();
      window.setTimeout(() => { if (!this.rotta) this.disegni(); }, 1400); // l'oro arriva in fondo, poi diventa il disegno vecchio e il vetro è pronto per altre crepe
    }
  }
}
