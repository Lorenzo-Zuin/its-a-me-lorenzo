/**
 * Un vasetto con una pianta di pomodorini. Ogni innaffiata la fa crescere di un passo; fra una visita e l'altra cresce da sola, un passo
 * al giorno, e se passano due giorni senza acqua si affloscia. I pomodori maturi si raccolgono.
 * La pianta è un solo pezzo: ogni vertice sa a che altezza del fusto è attaccato e quando nasce, il resto lo fa la scheda grafica.
 */
import { Geometry, LAMPADINA, Mesh, Transform, Vec3, giraX, giraY, giraZ, per, type Palco } from '@/scrivania/palco';
import type { Ombre, Raggio } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita, liscia, misto, rimbalza, tratto } from '@/scrivania/moto';
import { comune, testa } from '@/scrivania/ombreggiatori';
import colori from '@/marchio/colori.json';
import { dice } from '@/testi/lingua';
import { Mondo, corpo, type Corpo3 } from './fisica';
import { Forma, pezzo, sfera, tinta } from './forme';
import type { Grani } from './grani';
import { caso } from './rete';
import { memoria } from './memoria';
import * as luci from './luci';

const t_ = dice(document.documentElement.lang);
export const POSTO: Terna = [0.415, 0, -0.215];
const TERRA = 0.049, ALTA = 0.165, PASSI = 6, GIORNO = 864e5, RAGGIO = 0.0088;
/** I grappoli: a che punto del fusto, da che parte, quanto è lungo il picciolo. L'ultimo fiore non dà frutto. */
type Grappolo = readonly [s: number, a: number, d: number];
const GRAPPOLI: Grappolo[] = [[0.60, 0.4, 0.028], [0.60, 0.95, 0.036], [0.68, 2.5, 0.031], [0.76, 1.5, 0.030], [0.76, 1.0, 0.021], [0.9, 4.1, 0.024]], CALA = -0.006, SBOCCIA = 0.6, MOLLE = 0.2;
/** I passi: 0 seme, 1 germoglio, 2 prime foglie, 3 pianta, 4 fiori, 5 pomodori verdi, 6 maturi. */
const NOMI = [t_('Un vaso di terra', 'A pot of soil'), t_('Un germoglio', 'A sprout'), t_('Le prime foglie', 'The first leaves'), t_('Una piantina di pomodori', 'A tomato seedling'), t_('Pomodori in fiore', 'Tomato flowers'), t_('Pomodori acerbi', 'Green tomatoes'), t_('Pomodori maturi', 'Ripe tomatoes')];

const verticePianta = `${testa}
in vec3 position, normal, tinta, ancora; in vec2 nasce; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uPosto, uPunta; uniform float uCresce, uT, uSete, uScossa;
out vec3 vMondo, vNorma, vTinta, vLocale;
void main() {
  float k = smoothstep(nasce.x, nasce.x + .16, uCresce) * (tinta.r > .6 ? 1. - smoothstep(.72, .79, uCresce) : 1.), alto = ancora.y; // i petali, gialli, cadono quando arriva il frutto
  vec3 p = position * k, a = uCresce < nasce.x ? uPunta : ancora;
  // Le foglie pendono di più lontano dal fusto, e si afflosciano se manca l'acqua.
  float fuori = length(p.xz), molle = nasce.y; p.y -= molle * (fuori * fuori * 6. + uSete * fuori * 1.15); p.xz *= 1. - .35 * uSete * molle;
  float vento = sin(uT * 1.3 + ancora.x * 60. + ancora.y * 25.) * .020 + sin(uT * 2.7 + ancora.z * 90.) * .008; p.y += molle * fuori * (vento * 2. + uScossa * sin(uT * 31. + ancora.y * 90.) * .35);
  vec3 m = a + p; m.x += alto * alto * (sin(uT * .9) * .10 + uScossa * sin(uT * 23.) * .5) + uSete * alto * alto * 1.3; m.y -= uSete * alto * alto * .9;
  m += uPosto; vMondo = m; vLocale = position; vTinta = tinta; vNorma = normalize(normal + vec3(0., -.2 * molle * fuori, 0.)); gl_Position = projectionMatrix * viewMatrix * vec4(m, 1.);
}`;
/** Come le altre forme, ma la foglia lascia passare la luce: quella che arriva da dietro la accende di verde chiaro. */
const pianta = luci.forma.replace('void main() {', `void main() {
  vec3 n_ = rivolta(vNorma, vMondo), l_ = normalize(uLampada - vMondo); float dietro = max(-dot(n_, normalize(vec3(-2.2, 2.3, 1.))), 0.) * uOra.x + max(-dot(n_, l_), 0.) * uOra.y * .9;
  vec3 passa = vTinta * vec3(1.25, 1.35, .55) * dietro * .75;`).replace('uPunta) * (1. + uSu)', 'uPunta) * (1. + uSu) + passa');

interface Frutto { m: Mesh; dove: Grappolo; capo: Vec3; oscilla: [number, number, number, number]; c: Corpo3 | null; preso: boolean; maturo: { value: number[] }; t: number }

export class Orto {
  private passi: number; private acqua: number; private cresce: number; private sete = { value: 0 }; private scossa = { value: 0 }; private uCresce = { value: 0 }; private punta_ = { value: [0, 0, 0] as number[] }; private frutti: Frutto[] = []; private mondo: Mondo; private su = { value: 0 };
  private ultima = -9; private raccolti = 0; private piove = 0; private fusto: (s: number) => Vec3; private vaso: Transform; readonly pezzi: Mesh[] = [];

  constructor(palco: Palco, private ombre: Ombre, private grani: Grani, scatole: [Terna, Terna][], private suona: (nome: string, alto?: number, forte?: number) => void, private raccolto: () => void) {
    const ricordo = memoria.leggi<{ passi: number; acqua: number }>('orto', { passi: 1, acqua: Date.now() }), passati = Math.max(0, Math.floor((Date.now() - ricordo.acqua) / GIORNO));
    this.passi = Math.max(ricordo.passi, Math.min(PASSI - 1, ricordo.passi + passati)); this.acqua = ricordo.acqua; this.cresce = this.passi / PASSI; this.sete.value = passati >= 2 ? 1 : 0;
    this.mondo = new Mondo(scatole, (_, f) => { if (f > 0.25) suona('pomodoro', 0.9 + Math.random() * 0.2, limita(f * 0.6, 0.1, 0.7)); });
    this.vaso = new Transform(); this.vaso.setParent(palco.scena); this.vaso.position.set(...POSTO);

    // Il vaso di coccio, la terra e il cartellino infilato a mano.
    const coccio = tinta('#b9583a'), fondo = tinta('#8f3f29'), f = new Forma().tornio([[0, 0.0015], [0.0245, 0.0015], [0.0262, 0.003], [0.0335, 0.044], [0.0338, 0.0445], [0.0372, 0.045], [0.0378, 0.0462], [0.0386, 0.0565], [0.0378, 0.058], [0.0352, 0.058], [0.0345, 0.0568], [0.0332, 0.046]], coccio, 48);
    // Il piattino.
    f.tornio([[0, 0.0006], [0.036, 0.0006], [0.0395, 0.006], [0.0412, 0.0064], [0.0405, 0.0074], [0.0378, 0.0066], [0.035, 0.0022], [0, 0.0022]], fondo, 48); this.aggiungi(pezzo(palco, f, { lucido: 0.05, punta: 12, su: this.su }));
    const r = caso(5), terra = new Forma(), bruno = tinta('#3a271c'); terra.tornio(Array.from({ length: 7 }, (_, i) => [(1 - i / 6) * 0.0335, TERRA + 0.002 * Math.sin((i / 6) * 1.6)] as [number, number]), bruno, 40); for (let i = 0; i < 46; i++) { const a = r() * 7, d = Math.sqrt(r()) * 0.031, q = 0.0008 + r() * 0.0016; sfera(terra, [Math.cos(a) * d, TERRA + 0.0014, Math.sin(a) * d], q, r() < 0.2 ? tinta('#8a7a68') : tinta(r() < 0.5 ? '#4a3324' : '#2c1c13'), 0.8, 6); }
    this.aggiungi(pezzo(palco, terra, { lucido: 0.02, su: this.su }));
    const legno = new Forma(), chiaro = tinta('#d9b98a'); lastra(legno, 0.0135, 0.052, 0.0014, chiaro); const asta = this.aggiungi(pezzo(palco, legno, { lucido: 0.04, su: this.su })); asta.position.set(0.017, TERRA + 0.014, 0.018); asta.quaternion.copy(per(giraY(-0.12), giraX(-0.2)));
    const c = document.createElement('canvas'); c.width = 108; c.height = 416; const x = c.getContext('2d')!; x.translate(54, 208); x.rotate(-Math.PI / 2); x.fillStyle = colori.muro; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 68px Outfit, sans-serif'; x.fillText(t_('pomodori', 'tomatoes'), 48, 4, 280);
    const scritta = palco.piano(palco.programma(cartellino, { uImmagine: { value: palco.tessuto(c) } }, { trasparente: true }), 0.0135, 0.052, asta, 1); scritta.position.z = 0.00085; scritta.rotation.x = Math.PI / 2;

    // Il fusto sale storto, come fa una pianta vera; le foglie girano attorno a passi di 137 gradi.
    this.fusto = (s) => new Vec3(Math.sin(s * 3.1) * 0.0065 * s, TERRA + s * ALTA, Math.cos(s * 2.3) * 0.005 * s);
    this.pianta(palco, r);
    for (const dove of GRAPPOLI.slice(0, 5)) {
      const g = new Forma(); sfera(g, [0, 0, 0], RAGGIO, [1, 1, 1], 0.94, 20); const verde = tinta('#3f7a33');
      for (let i = 0; i < 5; i++) { const w = (i / 5) * Math.PI * 2; foglia(g, new Vec3(0, RAGGIO * 0.9, 0), new Vec3(Math.cos(w), 0.25, Math.sin(w)).normalize(), 0.0085, 0.0028, verde); }
      const maturo = { value: tinta('#6f9a3a') as number[] }, program = palco.programma(luci.forma.replace('uniform float uLucido', 'uniform vec3 uMaturo; uniform float uLucido').replace('illumina(vTinta,', 'illumina(vTinta.r > .99 ? uMaturo : vTinta,'), { uLampada: { value: LAMPADINA }, uLucido: { value: 0.5 }, uPunta: { value: 48 }, uSu: this.su, uMaturo: maturo }, { vertex: luci.verticeForma });
      const m = new Mesh(palco.gl, { geometry: g.geometria(palco), program, frustumCulled: false }); m.setParent(palco.scena); m.visible = false; this.frutti.push({ m, dove, capo: new Vec3(), oscilla: [0, 0, 0, 0], c: null, preso: false, maturo, t: 0 }); this.pezzi.push(m);
    }
  }
  /** Dov'è adesso la punta di un picciolo, da cui pende il pomodoro: gli stessi conti di `verticePianta`. */
  private capo([s, a, d]: Grappolo, ora: number) {
    const c = this.fusto(s), k = liscia(tratto(this.cresce, SBOCCIA, SBOCCIA + 0.16)), alto2 = c.y * c.y, sete = this.sete.value, scossa = this.scossa.value, f = d * k, stretto = 1 - 0.35 * sete * MOLLE;
    const vento = Math.sin(ora * 1.3 + c.x * 60 + c.y * 25) * 0.02 + Math.sin(ora * 2.7 + c.z * 90) * 0.008, giu = MOLLE * (f * f * 6 + sete * f * 1.15) - MOLLE * f * (vento * 2 + scossa * Math.sin(ora * 31 + c.y * 90) * 0.35);
    return new Vec3(POSTO[0] + c.x + Math.cos(a) * f * stretto + alto2 * (Math.sin(ora * 0.9) * 0.1 + scossa * Math.sin(ora * 23) * 0.5) + sete * alto2 * 1.3, c.y + CALA * k - giu - sete * alto2 * 0.9, POSTO[2] + c.z + Math.sin(a) * f * stretto);
  }
  private aggiungi(m: Mesh) { m.setParent(this.vaso); this.pezzi.push(m); return m; }

  private pianta(palco: Palco, r: () => number) {
    const f = new Forma(), ancora: number[] = [], nasce: number[] = [], segna = (a: Vec3, quando: number, molle: number) => { while (ancora.length < f.p.length) { ancora.push(a.x, a.y, a.z); nasce.push(quando, molle); } };
    const verde = tinta('#5d8f3e'), foglie = ['#3c7a36', '#4a8a3a', '#2f6b33'].map(tinta), N = 26, L = 7;
    for (let i = 0; i <= N; i++) { const s = i / N, c = this.fusto(s), raggio = misto(0.0021, 0.0009, s); for (let k = 0; k <= L; k++) { const w = (k / L) * Math.PI * 2; f.punto([Math.cos(w) * raggio, 0, Math.sin(w) * raggio], [Math.cos(w), 0, Math.sin(w)], verde); if (i && k) { const q = i * (L + 1) + k; f.i.push(q, q - 1, q - L - 2, q, q - L - 2, q - L - 1); } } segna(c, s * 0.62, 0); }
    // Ogni foglia ha cinque o sette foglioline lungo il suo rametto, la più grande in punta.
    for (let i = 0; i < 11; i++) {
      const s = 0.12 + (i / 11) * 0.86, a = i * 2.4 + 0.6, c = this.fusto(s), lunga = misto(0.036, 0.062, Math.sin(Math.min(1, s * 1.25) * Math.PI) ** 0.7) * (i < 2 ? 0.62 : 1), d = new Vec3(Math.cos(a), 0.62, Math.sin(a)).normalize(), lato = new Vec3(-Math.sin(a), 0.1, Math.cos(a)), tono = foglie[i % 3]!, coppie = i < 2 ? 1 : i < 9 ? 3 : 2;
      ramo(f, new Vec3(), new Vec3().copy(d).multiply(lunga), 0.0007, verde);
      for (let k = 0; k < coppie; k++) for (const v of [-1, 1]) { const dove = 0.34 + (k / coppie) * 0.52, p = new Vec3().copy(d).multiply(lunga * dove), dir = new Vec3().copy(d).multiply(0.75).add(new Vec3().copy(lato).multiply(v * (0.9 + r() * 0.2))).normalize(); foglia(f, p, dir, lunga * (0.40 - k * 0.03), lunga * 0.15, tono); }
      foglia(f, new Vec3().copy(d).multiply(lunga * 0.94), new Vec3(d.x, d.y * 0.4, d.z).normalize(), lunga * 0.52, lunga * 0.2, tono); segna(c, s * 0.62, 1);
    }
    // I grappoli: picciolo e fiori gialli a cinque punte. I fiori appassiscono quando arriva il frutto.
    for (const [s, a, d] of GRAPPOLI) {
      const c = this.fusto(s), p = new Vec3(Math.cos(a) * d, CALA, Math.sin(a) * d); ramo(f, new Vec3(), p, 0.0007, verde); const giallo = tinta('#f2c230');
      for (let i = 0; i < 5; i++) { const w = (i / 5) * Math.PI * 2; foglia(f, new Vec3().copy(p).add(new Vec3(0, -0.001, 0)), new Vec3(Math.cos(w), 0.2, Math.sin(w)).normalize(), 0.0092, 0.0032, giallo); } sfera(f, [p.x, p.y, p.z], 0.0018, tinta('#d99a1c'), 1.4, 7); segna(c, SBOCCIA, MOLLE);
    }
    const g = f.geometria(palco, { ancora: { size: 3, data: new Float32Array(ancora) }, nasce: { size: 2, data: new Float32Array(nasce) } } as never);
    const m = new Mesh(palco.gl, { geometry: g as Geometry, program: palco.programma(pianta, { uLampada: { value: LAMPADINA }, uLucido: { value: 0.07 }, uPunta: { value: 16 }, uSu: this.su, uPosto: { value: POSTO }, uCresce: this.uCresce, uT: palco.vento, uSete: this.sete, uScossa: this.scossa, uPuntaFusto: this.punta_ }, { vertex: verticePianta.replaceAll('uPunta', 'uPuntaFusto') }), frustumCulled: false });
    m.setParent(palco.scena); this.pezzi.push(m);
  }

  get nome() { const presi = this.frutti.filter((x) => x.preso).length; return this.sete.value > 0.5 ? t_('La pianta ha sete', 'The plant is thirsty') : this.passi === PASSI && presi ? t_('Raccogli i pomodori', 'Pick the tomatoes') : NOMI[this.passi]!; }
  get matura() { return this.passi === PASSI && this.cresce > 0.97; }
  get cima(): Terna { return [POSTO[0], this.fusto(limita(this.cresce / 0.62)).y + 0.03, POSTO[2]]; }
  /** A che distanza il raggio incontra il vaso, la pianta o un pomodoro. */
  sotto(g: Raggio) { const alta = this.cima[1]; let vicino = Infinity; for (const y of [0.025, 0.05, alta * 0.6, alta - 0.03]) { const v = new Vec3(POSTO[0], y, POSTO[2]).sub(g.o), t = v.dot(g.d); if (y <= alta && v.sub(new Vec3().copy(g.d).multiply(t)).len() < 0.036) vicino = Math.min(vicino, t); } return this.frutto(g) >= 0 ? Math.min(vicino, 1.2) : vicino; }
  private frutto(g: Raggio) { if (!this.matura) return -1; let chi = -1, vicino = 9; this.frutti.forEach((x, i) => { if (x.preso) return; const v = new Vec3().copy(x.m.position).sub(g.o), t = v.dot(g.d); if (t < vicino && v.sub(new Vec3().copy(g.d).multiply(t)).len() < RAGGIO * 1.9) { vicino = t; chi = i; } }); return chi; }
  punta(si: boolean) { this.su.value = si ? 0.22 : 0; }

  tocca(g: Raggio | null, ora: number) {
    if (this.matura) { let i = g ? this.frutto(g) : -1; if (i < 0) i = this.frutti.findIndex((x) => !x.preso); if (i >= 0) this.raccogli(i); return; }
    if (ora - this.ultima < 0.9) return; this.ultima = ora; this.piove = 0.8; this.suona('acqua'); this.acqua = Date.now();
    if (this.sete.value > 0.5) { this.scrivi(); return; } // prima si riprende, poi cresce
    this.passi = Math.min(PASSI, this.passi + 1); this.scrivi();
  }
  private scrivi() { memoria.scrivi('orto', { passi: this.passi, acqua: this.acqua }); }
  private raccogli(i: number) {
    const x = this.frutti[i]!; x.preso = true; x.t = 0; this.scossa.value = 1; this.suona('stacca'); const n = 14, punti = Array.from({ length: n }, (_, k) => { const y = 1 - ((k + 0.5) / n) * 2, a = k * 2.4, q = Math.sqrt(1 - y * y); return new Vec3(Math.cos(a) * q * RAGGIO, y * RAGGIO * 0.94, Math.sin(a) * q * RAGGIO); });
    x.c = corpo(punti, x.m.position, { rimbalzo: 0.35, attrito: 0.3 }); x.c.g.copy(x.m.quaternion); x.c.v.set((Math.random() - 0.5) * 0.12, 0.25, 0.3 + Math.random() * 0.15); x.c.w.set(4, Math.random() * 4, 2); this.mondo.corpi.push(x.c); this.raccolti++;
    if (this.raccolti === 1) this.raccolto();
    if (this.frutti.every((y) => y.preso)) { this.passi = 3; this.acqua = Date.now(); this.scrivi(); } // la pianta resta, e può rifiorire
  }

  passo(dt: number, ora: number) {
    const meta = this.passi / PASSI; this.cresce += limita(meta - this.cresce, -dt * 0.12, dt * 0.13); this.uCresce.value = this.cresce; const p = this.fusto(limita(this.cresce / 0.62)); this.punta_.value = [p.x, p.y, p.z];
    this.scossa.value *= Math.exp(-3.2 * dt); if (this.piove > 0) {
      this.piove -= dt; for (let i = 0; i < 2; i++) if (Math.random() < 0.8) { const a = Math.random() * 7, d = Math.random() * 0.026; this.grani.nasce({ p: [POSTO[0] + Math.cos(a) * d, this.cima[1] + 0.07, POSTO[2] + Math.sin(a) * d], v: [0, -0.2, 0], tinta: [0.72, 0.86, 0.96], grande: 0.0052, vita: 0.55, peso: 3.2, piano: TERRA, forte: 0.95 }); }
      if (this.piove < 0.3) this.scossa.value = Math.max(this.scossa.value, 0.35); if (this.sete.value > 0) this.sete.value = 0.999;
    } else if (this.sete.value < 1) this.sete.value = Math.max(0, this.sete.value - dt * 0.7);
    const alta = p.y, { ombre } = this; for (const [h, r, k] of [[0.001, 0.039, 1], [0.014, 0.030, 0.5], [0.028, 0.032, 0.55], [0.042, 0.035, 0.6], [0.056, 0.036, 0.65]] as const) ombre.sotto(POSTO[0], POSTO[2], h, r * 2, r * 2, 0, k, r); if (alta > 0.07) ombre.sotto(POSTO[0], POSTO[2], alta * 0.7, 0.05 + 0.05 * this.cresce, 0.05, 0, 0.5, 0.025);
    this.mondo.passo(dt); const f = this.cresce;
    this.frutti.forEach((x, i) => {
      const cresciuto = tratto(f, 0.70 + i * 0.012, 0.83), m = x.m;
      if (x.preso) { x.t += dt; const c = x.c!; m.position.copy(c.p); m.quaternion.copy(c.g); const via = limita((x.t - 25) / 1.2); m.scale.set(1 - liscia(via)); m.visible = !c.via && via < 1; if (m.visible) ombre.sotto(c.p.x, c.p.z, Math.max(0.0015, c.p.y - 0.007), 0.0165, 0.0165, 0, 0.95 * (1 - via), 0.008); if (via >= 1 && f < 0.6) { this.mondo.corpi = this.mondo.corpi.filter((y) => y !== c); x.c = null; x.preso = false; if (this.frutti.every((y) => !y.preso)) this.raccolti = 0; } return; }
      m.visible = cresciuto > 0; if (!m.visible) { x.capo.set(0, 0, 0); return; }
      // Il pomodoro è un pendolo attaccato al picciolo: lo segue, e quando il ramo si muove resta un po' indietro.
      const capo = this.capo(x.dove, ora), h = Math.min(dt, 0.04), o = x.oscilla, z = misto(0.2, 1, rimbalza(cresciuto)); if (!x.capo.y || h <= 0) x.capo.copy(capo);
      for (const j of [0, 1] as const) { const spinta = j ? capo.z - x.capo.z : capo.x - x.capo.x; o[j + 2]! -= spinta * 38 + (o[j]! * 190 + o[j + 2]! * 3.4) * h; o[j] = limita(o[j]! + o[j + 2]! * h, -0.9, 0.9); } x.capo.copy(capo);
      m.scale.set(z); m.quaternion.copy(per(giraZ(o[0]), giraX(-o[1]), giraY(i))); m.position.copy(new Vec3(0, -RAGGIO * 0.98 * z, 0).applyQuaternion(m.quaternion)).add(capo);
      const k = tratto(f, 0.86 + i * 0.015, 0.98 + i * 0.004), verde = tinta('#6f9a3a'), arancio = tinta('#e08a2a'), rosso = tinta('#d62a1c'); x.maturo.value = verde.map((v, j) => (k < 0.5 ? misto(v, arancio[j]!, k * 2) : misto(arancio[j]!, rosso[j]!, k * 2 - 1)));
    });
  }
  /** Per le prove. */
  salta(passi: number) { this.passi = passi; this.cresce = passi / PASSI; this.sete.value = 0; }
}

const cartellino = `${testa}
in vec2 vUv; out vec4 colore; uniform sampler2D uImmagine;
${comune}
void main() { float a = texture(uImmagine, vUv).a; vec3 c = lineare(vec3(.06, .24, .43)) * (uOra.x + uOra.y * .5); colore = vec4(schermo(c) * a, a); }`;

/** Una tavoletta con la punta in basso. */
function lastra(f: Forma, l: number, a: number, s: number, t: Terna) {
  const g: [number, number][] = [[-l / 2, a / 2 - 0.003], [-l / 2 + 0.003, a / 2], [l / 2 - 0.003, a / 2], [l / 2, a / 2 - 0.003], [l / 2, -a / 2 + 0.008], [0, -a / 2 - 0.004], [-l / 2, -a / 2 + 0.008]];
  for (const z of [s / 2, -s / 2]) { const da = f.p.length / 3; for (const [x, y] of g) f.punto([x, y, z], [0, 0, Math.sign(z)], t); for (let i = 1; i < g.length - 1; i++) f.i.push(da, da + i, da + i + 1); }
  g.forEach((p, i) => { const q = g[(i + 1) % g.length]!, n = new Vec3(q[1] - p[1], p[0] - q[0], 0).normalize().multiply(-1), v = ([[p, s / 2], [q, s / 2], [q, -s / 2], [p, -s / 2]] as const).map(([w, z]) => f.punto([w[0], w[1], z], n, t)); f.i.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!); });
}
/** Una foglia: due falde che salgono dalla nervatura, la punta che ricade. */
function foglia(f: Forma, da: Vec3, d: Vec3, lunga: number, larga: number, t: Terna) {
  const lato = new Vec3().cross(d, new Vec3(0, 1, 0)).normalize(), su = new Vec3().cross(lato, d).normalize(), N = 6, base = f.p.length / 3, scuro = t.map((x) => x * 0.72) as Terna;
  for (let i = 0; i <= N; i++) {
    const k = i / N, w = larga * Math.sin(Math.min(1, k * 1.02) ** 0.72 * Math.PI) * (1 + (i % 2 ? 0.14 : -0.1)), c = new Vec3().copy(d).multiply(lunga * k).add(da).add(new Vec3().copy(su).multiply(lunga * (0.16 * k - 0.34 * k * k)));
    for (const v of [-1, 0, 1]) f.punto([...new Vec3().copy(lato).multiply(v * w).add(c).add(new Vec3().copy(su).multiply(Math.abs(v) * w * 0.38))], [...new Vec3().copy(su).add(new Vec3().copy(lato).multiply(-v * 0.42)).add(new Vec3().copy(d).multiply(k * 0.5)).normalize()], v ? t : scuro);
    if (i) for (const j of [0, 1]) { const q = base + i * 3 + j; f.i.push(q, q + 1, q - 3, q + 1, q - 2, q - 3); }
  }
}
function ramo(f: Forma, a: Vec3, b: Vec3, r: number, t: Terna) {
  const d = new Vec3().copy(b).sub(a).normalize(), u = new Vec3().cross(d, new Vec3(0.3, 1, 0.2)).normalize(), w = new Vec3().cross(d, u), L = 5, da = f.p.length / 3;
  for (const p of [a, b]) for (let k = 0; k <= L; k++) { const q = (k / L) * Math.PI * 2, n = new Vec3().copy(u).multiply(Math.cos(q)).add(new Vec3().copy(w).multiply(Math.sin(q))); f.punto([...new Vec3().copy(n).multiply(r).add(p)], [...n], t); }
  for (let k = 1; k <= L; k++) { const q = da + L + 1 + k; f.i.push(q, q - 1, q - L - 2, q, q - L - 2, q - L - 1); }
}
