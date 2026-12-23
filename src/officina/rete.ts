/**
 * La rete che fa atterrare il razzo, e il modo in cui impara. Non c'è niente di già addestrato: i pesi partono a caso e migliorano qui,
 * nel browser di chi guarda, un lancio dopo l'altro.
 *
 * La rete è minima: sei misure in ingresso, otto neuroni, due comandi. Impara per evoluzione: ogni generazione prova 48 piloti in
 * volo simulato, tiene i dodici migliori e ne genera altri attorno a loro. Nessun gradiente, nessuna libreria.
 */
export const INGRESSI = 6, NASCOSTI = 8, USCITE = 2;
export const PESI = (INGRESSI + 1) * NASCOSTI + (NASCOSTI + 1) * USCITE;

/** Il booster in volo, sul piano del muro. `x`, `y`: metri dalla rampa; `a`: inclinazione, in radianti; poi le velocità. */
export interface Volo { x: number; y: number; a: number; vx: number; vy: number; va: number; t: number; spinta: number; ugello: number }
export type Esito = 'vola' | 'atterrato' | 'schiantato';

export const DT = 1 / 60, G = 0.62, MOTORE = 1.5, PERNO = 30;
/** Il torii sta sulla mensola, a destra della rampa: chi arriva basso da quella parte lo colpisce. */
const TORII = { x: 0.036, y: 0.075 };

/** Numeri a caso ripetibili: la stessa partenza dà sempre la stessa storia. */
export const caso = (seme: number) => () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const normale = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export const nascosti = new Float64Array(NASCOSTI), ingressi = new Float64Array(INGRESSI);
/** Un passo della rete: legge il volo, decide quanto spingere (0-1) e dove girare l'ugello (-1, 1). */
export function decide(w: Float64Array, s: Volo) {
  ingressi[0] = s.x * 5; ingressi[1] = s.y * 1.6; ingressi[2] = s.a * 2.5; ingressi[3] = s.vx * 4; ingressi[4] = s.vy * 2; ingressi[5] = s.va; let k = 0;
  for (let j = 0; j < NASCOSTI; j++) { let v = w[k++]!; for (let i = 0; i < INGRESSI; i++) v += w[k++]! * ingressi[i]!; nascosti[j] = Math.tanh(v); }
  let a = w[k++]!, b: number; for (let j = 0; j < NASCOSTI; j++) a += w[k++]! * nascosti[j]!;
  b = w[k++]!; for (let j = 0; j < NASCOSTI; j++) b += w[k++]! * nascosti[j]!;
  s.spinta = 1 / (1 + Math.exp(-a)); s.ugello = Math.tanh(b);
}

/** Un sessantesimo di secondo di volo. Il motore spinge lungo il razzo; l'ugello girato lo fa anche ruotare. */
export function vola(s: Volo): Esito {
  const f = s.spinta * MOTORE, g = s.ugello * 0.2;
  s.vx += Math.sin(s.a + g) * f * DT; s.vy += (Math.cos(s.a + g) * f - G) * DT; s.va += (-Math.sin(g) * f * PERNO - s.va * 0.6) * DT;
  s.x += s.vx * DT; s.y += s.vy * DT; s.a += s.va * DT; s.t += DT;
  if (s.y <= 0) return Math.abs(s.x) < 0.02 && s.vy > -0.2 && Math.abs(s.vx) < 0.09 && Math.abs(s.a) < 0.14 && Math.abs(s.va) < 0.9 ? 'atterrato' : 'schiantato';
  if ((s.x > TORII.x && s.x < 0.18 && s.y < TORII.y) || Math.abs(s.a) > 1.9 || Math.abs(s.x) > 0.46 || s.y > 1.6 || s.t > 9) return 'schiantato';
  return 'vola';
}
export const partenza = (r: () => number): Volo => ({ x: (r() - 0.6) * 0.42, y: 0.92 + r() * 0.1, a: (r() - 0.5) * 0.5, vx: (r() - 0.5) * 0.16, vy: -0.42 - r() * 0.16, va: (r() - 0.5) * 0.5, t: 0, spinta: 0, ugello: 0 });

/** Quanto vale un pilota in un volo: arrivare piano, dritto e sulla rampa. */
function prova(w: Float64Array, s: Volo) {
  let e: Esito = 'vola'; while (e === 'vola') { decide(w, s); e = vola(s); }
  const alto = Math.max(0, s.y);
  return (e === 'atterrato' ? 4 : 0) - 5 * Math.min(1, Math.abs(s.x)) - 2.2 * Math.abs(s.vy) - 2 * Math.abs(s.vx) - 1.4 * Math.min(2, Math.abs(s.a)) - 0.25 * Math.min(4, Math.abs(s.va)) - 3 * alto;
}

export class Evoluzione {
  generazione = 0; media: Float64Array; private largo: Float64Array; private r: () => number; private fila: { w: Float64Array; voto: number }[] = []; private semi: number[] = [];
  constructor(seme = 7) { this.r = caso(seme); this.media = Float64Array.from({ length: PESI }, () => normale(this.r) * 0.7); this.largo = new Float64Array(PESI).fill(0.8); }
  /** Prova un pilota. Dopo il quarantottesimo la generazione è finita. */
  passo() {
    const POP = 48, MIGLIORI = 12, VOLI = 8;
    if (!this.fila.length) this.semi = Array.from({ length: VOLI }, () => Math.floor(this.r() * 1e9)); // tutti sugli stessi voli: il confronto è equo
    const w = this.fila.length ? this.media.map((m, i) => m + this.largo[i]! * normale(this.r)) : Float64Array.from(this.media);
    let voto = 0; for (const s of this.semi) voto += prova(w, partenza(caso(s))); this.fila.push({ w, voto });
    if (this.fila.length < POP) return false;
    const scelti = this.fila.sort((a, b) => b.voto - a.voto).slice(0, MIGLIORI), peso = scelti.map((_, i) => Math.log(MIGLIORI + 0.5) - Math.log(i + 1)), tutto = peso.reduce((a, b) => a + b);
    for (let i = 0; i < PESI; i++) {
      let m = 0, v = 0; scelti.forEach((x, k) => { m += (x.w[i]! * peso[k]!) / tutto; }); scelti.forEach((x, k) => { v += ((x.w[i]! - this.media[i]!) ** 2 * peso[k]!) / tutto; });
      this.media[i] = m; this.largo[i] = Math.max(0.03, this.largo[i]! * 0.55 + Math.sqrt(v) * 0.45);
    }
    this.fila = []; this.generazione++; return true;
  }
}
/** Quanti atterraggi su cento, su voli che la rete non ha mai visto. */
export function esame(w: Float64Array, quanti = 100) { let bene = 0; for (let i = 0; i < quanti; i++) { const s = partenza(caso(910000 + i)); let e: Esito = 'vola'; while (e === 'vola') { decide(w, s); e = vola(s); } if (e === 'atterrato') bene++; } return Math.round((bene / quanti) * 100); }
