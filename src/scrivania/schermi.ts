/**
 * Dove si vedono i siti: gli schermi del portatile, del telefono e del tablet, e il tovagliolo di Napkin. A riposo gli schermi
 * mostrano il logo, l'ora o l'app che contengono. Il sito vero sta in un iframe disteso esattamente sopra il vetro: si legge, si
 * scorre e si usa da lì. L'iframe si prepara prima che serva, e finché non è pronto si vede la fotografia dello stesso sito, alla
 * stessa misura. A tutto schermo lo stesso iframe cresce fino a riempire la finestra, senza ricaricare la pagina.
 * Se il sito non accetta di stare dentro un'altra pagina (`dentro: false` in src/data/progetti.ts) resta la sua immagine.
 */
import colori from '@/marchio/colori.json';
import * as glsl from './ombreggiatori';
import { serratura, video } from './insegna';
import { limita, liscia, misto, morbida, tratto } from './moto';
import { dice } from '@/testi/lingua';
import { Transform, Vec3, type Mesh, type Palco, type Program, type Texture } from './palco';

/** `href` è l'indirizzo del sito, `pubblico` quello da mostrare e da aprire a parte: nelle anteprime il primo è una copia. `immagine` è la sua fotografia, `alta` quella per lo schermo stretto o in verticale. */
export interface Sito { id: string; nome: string; href: string; pubblico: string; dentro: boolean; mio?: boolean; accetta?: string[]; immagine?: string; alta?: string }
type Punto = [number, number]; type Punti = [Punto, Punto, Punto, Punto];
const ANGOLI = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => new Vec3(x, 0, z));
/** I quattro angoli di un rettangolo della scena, in pixel. */
function angoli(palco: Palco, m: Mesh, largo: number, alto: number, girato = false) {
  m.updateMatrixWorld(); const giro = girato ? [...ANGOLI.slice(1), ANGOLI[0]!] : ANGOLI;
  return giro.map((v) => { const p = new Vec3().copy(v).applyMatrix4(m.worldMatrix); palco.camera.project(p); return [((p.x + 1) / 2) * largo, ((1 - p.y) / 2) * alto] as Punto; }) as Punti;
}
const G = Math.PI / 180, t = dice(document.documentElement.lang);

/** La trasformazione CSS che porta un rettangolo l x a su quattro punti: alto a sinistra, alto a destra, basso a destra, basso a sinistra. */
export function distendi(l: number, a: number, [p, q, r, s]: Punti) {
  const dx1 = q[0] - r[0], dx2 = s[0] - r[0], dx3 = p[0] - q[0] + r[0] - s[0], dy1 = q[1] - r[1], dy2 = s[1] - r[1], dy3 = p[1] - q[1] + r[1] - s[1];
  const det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det, n = (x: number) => Number(x.toPrecision(9));
  return `matrix3d(${[(q[0] - p[0] + g * q[0]) / l, (q[1] - p[1] + g * q[1]) / l, 0, g / l, (s[0] - p[0] + h * s[0]) / a, (s[1] - p[1] + h * s[1]) / a, 0, h / a, 0, 0, 1, 0, p[0], p[1], 0, 1].map(n).join(',')})`;
}

/**
 * La stessa cosa per un vetro parallelo allo schermo, dove una trasformazione piana dà lo stesso risultato. Con una matrice 3D il
 * browser disegna la pagina alla misura di partenza e poi la ingrandisce, sfocata; con questa la ridisegna alla misura giusta.
 * Da fermo i bordi cadono su pixel interi.
 */
function piana(l: number, a: number, [p, q, r, s]: Punti, fermo: boolean) {
  if (Math.max(Math.abs(p[1] - q[1]), Math.abs(s[1] - r[1]), Math.abs(p[0] - s[0]), Math.abs(q[0] - r[0])) > 0.4) return null;
  const k = fermo ? devicePixelRatio || 1 : 0, n = (x: number) => (k ? Math.round(x * k) / k : x), x = n(p[0]), y = n(p[1]);
  return `matrix(${((n(r[0]) - x) / l).toPrecision(9)},0,0,${((n(r[1]) - y) / a).toPrecision(9)},${x},${y})`;
}

/** Un vetro: lo sfondo con il logo, l'immagine di riserva e l'iframe del sito. */
class Vetro {
  sito: Sito | null = null; nodo: HTMLElement; telo: HTMLElement; quadri = new Map<string, HTMLIFrameElement>();
  /** Quanto si vede il sito (0-1) e da quanti secondi è stato chiesto. */
  mostra = 0; da = 0; giri = 0; pronta = false; coda = 0;
  /** Da quanti secondi il sito è pronto: prima di mostrarlo gli si lascia il tempo di disegnarsi. */
  daPronta = 0;
  /** Quanto sarà largo in pixel il vetro a camera ferma: la pagina dentro prende subito la misura giusta. */
  atteso = 800;
  /** Vero dal momento in cui il sito può comparire: la voce aspetta le sue animazioni. */
  via = true;
  private sfondo: Program; private foto: Program; private fotoMesh: Mesh; private scritta = '';

  /** Uno schermo che riposa è poco luminoso. Si sveglia per farsi notare e quando si apre. */
  riposa = false; sveglio = false; private luce = 0;
  /** Il logo fa uno scatto di serratura. */
  scatta() { if (this.giri <= 0) this.giri = 0.002; }

  /** Il tablet tenuto in verticale: la pagina segue, girata di un quarto. */
  girato = false;
  constructor(private palco: Palco, padre: Transform, public l: number, public a: number, public raggio: number, posa: (m: Mesh) => void, nodo: HTMLElement, private logico: (largoVisto: number, girato: boolean) => number, segno: number, private inclinato = false) {
    const misura = { value: [l, a] }, r = { value: raggio }, insegna = palco.insegna;
    this.sfondo = palco.programma(glsl.sfondo, { uSegno: insegna.segno, uGiro: { value: [-4 * G, 4 * G] }, uFondo: { value: [...video(colori.muro), 236 / (segno || 1)] }, uTinte: { value: [colori.tessera.dietro, colori.tessera.centro, colori.tessera.davanti].map(video) }, uMisura: misura, uCentro: { value: [0, 0] }, uRaggio: r, uAcceso: { value: 0 } }, { trasparente: true });
    this.foto = palco.programma(glsl.schermo, { uImmagine: { value: null }, uCampo: { value: [0, 0, 1, 1] }, uMisura: misura, uRaggio: r, uAcceso: { value: 0 }, uLuce: { value: 1 }, uGirato: { value: 0 }, uOnda: { value: [0, 0, 0, 0] } }, { trasparente: true });
    const m = palco.piano(this.sfondo, l, a, padre, 4); posa(m); this.fotoMesh = palco.piano(this.foto, l, a, padre, 5); posa(this.fotoMesh); this.fotoMesh.visible = false;
    this.mesh = m; m.visible = segno > 0; // il tovagliolo non ha uno sfondo suo: è di carta
    this.nodo = nodo; this.telo = nodo.querySelector('.telo')!;
  }
  mesh: Mesh; arrivato: (() => void) | null = null;
  /** Il sito aperto non risponde: resta la sua immagine e la pagina lo dice. */
  guasto = false;
  /** L'immagine che copre lo sfondo: l'app sul telefono, oppure la riserva di un sito che non si carica. */
  metti(t: Texture, campo: number[], quanto: number, onda?: number[], luce = 1, girata = false) { const u = this.foto.uniforms; u.uImmagine!.value = t; u.uCampo!.value = campo; u.uAcceso!.value = quanto; u.uLuce!.value = luce; u.uGirato!.value = girata ? 1 : 0; if (onda) u.uOnda!.value = onda; this.fotoMesh.visible = quanto > 0.002; }
  togli() { this.fotoMesh.visible = false; }

  /** L'iframe di un sito. Chiederlo prima di aprirlo lo prepara, nascosto. */
  quadro(s: Sito) {
    let q = this.quadri.get(s.id);
    if (!q) {
      q = document.createElement('iframe'); q.title = t(`${s.nome}, il sito vero`, `${s.nome}, the live site`); q.name = s.id; q.referrerPolicy = 'strict-origin-when-cross-origin'; q.allow = 'clipboard-write'; q.hidden = this.sito?.id !== s.id;
      // Senza `allow-popups-to-escape-sandbox` le mappe che ZENIT Lab apre in un'altra finestra diventano una pagina di errore.
      q.setAttribute('sandbox', `allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox${s.mio ? ' allow-downloads' : ''}`);
      const senza = new AbortController(); window.setTimeout(() => senza.abort(), 15000);
      // Un iframe dice «caricato» anche quando mostra la pagina di errore del browser: se il sito risponde lo dice questa richiesta.
      const risponde = fetch(s.href, { mode: 'no-cors', credentials: 'omit', signal: senza.signal }).then(() => true, () => false);
      void risponde.then((si) => { const p = document.getElementById(s.id); p?.toggleAttribute('data-guasto', !si); if (si) return; q!.remove(); this.quadri.delete(s.id); if (this.sito?.id === s.id) { this.guasto = true; this.arrivato?.(); } });
      q.addEventListener('load', async () => { if (!(await risponde)) return; q!.dataset.carico = ''; if (this.sito?.id === s.id) { this.pronta = true; this.arrivato?.(); } });
      q.src = s.href; this.nodo.prepend(q); this.quadri.set(s.id, q);
    }
    return q;
  }
  apri(s: Sito) {
    if (this.sito?.id === s.id) return; this.sito = s; this.da = this.daPronta = 0; this.mostra = 0; this.guasto = false;
    if (!s.dentro) { this.pronta = false; return; }
    const q = this.quadro(s); for (const x of this.quadri.values()) x.hidden = x !== q; this.nodo.classList.add('disegna'); this.pronta = 'carico' in q.dataset;
  }
  chiudi() { this.sito = null; if (this.mostra) this.coda = 0.22; this.mostra = 0; this.nodo.classList.remove('su', 'disegna'); }

  /** I quattro angoli del vetro in pixel. */
  punti(largo: number, alto: number) { return angoli(this.palco, this.mesh, largo, alto, this.girato); }
  /** Larghezza e altezza del vetro per chi guarda. */
  get lato() { return this.girato ? ([this.a, this.l] as const) : ([this.l, this.a] as const); }
  /** Le misure della pagina dentro lo schermo: larghe abbastanza da avere la forma per computer, o per telefono. */
  misura() { const [x, y] = this.lato, l = Math.round(this.logico(this.atteso, this.girato) * this.nitida); return [l, Math.round((l * y) / x)] as const; }
  /** Un vetro inclinato resta in 3D: quando è più grande della pagina, la pagina si ingrandisce con `zoom` e resta nitida. */
  private get nitida() { const k = this.inclinato ? (this.atteso * 1.04) / this.logico(this.atteso, this.girato) : 1; return k > 1.01 ? Number(k.toFixed(3)) : 1; }
  /** `fermo`: la camera è arrivata. `intera`: a tutto schermo, dove la pagina ha la sua misura vera. */
  stendi(l: number, a: number, punti: Punti, raggio: number, fermo = true, intera = false) {
    const m = piana(l, a, punti, fermo) ?? distendi(l, a, punti), z = intera ? 1 : this.nitida, nuova = `${l} ${a} ${m} ${raggio} ${z}`; if (nuova === this.scritta) return false; this.scritta = nuova;
    const s = this.nodo.style; s.setProperty('--nitida', String(z)); s.width = `${l}px`; s.height = `${a}px`; s.borderRadius = `${raggio.toFixed(1)}px`; s.transform = m;
    // Il logo del telo resta dritto anche mentre il riquadro si deforma.
    const kx = Math.hypot(punti[1][0] - punti[0][0], punti[1][1] - punti[0][1]) / l, ky = Math.hypot(punti[3][0] - punti[0][0], punti[3][1] - punti[0][1]) / a; this.nodo.style.setProperty('--raddrizza', (ky / kx).toFixed(3)); this.nodo.style.setProperty('--scala', (1 / ky).toFixed(3));
    return true;
  }
  /** Prima di comparire la pagina prende la sua misura e si disegna una volta sola, senza seguire il vetro. */
  disponi() { const [l, a] = this.misura(), nuova = `${l} ${a}`; if (nuova === this.scritta) return; this.scritta = nuova; const s = this.nodo.style; s.setProperty('--nitida', String(this.nitida)); s.width = `${l}px`; s.height = `${a}px`; s.transform = ''; }
  /** Lo sfondo: logo a riposo, oppure scatti della serratura finché il sito non è pronto. */
  passo(dt: number, sera: number) {
    this.da += dt; this.daPronta = this.pronta ? this.daPronta + dt : 0; const aspetta = !!this.sito?.dentro && !this.guasto && this.mostra < 1; this.giri = aspetta ? this.giri + dt / 1.9 : Math.ceil(this.giri) - this.giri > 0.001 ? Math.min(Math.ceil(this.giri), this.giri + dt / 0.7) : 0;
    const f = this.giri % 1, s = f > 0 ? serratura(f) : { centro: 0, dietro: 0 };
    this.sfondo.uniforms.uGiro!.value = [(-4 - 360 * s.dietro) * G, (4 + 360 * s.centro) * G]; this.luce += ((!this.riposa || this.sveglio || this.sito ? 1 : 0) - this.luce) * (1 - Math.exp(-11 * dt)); this.sfondo.uniforms.uAcceso!.value = misto(1, 0.82, sera) * misto(0.34, 1, this.luce);
  }
}

/** Tutti gli schermi, e il passaggio a tutto schermo. */
export class Schermi {
  portatile: Vetro; telefono: Vetro; tavoletta: Vetro; tovagliolo: Vetro; grande: Vetro | null = null; private fase = 0; private verso = 0; private largo = 1; private alto = 1;
  private cornice: HTMLElement; torna: HTMLElement | null = null;

  /** Il foglio aperto di Napkin: la voce lo piega e lo muove, il sito ci sta sopra con un margine di 6 mm. */
  foglio = new Transform();

  constructor(private palco: Palco, private strato: HTMLElement, private cambiato: () => void) {
    const { pezzi } = palco, nodo = (n: string) => strato.querySelector<HTMLElement>(`[data-schermo="${n}"]`)!;
    this.portatile = new Vetro(palco, pezzi.portatile_schermo!, 0.2925, 0.19, 0.0045, (m) => { m.position.set(0, 0.1075, 0.0053); m.rotation.x = Math.PI / 2; }, nodo('portatile'), (v) => (v < 520 ? 720 : 1280), 0.3, true);
    this.telefono = new Vetro(palco, pezzi.telefono!, 0.0672, 0.1452, 0.0094, (m) => { m.position.y = 0.00835; }, nodo('telefono'), () => 390, 0.3);
    this.tavoletta = new Vetro(palco, pezzi.tavoletta!, 0.2336, 0.1645, 0.0056, (m) => { m.position.y = 0.00625; }, nodo('tavoletta'), (_, girato) => (girato ? 430 : 1120), 0.3, true);
    this.tovagliolo = new Vetro(palco, this.foglio, 0.1536, 0.2256, 0.0012, () => {}, nodo('tovagliolo'), () => 390, 0);
    this.cornice = strato.querySelector('.cornice')!; for (const v of this.tutti) v.arrivato = () => { if (this.grande === v) { if (v.guasto) this.riduci(); else if (this.coperto) v.nodo.classList.remove('coperto'); } cambiato(); };
  }
  get tutti() { return [this.portatile, this.telefono, this.tavoletta, this.tovagliolo]; }
  /** Lo schermo su cui sta un sito. */
  di(id: string) { return id === 'bucklet' ? this.telefono : id === 'docs' ? this.tavoletta : id === 'napkin' ? this.tovagliolo : this.portatile; }
  /** Prepara un sito prima che lo si apra. */
  scalda(s: Sito) { if (s.dentro) this.di(s.id).quadro(s); }
  /** Vero se l'oggetto aperto è già arrivato con il suo sito. */
  carico(s: Sito) { const q = this.di(s.id).quadri.get(s.id); return !q || 'carico' in q.dataset; }
  /** Distende un riquadro della pagina su un rettangolo della scena: i collegamenti sul biglietto da visita. */
  appoggia(nodo: HTMLElement, su: Mesh, l: number, a: number) { nodo.style.transform = distendi(l, a, angoli(this.palco, su, this.largo, this.alto)); }
  private get barra() { return this.cornice.offsetHeight; }
  /** Un sito c'è o sta arrivando: la camera non segue più il puntatore. */
  get fermo() { return this.tutti.some((v) => v.sito?.dentro && !v.guasto); }
  get coperto() { return this.grande !== null && this.fase >= 1 && this.verso >= 0; }
  finestra(l: number, a: number) { this.largo = l; this.alto = a; if (this.coperto) this.riempi(this.grande!); }

  ingrandisci(v: Vetro) {
    if (!v.sito?.dentro || v.guasto || this.grande) return; this.torna = document.activeElement as HTMLElement; this.grande = v; this.fase = 0; this.verso = 1; v.mostra = Math.max(v.mostra, 0.01);
    this.cornice.querySelector('b')!.textContent = v.sito.nome; const apri = this.cornice.querySelector('a')!; apri.href = v.sito.pubblico; const nome = apri.hostname.replace(/^www\./, ''); apri.ariaLabel = `${t('Apri', 'Open')} ${nome}`; apri.querySelector('span')!.textContent = nome;
    v.nodo.classList.add('su', 'coperto'); this.strato.classList.add('grande'); document.documentElement.classList.add('grande');
    this.cornice.inert = false; this.cornice.querySelector('button')!.focus({ preventScroll: true }); this.cambiato();
  }
  riduci() {
    if (!this.grande || this.verso < 0) return; this.verso = -1; this.fase = Math.min(this.fase, 1); this.grande.nodo.classList.add('coperto'); this.grande.nodo.classList.remove('piena'); this.strato.classList.remove('grande');
    this.cornice.inert = true; document.documentElement.classList.remove('grande'); this.cambiato(); this.torna?.focus({ preventScroll: true });
  }
  private riempi(v: Vetro) { const y = this.barra; v.stendi(this.largo, this.alto - y, [[0, y], [this.largo, y], [this.largo, this.alto], [0, this.alto]], 0, true, true); v.nodo.classList.add('piena'); }

  /** Un passo: fa comparire i siti quando sono pronti e la camera è arrivata, e li tiene sopra il vetro. */
  passo(dt: number, resta: number, sera: number) {
    for (const v of this.tutti) {
      v.passo(dt, sera); const s = v.sito, g = this.grande === v, largo = v.lato[0];
      if (s) document.getElementById(s.id)?.toggleAttribute('data-attesa', s.dentro && !v.guasto && !v.pronta && v.da > 2.5);
      if (s?.dentro && v.mostra < 1 && !g && v.via && v.pronta && v.da > 0.45 && v.daPronta > 0.3 && resta < 0.13) { v.mostra = 1; v.nodo.classList.add('su'); }
      v.coda = Math.max(0, v.coda - dt); if (!g && !v.mostra && !v.coda) { if (s?.dentro) v.disponi(); continue; }
      const p = v.punti(this.largo, this.alto), [l, a] = v.misura(), arrivata = resta <= 0.004;
      v.nodo.style.willChange = !g && !arrivata ? 'transform' : ''; // in viaggio il browser non ridisegna la pagina a ogni passo
      if (!g) { v.stendi(l, a, p, (v.raggio * l) / largo, arrivata); continue; }
      // Tutto schermo: prima scende il telo, poi il riquadro cresce, poi il telo si alza sulla pagina già della misura giusta.
      const prima = this.fase, y = this.barra; this.fase = limita(this.fase + (this.verso * dt) / 0.95); const k = morbida(tratto(this.fase, 0.24, 1));
      const meta: Punto[] = [[0, y], [this.largo, y], [this.largo, this.alto], [0, this.alto]], q = p.map((x, i) => [misto(x[0], meta[i]![0], k), misto(x[1], meta[i]![1], k)]) as Punti;
      if (this.fase >= 1 && this.verso > 0) { if (prima < 1) { this.riempi(v); if (v.pronta) v.nodo.classList.remove('coperto'); this.cambiato(); } }
      else if (this.fase <= 0 && this.verso < 0) { this.grande = null; this.verso = 0; v.stendi(l, a, p, (v.raggio * l) / largo); v.nodo.classList.remove('coperto'); if (!v.pronta) { v.mostra = 0; v.nodo.classList.remove('su'); } this.cambiato(); }
      else if (this.verso > 0 && k <= 0) v.stendi(l, a, p, (v.raggio * l) / largo);
      else v.stendi(this.largo, this.alto - y, q, 14 * liscia(1 - k), false, true);
    }
  }
}
