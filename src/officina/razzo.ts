/**
 * Il lancio del razzo di Lego. Decolla dalla mensola, il secondo stadio prosegue e il booster torna giù guidato dalla rete di rete.ts.
 * Dopo ogni volo la rete si allena per dieci generazioni, pochi millisecondi per fotogramma, e il lancio dopo parte da lì.
 * Se si schianta, i suoi mattoni cadono sulla scrivania con la fisica di fisica.ts e poi tornano al loro posto.
 */
import { Quat, Vec3, giraZ, type Mesh, type Palco } from '@/scrivania/palco';
import type { Ombre, Vista } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita, liscia, morbida, tratto } from '@/scrivania/moto';
import { dice } from '@/testi/lingua';
import { Evoluzione, DT, INGRESSI, NASCOSTI, PESI, caso, decide, esame, ingressi, nascosti, partenza, vola, type Esito, type Volo } from './rete';
import { Mondo, corpo, type Corpo3 } from './fisica';
import type { Grani } from './grani';
import * as luci from './luci';

const t_ = dice(document.documentElement.lang);
const BASE: Terna = [0.146, 0.351, -0.423], MEZZO = 0.036, GENERAZIONI = 10;
type Pezzo = { m: Mesh; casa: { p: Vec3; g: Quat } };
type Fase = 'fermo' | 'conto' | 'sale' | 'scende' | 'arrivato' | 'pezzi' | 'torna';

export class Razzo {
  fase: Fase = 'fermo'; private t = 0; private volo: Volo | null = null; private resto = 0; private esito: Esito = 'vola'; private lanci = 0;
  private rete = new Evoluzione(1 + Math.floor(Math.random() * 1e6)); private bravura = 0; private meta = 0;
  private fuoco; private lume; private riflesso; private uF; private uL; private uR; private mondo: Mondo | null = null; private cocci: Corpo3[] = []; private da: { p: Vec3; g: Quat }[] = []; private potenza = 0; private botto = 0; private giri = 0;
  private tela = document.querySelector<HTMLCanvasElement>('[data-rete]'); private riga = document.querySelector<HTMLElement>('[data-pilota]'); private stato = document.querySelector<HTMLElement>('[data-lancio-stato]'); private tasto = document.querySelector<HTMLButtonElement>('[data-lancia]');

  constructor(palco: Palco, private ombre: Ombre, private grani: Grani, private pezzi: Pezzo[], private scatole: [Terna, Terna][], private suona: (nome: string, alto?: number, forte?: number) => void, private pronto: () => boolean) {
    const p = palco.programma(luci.fiamma, { uTempo: { value: 0 }, uForza: { value: 0 } }, { trasparente: true }); this.fuoco = palco.piano(p, 0.05, 0.16, palco.scena, 6); this.uF = p.uniforms;
    const luce = () => palco.programma(luci.bagliore, { uTinta: { value: [1, 0.52, 0.2] }, uForza: { value: 0 } }, { trasparente: true, prova: true }), a = luce(), b = luce();
    this.lume = palco.piano(a, 0.62, 0.62, palco.scena, 5); this.uL = a.uniforms; this.riflesso = palco.piano(b, 0.5, 0.2, palco.scena, 5); this.uR = b.uniforms;
    this.lume.rotation.x = Math.PI / 2; for (const m of [this.fuoco, this.lume, this.riflesso]) m.visible = false;
    this.tasto?.addEventListener('click', () => this.lancia());
    this.scrivi();
  }
  get attivo() { return this.fase !== 'fermo'; }
  /** I pezzi li muove lui, non la mensola. Prima del conto aspetta che il razzo sia rimontato. */
  get muove() { return this.attivo && !(this.fase === 'conto' && !this.pronto()); }
  /** La camera segue il volo: più larga e più in alto della mensola. */
  vista(vicina: Vista): Vista {
    if (this.fase === 'fermo' || this.fase === 'torna' || this.fase === 'conto') return vicina;
    return this.fase === 'pezzi' ? { mira: [0.146 + this.botto * 0.85, 0.3, -0.33], angolo: -4 * Math.PI / 180, alto: 15 * Math.PI / 180, largo: 0.8, alta: 0.72 } : { mira: [0.13 + (this.volo?.x ?? 0) * 0.5, 0.76, -0.42], angolo: -4 * Math.PI / 180, alto: 4 * Math.PI / 180, largo: 0.5, alta: 0.96 };
  }
  lancia() { if (this.attivo || this.meta) return; this.fase = 'conto'; this.t = 0; this.lanci++; this.suona('click'); this.scrivi(); this.via(); }
  /** Chiamata a ogni lancio: chi disegna la scena si sveglia e rimonta il razzo. */
  via = () => {};
  /** Il pannello si chiude, o un altro oggetto si apre: il razzo torna sulla rampa. */
  annulla() { if (this.fase === 'fermo' || this.fase === 'torna') return; this.torna(); }
  private torna() { this.da = this.pezzi.map(({ m }) => ({ p: new Vec3().copy(m.position), g: new Quat().copy(m.quaternion) })); this.mondo = null; this.fase = 'torna'; this.t = 0; this.volo = null; this.potenza = 0; this.scrivi(); }

  /** Mette un gruppo di pezzi in volo: spostati di (x, y) dalla rampa e inclinati di `a` attorno al centro del booster. */
  private posa(da: number, a: number, x: number, y: number, giro: number) {
    const perno = new Vec3(BASE[0], BASE[1] + MEZZO, BASE[2]), g = giraZ(-giro);
    for (const { m, casa } of this.pezzi.slice(da, a)) { m.position.copy(casa.p).sub(perno).applyQuaternion(g).add(perno); m.position.x += x; m.position.y += y; m.quaternion.copy(g).multiply(casa.g); }
  }
  private sbuffo(x: number, y: number, n: number, largo: number, su = 0) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = largo * (0.4 + Math.random()); this.grani.nasce({ p: [x + Math.cos(a) * 0.01, y, BASE[2] + 0.012 + Math.random() * 0.012], v: [Math.cos(a) * v, su + Math.random() * 0.05, Math.abs(Math.sin(a)) * v * 0.6], tinta: [0.86, 0.87, 0.9], grande: 0.026 + Math.random() * 0.022, cresce: 3.4, vita: 1 + Math.random() * 1.1, forte: 0.34, freno: 2.2 }); }
  }

  passo(dt: number, ora: number) {
    if (this.giri++ % 30 === 0) this.disegnaRete(); // il pannello si apre, cambia misura o tinta
    this.studia(); if (this.fase === 'fermo') return;
    if (!this.muove) return; const { pezzi } = this; this.t += dt; const t = this.t; let fx = 0, fy = 0, fa = 0, spinge = 0, ugello = 0;
    if (this.fase === 'conto') {
      const n = Math.ceil(3 - t * 1.15), acceso = tratto(t, 1.95, 2.6); if (this.stato) this.stato.textContent = n > 0 ? String(n) : t_('Decollo', 'Lift-off');
      spinge = acceso * 0.8; const trema = acceso * 0.0009; this.posa(1, 9, Math.sin(ora * 83) * trema, Math.abs(Math.sin(ora * 71)) * trema, 0);
      if (acceso > 0) this.sbuffo(BASE[0], BASE[1] + 0.004, Math.random() < 0.7 ? 1 : 0, 0.22);
      if (t > 2.7) { this.fase = 'sale'; this.t = 0; this.suona('decollo'); this.scrivi(); }
    } else if (this.fase === 'sale') {
      // Lo stadio di sopra si stacca a mezza strada e accelera; il booster spegne il motore e resta indietro.
      const y = 0.42 * t * t, stacco = 1.12, v = 0.84 * stacco, y0 = 0.42 * stacco * stacco, d = t - stacco;
      if (d <= 0) { this.posa(1, 9, 0, y, 0); fy = y; spinge = 1; if (y < 0.12) this.sbuffo(BASE[0], BASE[1] + 0.004, 1, 0.3); }
      else { this.posa(6, 9, 0, y0 + 0.012 * liscia(tratto(d, 0, 0.2)) + v * d + 0.9 * d * d, 0); const su = y0 + v * d - 0.12 * d * d; this.posa(1, 6, 0, su, 0.35 * d * d); fy = su; spinge = 0; if (d - dt <= 0) for (let i = 0; i < 10; i++) this.grani.nasce({ p: [BASE[0], BASE[1] + y + 0.075, BASE[2] + 0.02], v: [(Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.06, Math.random() * 0.1], tinta: [0.9, 0.92, 0.95], grande: 0.014, cresce: 3, vita: 0.6, forte: 0.5, freno: 3 }); }
      if (t > 2.35) { this.fase = 'scende'; this.t = 0; this.volo = partenza(caso(Math.floor(Math.random() * 1e9))); this.esito = 'vola'; this.resto = 0; this.scrivi(); }
    } else if (this.fase === 'scende' && this.volo) {
      const s = this.volo; this.resto += Math.min(dt, 0.05);
      while (this.resto >= DT && this.esito === 'vola') { this.resto -= DT; decide(this.rete.media, s); this.esito = vola(s); }
      this.posa(1, 6, s.x, Math.max(0, s.y), s.a); fx = s.x; fy = s.y; fa = s.a; spinge = 0.15 + s.spinta * 0.9; ugello = s.ugello; this.disegnaRete();
      if (s.y < 0.13 && Math.abs(s.x) < 0.12) this.sbuffo(BASE[0] + s.x, BASE[1] + 0.004, Math.random() < s.spinta ? 1 : 0, 0.26);
      this.ombre.sotto(BASE[0] + s.x, BASE[2] + 0.07, 0.34, 0.05, 0.05, 0, 0.5);
      if (this.esito !== 'vola') this.finito();
    } else if (this.fase === 'arrivato') {
      const molla = Math.exp(-t * 7) * Math.sin(t * 34) * 0.0016, s = this.volo!, k = 1 - morbida(tratto(t, 0, 0.5));
      this.posa(1, 6, s.x * k, Math.abs(molla), s.a * k);
      // Il secondo stadio scende e si aggancia, un mattone alla volta.
      pezzi.slice(6).forEach(({ m, casa }, i) => { const q = tratto(t, 1 + i * 0.22, 1.9 + i * 0.22); m.position.copy(casa.p); m.position.y += (1 - morbida(q)) ** 1.4 * 0.75; m.quaternion.copy(casa.g); if (q >= 1 && tratto(t - dt, 1 + i * 0.22, 1.9 + i * 0.22) < 1) this.suona('lego', 1 + i * 0.1, 0.7); });
      if (t > 2.6) this.fine();
    } else if (this.fase === 'pezzi') {
      this.mondo!.passo(dt); this.cocci.forEach((c, i) => { const m = pezzi[i + 1]!.m; m.position.copy(c.p); m.quaternion.copy(c.g); if (!c.via) this.ombre.sotto(c.p.x, c.p.z, c.p.y - 0.01, 0.045, 0.045, 0, 0.8); });
      if (t > 2.6 && !this.meta) this.torna();
    } else if (this.fase === 'torna') {
      let ultimo = 0; pezzi.slice(1).forEach(({ m, casa }, i) => { const q = tratto(t, i * 0.11, 0.7 + i * 0.11), k = morbida(q), d = this.da[i + 1]!; m.position.copy(d.p).lerp(casa.p, k); m.position.y += Math.sin(k * Math.PI) * 0.05; m.position.z += Math.sin(k * Math.PI) * 0.05; m.quaternion.copy(d.g).slerp(casa.g, k).normalize(); if (q >= 1 && tratto(t - dt, i * 0.11, 0.7 + i * 0.11) < 1) this.suona('lego', 0.9 + i * 0.05, 0.6); ultimo = q; });
      if (ultimo >= 1) this.fine();
    }
    // Il motore: fiamma sotto l'ugello, luce sul muro e sul piano.
    this.potenza += (spinge - this.potenza) * (1 - Math.exp(-22 * dt)); const k = this.potenza, acceso = k > 0.02, trema = 1 + Math.sin(ora * 57) * 0.08 + Math.sin(ora * 91) * 0.05;
    this.fuoco.visible = this.lume.visible = this.riflesso.visible = acceso; if (!acceso) return;
    const g = giraZ(-fa), perno = new Vec3(BASE[0] + fx, BASE[1] + MEZZO + Math.max(0, fy), BASE[2]), giu = new Vec3(0, -MEZZO + 0.004, 0).applyQuaternion(g).add(perno), getto = giraZ(-fa - ugello * 0.2), dir = new Vec3(0, -1, 0).applyQuaternion(getto), lunga = 0.13;
    this.fuoco.position.copy(dir).multiply(lunga / 2).add(giu); this.fuoco.quaternion.copy(getto).multiply(new Quat().fromAxisAngle(new Vec3(1, 0, 0), Math.PI / 2)); this.fuoco.scale.set(0.05, 1, lunga); this.uF.uTempo!.value = ora; this.uF.uForza!.value = limita(k * trema * (this.fase === 'conto' ? 0.4 : 1));
    this.lume.position.set(giu.x, giu.y - 0.03, -0.4685); this.uL.uForza!.value = 0.42 * k * trema; this.riflesso.position.set(BASE[0] + fx, 0.3585, -0.40); this.riflesso.scale.set(0.3, 1, 0.1); this.uR.uForza!.value = 0.5 * k * trema * (1 - tratto(fy, 0, 0.3));
  }

  private finito() {
    const s = this.volo!; this.botto = s.x; this.meta = this.rete.generazione + GENERAZIONI;
    if (this.esito === 'atterrato') { this.fase = 'arrivato'; this.t = 0; this.suona('atterra'); this.sbuffo(BASE[0] + s.x, BASE[1] + 0.004, 16, 0.32); }
    else {
      this.fase = 'pezzi'; this.t = 0; this.suona('schianto'); const x = BASE[0] + s.x, y = BASE[1] + MEZZO + Math.max(0, s.y);
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 0.2 + Math.random() * 0.55; this.grani.nasce({ p: [x, y, BASE[2] + 0.01], v: [Math.cos(a) * v, Math.sin(a) * v + 0.15, Math.random() * v * 0.6], tinta: i % 3 ? [1, 0.6, 0.22] : [1, 0.9, 0.7], grande: 0.012 + Math.random() * 0.012, vita: 0.4 + Math.random() * 0.5, brilla: true, peso: 0.8, freno: 1.6 }); }
      this.sbuffo(x, y, 14, 0.24, 0.05);
      this.mondo = new Mondo(this.scatole, (_, f) => { if (f > 0.35) this.suona('lego', 0.8 + Math.random() * 0.4, limita(f * 0.5, 0.1, 0.7)); });
      this.cocci = this.pezzi.slice(1, 6).map(({ m }, i) => {
        const r = 0.021, h = [0.014, 0.005, 0.008, 0.011, 0.005][i]!, punti = [-1, 1].flatMap((a) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([b, c]) => new Vec3(b! * r * 0.8, a * h, c! * r * 0.8)));
        const c = corpo(punti, m.position, { rimbalzo: 0.32 }); c.g.copy(m.quaternion); c.v.set(s.vx * 0.4 + (Math.random() - 0.5) * 0.9, 0.25 + Math.random() * 0.7, 0.35 + Math.random() * 0.6); c.w.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22); return c;
      });
      this.mondo.corpi = this.cocci;
    }
    this.scrivi();
  }
  private fine() { this.fase = 'fermo'; this.volo = null; for (const { m, casa } of this.pezzi) { m.position.copy(casa.p); m.quaternion.copy(casa.g); } this.scrivi(); }

  /** Un po' di allenamento per fotogramma, mai più di cinque millisecondi: la scena resta fluida. */
  private studia() {
    if (!this.meta || this.fase === 'scende') return; const fino = performance.now() + 5; let cambiata = false;
    while (performance.now() < fino && this.rete.generazione < this.meta) if (this.rete.passo()) cambiata = true;
    if (cambiata) { this.disegnaRete(); this.scrivi(); }
    if (this.rete.generazione >= this.meta) { this.meta = 0; this.bravura = esame(this.rete.media); this.scrivi(); }
  }

  private scrivi() {
    const { fase, meta, rete: { generazione: n }, bravura } = this;
    if (this.tasto) this.tasto.disabled = fase !== 'fermo' || !!meta;
    if (this.stato) this.stato.textContent = fase === 'sale' ? t_('Decollo', 'Lift-off') : fase === 'scende' ? t_('Ritorno', 'Coming back') : fase === 'arrivato' ? t_('Atterrato', 'Landed') : fase === 'pezzi' ? t_('Schiantato', 'Crashed') : fase === 'conto' ? this.stato.textContent : '';
    if (this.riga) this.riga.textContent = meta ? t_(`Si allena: generazione ${n}.`, `Training: generation ${n}.`) : !this.lanci || !n ? t_(`Generazione 0. ${PESI} numeri scelti a caso.`, `Generation 0. ${PESI} random numbers.`) : t_(`Generazione ${n}. In simulazione atterra ${bravura} volte su 100.`, `Generation ${n}. In simulation it lands ${bravura} times out of 100.`);
  }
  /** La rete com'è adesso: i collegamenti coi loro pesi e, in volo, quanto è acceso ogni neurone. */
  disegnaRete() {
    const c = this.tela; if (!c || !c.offsetParent) return; const k = Math.min(devicePixelRatio, 2), l = c.clientWidth, a = c.clientHeight; if (c.width !== l * k) { c.width = l * k; c.height = a * k; }
    const x = c.getContext('2d')!, stile = getComputedStyle(c), testo = stile.color, piu = stile.getPropertyValue('--piu'), meno = stile.getPropertyValue('--meno'), w = this.rete.media, vivo = this.fase === 'scende';
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, l, a);
    const nomi = [t_('distanza', 'offset'), t_('altezza', 'height'), t_('inclinazione', 'tilt'), t_('deriva', 'drift'), t_('discesa', 'descent'), t_('rotazione', 'spin')], fuori = [t_('spinta', 'thrust'), t_('ugello', 'nozzle')];
    const X = [96, (l + 24) / 2, l - 66], riga = (n: number, i: number) => ((i + 0.5) / n) * a, filo = (da: number, y0: number, al: number, y1: number, v: number, q: number) => { const f = Math.min(1, Math.abs(v) / 2.2); x.strokeStyle = v > 0 ? piu : meno; x.globalAlpha = 0.1 + 0.75 * f * (vivo ? 0.25 + 0.75 * Math.min(1, Math.abs(q)) : 0.7); x.lineWidth = 0.6 + f * 1.9; x.beginPath(); x.moveTo(da, y0); x.bezierCurveTo((da + al) / 2, y0, (da + al) / 2, y1, al, y1); x.stroke(); };
    let p = 0; for (let j = 0; j < NASCOSTI; j++) { p++; for (let i = 0; i < INGRESSI; i++) filo(X[0]!, riga(INGRESSI, i), X[1]!, riga(NASCOSTI, j), w[p++]!, ingressi[i]!); }
    for (let o = 0; o < 2; o++) { p++; for (let j = 0; j < NASCOSTI; j++) filo(X[1]!, riga(NASCOSTI, j), X[2]!, a * (0.32 + 0.36 * o), w[p++]!, nascosti[j]!); }
    const nodo = (px: number, y: number, v: number) => { x.globalAlpha = 1; x.fillStyle = v >= 0 ? piu : meno; x.beginPath(); x.arc(px, y, 3 + 3.2 * Math.min(1, Math.abs(v)), 0, 7); x.fill(); };
    const s = this.volo; for (let i = 0; i < INGRESSI; i++) nodo(X[0]!, riga(INGRESSI, i), vivo ? ingressi[i]! : 0.2); for (let j = 0; j < NASCOSTI; j++) nodo(X[1]!, riga(NASCOSTI, j), vivo ? nascosti[j]! : 0.2); for (let o = 0; o < 2; o++) nodo(X[2]!, a * (0.32 + 0.36 * o), vivo && s ? (o ? s.ugello : s.spinta) : 0.2);
    x.globalAlpha = 1; x.fillStyle = testo; x.font = '500 13px Outfit, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'right'; nomi.forEach((n, i) => x.fillText(n, X[0]! - 12, riga(INGRESSI, i))); x.textAlign = 'left'; fuori.forEach((n, o) => x.fillText(n, X[2]! + 12, a * (0.32 + 0.36 * o)));
  }
  /** Per le prove. */
  allena(n: number) { while (this.rete.generazione < n) this.rete.passo(); this.bravura = esame(this.rete.media); this.scrivi(); }
}
