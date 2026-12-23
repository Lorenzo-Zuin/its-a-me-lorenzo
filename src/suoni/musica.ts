/**
 * La musica di sottofondo: quattro brani registrati, uno dopo l'altro (src/data/brani.ts). Parte solo dopo un clic, come chiedono
 * i browser, e solo allora il brano viene chiesto: suona mentre arriva.
 */
import { brani } from '@/data/brani';

/** Quanto è forte la musica; quanto dura la dissolvenza quando si cambia brano, in secondi. */
const FORTE = 0.7, CAMBIO = 0.25;

let ctx: AudioContext | null = null, lettore: HTMLAudioElement, volume: GainNode, ascolto: AnalyserNode;
let accesa = false, zitta = false, attesa = false, guasto = false, quale = 0, caricato = -1, richiesta = 0, interi = false;
let campioni = new Uint8Array(new ArrayBuffer(0));

export interface Musica { accesa: boolean; attesa: boolean; guasto: boolean; brano: string }
const avvisa = () => window.dispatchEvent(new CustomEvent<Musica>('musica', { detail: { accesa, attesa, guasto, brano: brani[quale]!.id } }));
export const suona = () => accesa;

const indirizzo = (i: number) => `/musica/${brani[i]!.id}.mp3`;
/** Il brano scaricato per intero: Safari non suona un file se chi lo serve non sa darne una parte sola. */
let ultimo = '';
const scarica = async (i: number) => {
  const r = await fetch(indirizzo(i)); if (!r.ok) throw new Error(`musica: ${r.status}`);
  const b = await r.blob(); URL.revokeObjectURL(ultimo); return (ultimo = URL.createObjectURL(b));
};

/** Un istante di silenzio: Safari lascia suonare solo un lettore partito dentro il clic, e il brano arriva dopo. */
function silenzio() {
  const n = 800, d = new DataView(new ArrayBuffer(44 + n)), scrivi = (o: number, s: string) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  scrivi(0, 'RIFF'); d.setUint32(4, 36 + n, true); scrivi(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); scrivi(36, 'data'); d.setUint32(40, n, true);
  for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }));
}

function prepara(): AudioContext {
  if (ctx) return ctx;
  const c = (ctx = new AudioContext());
  volume = new GainNode(c, { gain: 0 });
  ascolto = new AnalyserNode(c, { fftSize: 512, smoothingTimeConstant: 0.55 });
  campioni = new Uint8Array(ascolto.frequencyBinCount);
  lettore = new Audio(silenzio());
  c.createMediaElementSource(lettore).connect(volume).connect(ascolto).connect(c.destination);
  lettore.addEventListener('ended', () => { if (accesa && caricato === quale) void metti((quale + 1) % brani.length); });
  caricaSuoni(c);
  return c;
}

const porta = (v: number, tempo: number) => volume.gain.setTargetAtTime(v, ctx!.currentTime, tempo);
const dorme = (s: number) => new Promise((r) => window.setTimeout(r, s * 1000));

/** Mette un brano sul lettore, appena c'è. Se nel frattempo ne viene chiesto un altro, o tutto si spegne, lascia perdere. */
async function metti(i: number) {
  const mia = ++richiesta, cambia = caricato >= 0 && caricato !== i && !lettore.paused; quale = i; guasto = false; attesa = caricato !== i; avvisa();
  if (cambia) porta(0, CAMBIO / 3);
  try {
    if (cambia) await dorme(CAMBIO);
    if (mia !== richiesta) return;
    if (caricato !== i) {
      const url = interi ? await scarica(i) : indirizzo(i); if (mia !== richiesta) return;
      lettore.src = url; caricato = i;
    }
    if (document.hidden) { attesa = false; return avvisa(); } // riparte al ritorno sulla pagina
    try { await lettore.play(); } catch (e) {
      if (mia !== richiesta || interi || (e as Error).name !== 'NotSupportedError') throw e;
      const url = await scarica(i); if (mia !== richiesta) return;
      interi = true; lettore.src = url; await lettore.play();
    }
    if (mia !== richiesta) return;
    attesa = false; avvisa(); if (!zitta) porta(FORTE, 0.3);
  } catch (e) {
    if (mia !== richiesta) return;
    console.warn(e); caricato = -1; accesa = attesa = false; guasto = true; avvisa(); lettore.pause();
  }
}

/** Accende la musica; con un nome, quel brano. Va chiamata dentro il clic. */
export function accendi(nome?: string) {
  const c = prepara(), i = nome ? brani.findIndex((b) => b.id === nome) : quale; if (i < 0 || (accesa && i === quale)) return;
  accesa = true; void c.resume();
  if (caricato < 0) void lettore.play().catch(() => {}); // il silenzio, che sblocca il lettore
  void metti(i);
}

export function spegni() {
  if (!accesa) return;
  accesa = attesa = false; const mia = ++richiesta; avvisa();
  porta(0, 0.12);
  window.setTimeout(() => { if (mia === richiesta) { lettore.pause(); void ctx?.suspend(); } }, 700);
}

export const alterna = () => (accesa ? spegni() : accendi());

/** Quando suona la batteria la musica si abbassa, poi torna. */
export function faiSpazio(si: boolean) {
  zitta = si;
  if (accesa && ctx) porta(si ? 0 : FORTE, si ? 0.12 : 0.8);
}

/** Quanto spingono i bassi adesso, da 0 a 1: serve ai coni della cassa. */
export function livello(): number {
  if (!accesa || attesa || !ctx) return 0;
  ascolto.getByteFrequencyData(campioni);
  return ((campioni[1]! + campioni[2]!) / 510) ** 2; // fra 50 e 210 Hz circa; al quadrato, così i colpi staccano dal resto
}

/** I suoni degli oggetti: registrazioni brevi in `public/suoni`, una per voce, più la lampada e il logo. */
const SUONI = ['bucklet', 'docs', 'zenit', 'napkin', 'plugin', 'chi-sono', 'giappone', 'lego', 'batteria', 'musica', 'contatti', 'lampada', 'logo',
  'click', 'dado', 'coccio', 'versa', 'sorso', 'acqua', 'stacca', 'pomodoro', 'atterra', 'oro', 'crepa', 'vetro', 'decollo', 'schianto'];
const suoni = new Map<string, AudioBuffer>();
const caricaSuoni = (c: AudioContext) => SUONI.forEach(async (n) => {
  try { const r = await fetch(`/suoni/${n}.mp3`); if (r.ok) suoni.set(n, await c.decodeAudioData(await r.arrayBuffer())); } catch (e) { console.warn(e); } // senza il suo suono l'oggetto è muto
});

/** Gli oggetti che usano il suono di un altro: acqua per la papera, vetro per la bottiglia. */
const PRESTATI: Record<string, string> = { seasick: 'acqua', laguna: 'giappone' };
/** Il suono di un oggetto toccato: `alto` lo rende più acuto o più grave, `forte` è il volume. Tace se la musica è spenta. */
export function tocca(nome: string, alto = 1, forte = 1) {
  const b = suoni.get(PRESTATI[nome] ?? nome); if (!b || !ctx || !accesa || ctx.state !== 'running') return;
  const s = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: alto * (0.97 + Math.random() * 0.06) }); // mai due volte identico
  s.connect(new GainNode(ctx, { gain: forte })).connect(ctx.destination); s.start();
}

document.addEventListener('visibilitychange', () => {
  if (!ctx || !accesa) return;
  if (document.hidden) { lettore.pause(); void ctx.suspend(); } else { void ctx.resume(); void metti(quale); }
});
