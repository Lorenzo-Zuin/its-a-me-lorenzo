/**
 * La regia: decide dove sta ogni carta e la porta lì.
 *
 * I posti sono elementi veri della pagina (`[data-carta]`): un link nel ventaglio, un bottone nella sezione, un link
 * nella mano in basso. Il CSS li dispone, la regia li legge a ogni fotogramma e sposta la carta con le molle. Il DOM non
 * viene mai scritto dentro il ciclo, così non si ricalcola niente mentre si scorre.
 */
import { cartella } from '../testi/lingua';
import { Motore, type Corpo, type Faccia } from './motore';
import { Molla, limita, tratto } from './molla';

const PI = Math.PI;
const ORDINE = ['bucklet', 'docs', 'zenit', 'plugin', 'coperta'] as const;
const MOTIVO: Record<string, number> = { bucklet: 0, docs: 1, zenit: 2, plugin: 3, coperta: 4 };
const FERMO_DOPO = 16; // secondi senza interazioni, poi il ciclo si spegne

type Tipo = 'ventaglio' | 'posto' | 'mano';
interface Posto { el: HTMLElement; tipo: Tipo; gradi: number; l: number }

class Carta {
  x = new Molla(0, 115, 19); y = new Molla(0, 115, 19); z = new Molla(0, 110, 20);
  l = new Molla(200, 120, 22);
  rz = new Molla(0, 110, 15);
  giro = new Molla(0, 38, 10.5);
  tx = new Molla(0, 150, 20); ty = new Molla(0, 150, 20);
  piega = new Molla(0, 210, 9);
  /** angolo di arrivo, in mezzi giri interi */
  verso = 0;
  posto: Posto | null = null;
  ultimoX = 0; ultimoY = 0;
  presa = false;
  fuori = true;
  corpo: Corpo = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, l: 1, px: 0, py: 0 };
  faccia!: Faccia;
  constructor(readonly nome: string, readonly i: number) {}
}

export class Regia {
  private carte = ORDINE.map((n, i) => new Carta(n, i));
  private posti = new Map<string, Posto[]>();
  private motore: Motore;
  private pacco: Faccia | null = null;
  private acceso = false;
  private ultimo = 0;
  private vivoFino = 0;
  private inizio = -1; // istante di partenza dell'apertura, -1 = non in corso
  private liberate = false;
  private mouse = { x: 0, y: 0, c: false };
  private polso = { x: 0, y: 0, c: false, gamma: 0, beta: 0, t: 0 }; // inclinazione del telefono, rispetto a come lo si tiene
  private luce = { x: new Molla(0, 60, 14), y: new Molla(0, 60, 14) };
  private sopra: string | null = null;
  private tempi: number[] = [];
  private durata = 0;
  private chiusa = false;
  scena = '';
  conMano = false;
  /** sezione verso cui si sta andando dopo un clic: finché non si arriva le scene di passaggio non contano */
  private meta: string | null = null;

  constructor(tela: HTMLCanvasElement, private rinuncia: () => void) {
    this.motore = new Motore(tela);
    this.motore.misura();
    tela.addEventListener('webglcontextlost', () => this.chiudi());
  }

  async carica() {
    const m = this.motore;
    const c = cartella(document.documentElement.lang), t = (n: string) => m.texture(`${n.startsWith('dorso') ? '/carte' : c}/${n}.webp`);
    const [dorso, dorsoM, ...resto] = await Promise.all([
      t('dorso-fronte'), t('dorso-maschera'),
      ...ORDINE.slice(0, 4).flatMap((n) => [t(`${n}-fronte`), t(`${n}-maschera`)]),
      t('bustina-fronte'), t('bustina-maschera'),
    ]);
    this.carte.forEach((c, i) => {
      c.faccia = c.nome === 'coperta'
        ? { fronte: dorso!, retro: dorso!, maschera: dorsoM! }
        : { fronte: resto[i * 2]!, retro: dorso!, maschera: resto[i * 2 + 1]! };
    });
    this.pacco = { fronte: resto[8]!, retro: resto[8]!, maschera: resto[9]! };
  }

  /** I retri si vedono solo girando una carta: arrivano uno alla volta, ad apertura finita. Fino ad allora c'è il dorso. */
  private async caricaRetri() {
    for (const c of this.carte) if (c.nome !== 'coperta' && !this.chiusa) {
      try { c.faccia.retro = await this.motore.texture(`${cartella(document.documentElement.lang)}/${c.nome}-retro.webp`); } catch { /* resta il dorso */ }
      await new Promise((f) => window.setTimeout(f, 60));
    }
    this.sveglia();
  }

  /** Legge dal DOM quali posti esistono e quanto misurano. Si richiama solo quando cambia la finestra. */
  mappa() {
    this.motore.misura();
    this.posti.clear();
    const aggiungi = (chiave: string, el: HTMLElement, tipo: Tipo) => {
      const gradi = parseFloat(getComputedStyle(el).getPropertyValue('--g')) || 0;
      const l = el.offsetWidth;
      if (!l) return;
      const lista = this.posti.get(chiave) ?? [];
      lista.push({ el, tipo, gradi: (gradi * PI) / 180, l });
      this.posti.set(chiave, lista);
    };
    for (const s of document.querySelectorAll<HTMLElement>('[data-scena]')) {
      for (const el of s.querySelectorAll<HTMLElement>('[data-carta]')) {
        aggiungi(s.dataset.scena!, el, el.closest('[data-ventaglio]') ? 'ventaglio' : 'posto');
      }
    }
    for (const el of document.querySelectorAll<HTMLElement>('[data-mano] [data-carta]')) aggiungi('mano', el, 'mano');
    // Le misure sono cambiate: si aggiornano i posti in uso senza far ripartire le carte.
    for (const c of this.carte) if (c.posto) {
      const el = c.posto.el;
      c.posto = [...this.posti.values()].flat().find((p) => p.el === el) ?? null;
    }
    this.sveglia();
  }

  private trova(c: Carta): Posto | null {
    const cerca = (k: string) => this.posti.get(k)?.find((p) => p.el.dataset.carta === c.nome) ?? null;
    return cerca(this.meta ?? this.scena) ?? (this.conMano ? cerca('mano') : null);
  }

  ascolta() {
    const sv = () => this.sveglia();
    window.addEventListener('scroll', sv, { passive: true }); // non calcola niente: riaccende solo il ciclo
    let giro = 0;
    new ResizeObserver(() => { cancelAnimationFrame(giro); giro = requestAnimationFrame(() => this.mappa()); }).observe(document.body);
    window.addEventListener('resize', () => this.mappa());
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.c = true;
      this.sveglia();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { this.mouse.c = false; this.sveglia(); });
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null) return;
      // Il riposo è come si sta tenendo il telefono adesso: la carta si inclina mentre lo si muove, poi torna dritta.
      const { polso } = this, passa = polso.c ? Math.min(0.2, (e.timeStamp - polso.t) / 1600) : 1;
      polso.gamma += (e.gamma - polso.gamma) * passa; polso.beta += (e.beta - polso.beta) * passa; polso.t = e.timeStamp;
      const x = limita((e.gamma - polso.gamma) / 30, -1, 1), y = limita((e.beta - polso.beta) / 30, -1, 1);
      polso.c = true;
      if (Math.hypot(x - polso.x, y - polso.y) < 0.05) return; // il tremolio della mano non conta
      polso.x = x; polso.y = y;
      this.sveglia();
    }, { passive: true });

    for (const el of document.querySelectorAll<HTMLElement>('[data-carta]')) {
      const nome = el.dataset.carta!;
      const su = () => { this.sopra = nome; this.sveglia(); };
      const giu = () => { if (this.sopra === nome) { this.sopra = null; this.sveglia(); } };
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') su(); });
      el.addEventListener('pointerleave', giu);
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) su(); });
      el.addEventListener('blur', giu);
      if (el.tagName === 'BUTTON') this.trascina(el, this.carte.find((c) => c.nome === nome)!);
    }
    const salta = () => { if (this.inizio >= 0 && !this.liberate) this.inizio = performance.now() - 900; };
    for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) window.addEventListener(ev, salta, { passive: true });
  }

  /** La carta segue il dito in orizzontale; al rilascio finisce sul lato più vicino, tenendo conto della spinta. */
  private trascina(el: HTMLElement, c: Carta) {
    let x0 = 0, giro0 = 0, mossa = 0, xPrima = 0, tPrima = 0, vel = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      x0 = xPrima = e.clientX; tPrima = e.timeStamp; giro0 = c.verso; mossa = 0; vel = 0; // la faccia scelta, anche se il giro di prima non è ancora finito
      el.setPointerCapture(e.pointerId);
      c.presa = true;
    });
    el.addEventListener('pointermove', (e) => {
      if (!c.presa) return;
      const dx = e.clientX - x0;
      mossa = Math.max(mossa, Math.abs(dx));
      if (mossa < 6) return;
      const dt = Math.max(1, e.timeStamp - tPrima);
      vel = vel * 0.6 + ((e.clientX - xPrima) / dt) * 0.4;
      xPrima = e.clientX; tPrima = e.timeStamp;
      const passo = (dx / c.l.x) * PI * 1.05;
      c.verso = giro0 + (c.nome === 'coperta' ? Math.tanh(passo) * 0.6 : passo);
      this.sveglia();
    });
    const lascia = () => {
      if (!c.presa) return;
      c.presa = false;
      if (mossa < 6) return;
      const pari = (n: number) => Math.round(n / PI);
      if (c.nome === 'coperta') { c.verso = pari(giro0) * PI; el.dispatchEvent(new CustomEvent('rifiuta')); return; }
      let n = pari(c.verso + vel * 1.1); // dov'è il dito, non dov'è arrivato il disegno: vale anche se il telefono è lento
      n = limita(n, pari(giro0) - 1, pari(giro0) + 1);
      c.verso = n * PI;
      c.giro.v += vel * 5;
      if (n % 2 !== pari(giro0) % 2) el.dispatchEvent(new CustomEvent('gira', { detail: Math.abs(n % 2) === 1 }));
      this.sveglia();
    };
    el.addEventListener('pointerup', lascia);
    el.addEventListener('pointercancel', lascia);
    el.addEventListener('click', (e) => { if (mossa >= 6) { e.stopImmediatePropagation(); mossa = 0; } }, true);
  }

  /** Mezzo giro chiesto con un clic o da tastiera. */
  gira(nome: string, dietro: boolean) {
    const c = this.carte.find((k) => k.nome === nome)!;
    const n = Math.round(c.verso / PI);
    if ((Math.abs(n % 2) === 1) !== dietro) c.verso = (n + (dietro ? 1 : -1)) * PI;
    this.sveglia();
  }

  /** La carta coperta non si gira: parte, ci ripensa e torna. */
  rifiuta(nome: string) {
    const c = this.carte.find((k) => k.nome === nome)!;
    c.giro.v = 7.5 * (Math.random() < 0.5 ? -1 : 1);
    c.rz.v = 2.4;
    this.sveglia();
  }

  cambiaScena(nome: string, conMano: boolean) {
    this.scena = nome;
    this.conMano = conMano;
    this.sveglia();
  }

  /** Partenza e arrivo dopo un clic su un link. Quando finisce il viaggio lo dice tavolo.ts, che vede lo scorrimento. */
  vaiVerso(nome: string | null) {
    this.meta = nome;
    this.sveglia();
  }

  parti(apertura: boolean) {
    this.luce.x.metti(this.motore.larghezza * 0.3);
    this.luce.y.metti(this.motore.altezza * 0.1);
    if (apertura) this.inizio = performance.now();
    else {
      this.liberate = true;
      // Senza bustina le carte salgono da sotto, già al loro posto in orizzontale.
      for (const c of this.carte) {
        const p = this.trova(c);
        if (!p) continue;
        const r = p.el.getBoundingClientRect();
        c.x.metti(r.left + r.width / 2); c.y.metti(this.motore.altezza + p.l); c.l.metti(p.l);
        c.fuori = false;
      }
    }
    window.setTimeout(() => void this.caricaRetri(), apertura ? 2600 : 700);
    this.sveglia();
  }

  sveglia() {
    if (this.chiusa) return;
    this.vivoFino = performance.now() + FERMO_DOPO * 1000;
    if (this.acceso) return;
    this.acceso = true;
    this.ultimo = 0;
    requestAnimationFrame(this.fotogramma);
  }

  chiudi() {
    if (this.chiusa) return;
    this.chiusa = true;
    this.rinuncia();
  }

  /** Se la macchina non regge si tolgono pixel; se non basta, le carte tornano immagini ferme. */
  private sorveglia(ms: number) {
    if (this.inizio >= 0 || document.hidden) return;
    this.tempi.push(ms);
    this.durata += ms;
    // Tre quarti di secondo quando va bene, un secondo e mezzo quando va piano: non si aspettano 45 fotogrammi lenti.
    if (this.tempi.length < 45 && (this.durata < 1500 || this.tempi.length < 4)) return;
    const mediana = this.tempi.sort((a, b) => a - b)[this.tempi.length >> 1]!;
    this.durata = 0;
    this.tempi = [];
    if (mediana > 21 && !this.motore.alleggerisci() && mediana > 42) this.chiudi();
  }

  private fotogramma = (ora: number) => {
    if (this.chiusa) return;
    if (this.ultimo) this.sorveglia(ora - this.ultimo);
    const dt = this.ultimo ? Math.min(0.034, (ora - this.ultimo) / 1000) : 1 / 60;
    this.ultimo = ora;
    const M = this.motore, W = M.larghezza, H = M.altezza;
    M.segui(window.scrollY);

    const resta = (this.vivoFino - ora) / 1000;
    const respiro = limita(resta / 4, 0, 1);
    const s = ora / 1000;

    // Luce: segue il puntatore, l'inclinazione del telefono, oppure passa piano da sola.
    const lx = this.mouse.c ? this.mouse.x : this.polso.c ? W * (0.5 + this.polso.x * 0.9) : W * (0.5 + Math.sin(s * 0.5) * 0.45 * respiro);
    const ly = this.mouse.c ? this.mouse.y : this.polso.c ? H * (0.4 + this.polso.y * 0.7) : H * 0.25;
    this.luce.x.passo(lx, dt); this.luce.y.passo(ly, dt);
    M.luceX = this.luce.x.x; M.luceY = this.luce.y.x;

    let quieto = resta <= 0 && this.luce.x.ferma(lx, 1.5) && this.luce.y.ferma(ly, 1.5);
    const t = this.inizio >= 0 ? (ora - this.inizio) / 1000 : -1;
    if (t >= 0) { quieto = false; this.apertura(t, dt); }

    if (t < 0 || this.liberate) for (const c of this.carte) if (!this.muovi(c, dt, s, respiro)) quieto = false;

    M.pulisci();
    const inTavola = this.carte.filter((c) => !c.fuori).sort((a, b) => a.corpo.z - b.corpo.z || a.i - b.i);
    for (const c of inTavola) {
      M.ombra(c.corpo, 0.36);
      M.carta(c.corpo, c.faccia, MOTIVO[c.nome]!);
    }
    if (t >= 0) this.disegnaBustina(t);

    if (quieto) { this.acceso = false; this.tempi = []; this.durata = 0; return; }
    requestAnimationFrame(this.fotogramma);
  };

  /** Porta una carta verso il suo posto. Restituisce true quando è ferma. */
  private muovi(c: Carta, dt: number, s: number, respiro: number): boolean {
    const { larghezza: W, altezza: H } = this.motore;
    const posto = this.trova(c);
    const viaggio = this.meta !== null;
    let mx: number, my: number, ml: number, mz = 0, mrz = 0, tx = 0, ty = 0;

    if (!posto) {
      // Nessun posto in questa scena: la carta esce da sotto.
      if (c.posto) { c.posto = null; c.verso = Math.round(c.giro.x / (2 * PI)) * 2 * PI; }
      ml = c.l.x; mx = c.x.x; my = H + ml * 1.1;
      if (c.fuori) return true;
      if (c.y.x > H + ml * 0.9) { c.fuori = true; return true; }
    } else {
      const r = posto.el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (c.posto !== posto) {
        const daPosto = c.posto?.tipo;
        if (posto.tipo === 'posto' && c.posto?.el !== posto.el) {
          // Entra in scena con un giro completo: si vede che ha un retro.
          c.verso = Math.round(c.giro.x / (2 * PI)) * 2 * PI + 2 * PI * (cx > c.x.x ? 1 : -1);
          if (posto.el.dataset.girata === 'true') c.verso += PI;
        } else if (posto.tipo !== 'posto' && daPosto === 'posto') c.verso = Math.round(c.giro.x / (2 * PI)) * 2 * PI;
        if (c.fuori) {
          c.l.metti(posto.l); c.x.metti(cx + (c.i - 2) * 20); c.y.metti(H + posto.l);
          c.fuori = false;
        }
        c.posto = posto;
      } else {
        // La pagina è scorsa: con il dito la carta resta incollata al suo posto, con il mouse le molle fanno la differenza.
        const dx = cx - c.ultimoX, dy = cy - c.ultimoY, segue = this.motore.attaccata || Math.abs(dy) > H * 0.8 ? 1 : 0.86;
        if (!viaggio) { c.x.x += dx * segue; c.y.x += dy * segue; }
      }
      c.ultimoX = cx; c.ultimoY = cy;
      mx = cx; my = cy; ml = posto.l; mrz = posto.gradi;

      if (viaggio && (cy < 0 || cy > H)) { my = H * 0.5; mx = limita(cx, W * 0.3, W * 0.7); mz = 160; }

      const alto = ml * 1.396, scelta = this.sopra === c.nome;
      if (posto.tipo === 'ventaglio') {
        mz = Math.max(mz, c.i * 5);
        ty = (c.i - 2) * 0.05;
        if (this.sopra) {
          const altra = this.carte.findIndex((k) => k.nome === this.sopra);
          if (scelta) { my -= alto * 0.13; mz = 150; mrz *= 0.35; } else mx += Math.sign(c.i - altra) * ml * 0.1;
        }
      } else if (posto.tipo === 'mano') {
        mz = 6 + c.i * 2;
        if (scelta) { my -= alto * 0.26; mz = 40; mrz *= 0.4; }
      } else {
        ty = parseFloat(posto.el.dataset.lato ?? '-0.16');
        tx = 0.05;
      }
      if (this.mouse.c) {
        const quanto = posto.tipo === 'posto' ? 1 : scelta ? 1.2 : 0.35;
        ty += limita((this.mouse.x - c.x.x) / W, -0.5, 0.5) * 0.75 * quanto;
        tx += -limita((this.mouse.y - c.y.x) / H, -0.5, 0.5) * 0.6 * quanto;
      } else if (this.polso.c) { ty += this.polso.x * 0.3; tx -= this.polso.y * 0.22; }
      if (posto.tipo !== 'mano') {
        ty += Math.sin(s * 0.9 + c.i * 1.3) * 0.045 * respiro;
        tx += Math.cos(s * 0.7 + c.i * 0.9) * 0.03 * respiro;
      }
    }

    const vx = c.x.v, vy = c.y.v;
    c.x.passo(mx, dt); c.y.passo(my, dt); c.l.passo(ml, dt);
    c.z.passo(mz + Math.min(Math.hypot(vx, vy) * 0.08, 130), dt); // in volo si alza, così passa sopra le altre
    c.rz.passo(mrz + limita(vx * 0.00022, -0.3, 0.3), dt);
    if (c.presa) { c.giro.k = 320; c.giro.c = 30; } else { c.giro.k = 38; c.giro.c = 10.5; }
    c.giro.passo(c.verso, dt);
    c.tx.passo(tx + limita(-vy * 0.0004, -0.5, 0.5), dt);
    c.ty.passo(ty + limita(vx * 0.0004, -0.5, 0.5), dt);
    c.piega.passo(limita(c.giro.v * 0.018 + vy * 0.00006, -0.24, 0.24), dt);

    const b = c.corpo;
    b.x = c.x.x; b.y = c.y.x; b.z = c.z.x; b.l = Math.max(1, c.l.x);
    b.rx = c.tx.x; b.ry = c.giro.x + c.ty.x; b.rz = c.rz.x;
    b.px = c.piega.x; b.py = c.piega.x * 0.25;

    return !c.presa && c.x.ferma(mx, 0.3) && c.y.ferma(my, 0.3) && c.giro.ferma(c.verso, 0.003) && c.piega.ferma(0, 0.004) && c.l.ferma(ml, 0.4);
  }

  // Apertura della bustina -------------------------------------------------------------------------------------------

  private bustaCorpo: Corpo = { x: 0, y: 0, z: 120, rx: 0, ry: 0, rz: 0, l: 1, px: 0, py: 0 };
  private linguetta: Corpo = { ...this.bustaCorpo };

  private apertura(t: number, dt: number) {
    const { larghezza: W, altezza: H } = this.motore;
    const b = this.bustaCorpo;
    const l = Math.min((H * 0.6) / 1.51, W * 0.62, 400), alto = l * 1.51;
    const centro = this.posti.get('apertura');
    const cx = centro ? centro.reduce((a, p) => { const r = p.el.getBoundingClientRect(); return a + r.left + r.width / 2; }, 0) / centro.length : W / 2;
    const e = tratto(t, 0, 0.62), sale = 1 - Math.pow(1 - e, 3) * (1 - 1.9 * e); // arriva, supera di poco, torna
    const cade = Math.max(0, t - 1.02);
    b.l = l;
    b.x = cx - cade * 90;
    b.y = H + alto * 0.7 + (H * 0.52 - H - alto * 0.7) * sale + 0.5 * 5200 * cade * cade;
    b.rz = 0.32 * (1 - e) - 0.05 + Math.sin(t * 70) * 0.012 * tratto(t, 0.5, 0.6) * (1 - tratto(t, 0.95, 1)) - cade * 1.1;
    b.ry = -1.1 * Math.pow(1 - e, 2) + (this.mouse.c ? limita((this.mouse.x - cx) / W, -0.5, 0.5) * 0.4 : 0);
    b.rx = 0.1 + cade * 0.9;

    const via = Math.max(0, t - 0.94), g = this.linguetta;
    Object.assign(g, b);
    if (via > 0) {
      g.x = cx + via * 760; g.y = H * 0.52 - via * 640 + 0.5 * 3000 * via * via; g.rz = -0.05 + via * 3.4; g.ry = via * 5; g.z = 120 + via * 300; g.rx = 0.1;
    }

    if (!this.liberate && t > 0.93) {
      this.liberate = true;
      this.carte.forEach((c, i) => {
        c.l.metti(l * 0.88); c.x.metti(cx); c.y.metti(H * 0.5); c.z.metti(20 + i); c.rz.metti(-0.05);
        c.y.v = -H * (3.1 + i * 0.35); c.x.v = (i - 2) * 520;
        c.giro.metti(i % 2 ? -2 * PI : 2 * PI); c.verso = 0;
        c.fuori = false;
        c.posto = this.trova(c);
        if (c.posto) { const r = c.posto.el.getBoundingClientRect(); c.ultimoX = r.left + r.width / 2; c.ultimoY = r.top + r.height / 2; }
      });
    }
    if (t > 2) this.inizio = -1;
    void dt;
  }

  private disegnaBustina(t: number) {
    const M = this.motore, strappo = tratto(t, 0.56, 0.94);
    if (this.bustaCorpo.y < M.altezza * 1.9) {
      M.ombra(this.bustaCorpo, 0.4, 1.4);
      M.bustina(this.bustaCorpo, this.pacco!, 0, strappo);
    }
    if (this.linguetta.y < M.altezza * 1.9) M.bustina(this.linguetta, this.pacco!, 1, strappo);
  }
}
