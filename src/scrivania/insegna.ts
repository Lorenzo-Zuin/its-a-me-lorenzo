/**
 * Il logo sulla scrivania: l'insegna in rilievo sul muro, con le animazioni delle tavole (serratura all'arrivo, strati che
 * si aprono al passaggio, che si chiudono alla pressione, colori che cambiano da dietro in avanti la sera), e l'immagine del
 * segno che gli ombreggiatori usano per ombre, schermi, tazza e taccuino.
 */
import segno from '@/marchio/segno.json';
import colori from '@/marchio/colori.json';
import { limita, liscia, misto, morbida, tratto } from './moto';
import type { Mesh, Palco, Texture } from './palco';
import type { Terna } from './geometria';

const cifre = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Terna;
/** Da colore delle pagine a quantità di luce. */
export const lineare = (h: string) => cifre(h).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Terna;
export const video = cifre;
const G = Math.PI / 180;

/** Rosso lo strato dietro, verde il centro, blu davanti; sotto, il nome. Le misure sono quelle scritte in ombreggiatori.ts. */
export function immagineSegno(scala: number) {
  const c = document.createElement('canvas'); c.width = 500 * scala; c.height = 360 * scala;
  const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'lighter';
  const pezzo = (d: string, colore: string, dx: number, dy: number) => { x.setTransform(scala, 0, 0, scala, dx * scala, dy * scala); x.fillStyle = colore; x.fill(new Path2D(d), 'evenodd'); };
  pezzo(segno.dietro.d, '#f00', 10, 8); pezzo(segno.centro.d, '#0f0', 10, 8); pezzo(segno.davanti.d, '#00f', 10, 8); pezzo(segno.nome, '#0f0', -266, 188);
  return c;
}

/** Una molla: arriva alla meta e, se lasciata andare, la supera di poco. */
class Molla {
  v = 0; constructor(public x: number) {}
  passo(meta: number, forza: number, freno: number, dt: number) { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (forza * (meta - this.x) - freno * this.v) * h; this.x += this.v * h; } return this.x; }
}

/** Gli scatti della serratura: quanto girano centro e dietro, in gradi, e quanto è uscito il nome. t va da 0 a 1. */
export const serratura = (t: number) => ({ centro: 1 - morbida(tratto(t, 0.06, 0.46)), dietro: 1 - morbida(tratto(t, 0.28, 0.7)), nome: morbida(tratto(t, 0.5, 1)) });

const VIA = 632; // quanto scorre il nome per stare tutto dentro la bocca del segno
const PASSO = 4.2, BASE = 5, NOME = 0.3;

export class Insegna {
  /** Valori comuni a muro e pezzi: vedi `insegna` in ombreggiatori.ts. */
  segno = { value: null as unknown as Texture }; giro = { value: [-4 * G, 4 * G] }; posa = { value: [0, 0, 0.001, -VIA] };
  tinte = [0, 1, 2, 3].map(() => ({ value: [0, 0, 0] as number[] }));
  pezzi: Mesh[] = []; sopra = false; premuta = false;
  private centro = new Molla(4); private dietro = new Molla(-4); private grande = new Molla(1);
  private arrivo = 0; private scatto = 9; private notte = 0; private dove: [number, number, number] = [0, 0, 0.001];

  /** I colori dei quattro pezzi, di giorno e di sera: dietro, centro, davanti, nome. */
  private static giorno = [colori.tessera.dietro, colori.tessera.centro, colori.tessera.davanti, colori.tessera.davanti].map(lineare);
  private static sera = [colori.tessera.trama, colori.scuro.centro, colori.scuro.davanti, colori.scuro.davanti].map((c) => lineare(c).map((x) => x * 1.7)); // lontano dalla lampada arriva poca luce: i colori la compensano

  constructor(palco: Palco) { this.segno.value = palco.tessuto(immagineSegno(palco.fine ? 3 : 2)); }

  /** Centro del segno sul muro e metri per unità del disegno. */
  metti(x: number, y: number, s: number) { this.dove = [x, y, s]; }
  /** Il rettangolo del logo sul muro: serve al puntatore. */
  tocca(x: number, y: number) { const [a, b, s] = this.dove, p = (x - a) / s, q = (y - b) / s; return p > -125 && p < 635 && Math.abs(q) < 130 && (p < 125 || Math.abs(q) < 60); }
  gira() { if (this.scatto > 1) this.scatto = 0; }

  passo(dt: number, nata: number, sera: number) {
    // Arrivo: la serratura si apre e il nome esce dalla bocca. Poi, a ogni tocco, un giro completo.
    this.arrivo = tratto(nata, 0.35, 3); this.scatto = Math.min(9, this.scatto + dt / 1.5);
    const a = serratura(this.arrivo), s = this.scatto < 1 ? serratura(this.scatto) : null;
    const aperta = this.arrivo >= 0.7 ? (this.premuta ? 0 : this.sopra ? 8 : 4) : 0, forza = this.premuta ? 620 : 190, freno = this.premuta ? 44 : 14;
    this.centro.passo(aperta, forza, freno, dt); this.dietro.passo(-aperta, forza * 0.9, freno, dt); this.grande.passo(this.premuta ? 0.96 : 1, 420, this.premuta ? 40 : 18, dt);
    const c = this.centro.x + 180 * a.centro + (s ? 360 * s.centro : 0), d = this.dietro.x - 180 * a.dietro - (s ? 360 * s.dietro : 0);
    this.giro.value = [d * G, c * G];
    const [x, y, m] = this.dove, k = m * this.grande.x, via = -VIA * (1 - a.nome); this.posa.value = [x, y, k, via];
    this.pezzi.forEach((p, i) => { p.scale.set(k); p.position.set(x + (i === 3 ? via * k : 0), y, -0.47 + (i === 3 ? NOME : BASE + PASSO * i) * k); p.rotation.z = i === 0 ? -d * G : i === 1 ? -c * G : 0; });
    // La sera i colori cambiano uno strato alla volta, da dietro in avanti.
    this.notte += limita(sera - this.notte, -dt / 0.75, dt / 0.75);
    this.tinte.forEach((t, i) => { const q = liscia(tratto(this.notte, Math.min(i, 2) * 0.2, Math.min(i, 2) * 0.2 + 0.6)); t.value = Insegna.giorno[i]!.map((v, j) => misto(v, Insegna.sera[i]![j]!, q)); });
  }
}
