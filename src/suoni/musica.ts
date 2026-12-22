/**
 * La musica di sottofondo, generata nel browser: nessun file audio. Un tappeto di tre voci su quattro accordi lenti, un
 * basso e qualche nota sparsa della stessa scala. Parte solo dopo un clic, come chiedono i browser.
 */
const ACCORDI = [
  [146.83, 220.0, 369.99], // re maggiore
  [123.47, 184.99, 293.66], // si minore
  [98.0, 146.83, 246.94], // sol maggiore
  [110.0, 164.81, 277.18], // la maggiore
] as const;
const NOTE = [293.66, 369.99, 440, 493.88, 587.33, 739.99]; // le note comuni ai quattro accordi
const DURATA = 8; // secondi per accordo

let ctx: AudioContext | null = null;
let volume: GainNode, filtro: BiquadFilterNode, eco: GainNode, sala: GainNode, ascolto: AnalyserNode, fine: AnalyserNode;
let voci: { osc: OscillatorNode[]; gain: GainNode }[] = [];
let accesa = false, zitta = false, passo = 0, prossimo = 0, notaA = 0, orologio = 0;
let campioni = new Uint8Array(new ArrayBuffer(0));

const avvisa = () => window.dispatchEvent(new CustomEvent('musica', { detail: accesa }));
export const suona = () => accesa;

function prepara(): AudioContext {
  if (ctx) return ctx;
  const c = (ctx = new AudioContext());
  volume = new GainNode(c, { gain: 0 });
  filtro = new BiquadFilterNode(c, { type: 'lowpass', frequency: 950, Q: 0.6 });
  ascolto = new AnalyserNode(c, { fftSize: 128, smoothingTimeConstant: 0.75 });
  campioni = new Uint8Array(ascolto.frequencyBinCount);
  fine = new AnalyserNode(c, { fftSize: 2048, smoothingTimeConstant: 0.7, minDecibels: -78, maxDecibels: -24 });

  // La sala: un riverbero fatto di rumore che si spegne in tre secondi.
  const lungo = c.sampleRate * 3, impulso = c.createBuffer(2, lungo, c.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = impulso.getChannelData(k);
    for (let i = 0; i < lungo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / lungo, 3.2);
  }
  sala = new GainNode(c, { gain: 0.5 });
  const ritardo = new DelayNode(c, { delayTime: 0.42, maxDelayTime: 1 });
  eco = new GainNode(c, { gain: 0.26 });
  const riverbero = new ConvolverNode(c, { buffer: impulso });
  filtro.connect(volume);
  filtro.connect(ritardo).connect(eco).connect(ritardo);
  eco.connect(volume);
  filtro.connect(riverbero).connect(sala).connect(volume);
  volume.connect(ascolto).connect(c.destination);
  volume.connect(fine);

  voci = ACCORDI[0].map((f, i) => {
    const gain = new GainNode(c, { gain: i ? 0.075 : 0.12 }); // la più bassa è anche il basso
    const osc = [-4, 5].map((detune) => {
      const o = new OscillatorNode(c, { type: i ? 'sine' : 'triangle', frequency: f, detune });
      o.connect(gain); o.start();
      return o;
    });
    // Ogni voce respira con un tempo suo, così l'accordo non sta mai fermo.
    const lento = new OscillatorNode(c, { frequency: 0.07 + i * 0.03 }), quanto = new GainNode(c, { gain: 0.035 });
    lento.connect(quanto).connect(gain.gain); lento.start();
    gain.connect(filtro);
    return { osc, gain };
  });
  return c;
}

function nota(f: number, t: number, forza: number) {
  const c = ctx!, g = new GainNode(c, { gain: 0 });
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(forza, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  g.connect(filtro);
  for (const [m, q] of [[1, 1], [2, 0.22]] as const) {
    const o = new OscillatorNode(c, { frequency: f * m }), v = new GainNode(c, { gain: q });
    o.connect(v).connect(g); o.start(t); o.stop(t + 2.3);
  }
}

function programma() {
  const t = ctx!.currentTime;
  if (t >= prossimo) {
    passo = (passo + 1) % ACCORDI.length;
    voci.forEach((v, i) => v.osc.forEach((o) => o.frequency.setTargetAtTime(ACCORDI[passo]![i]!, t, 0.9)));
    prossimo = t + DURATA;
  }
  if (t >= notaA) {
    nota(NOTE[Math.floor(Math.random() * NOTE.length)]!, t + 0.02, 0.05 + Math.random() * 0.06);
    notaA = t + 0.7 + Math.random() * 2.2;
  }
}

const porta = (v: number, tempo: number) => volume.gain.setTargetAtTime(v, ctx!.currentTime, tempo);

export async function accendi() {
  const c = prepara();
  accesa = true;
  avvisa();
  await c.resume();
  if (!accesa) return;
  if (!zitta) porta(0.85, 0.7);
  prossimo = c.currentTime + DURATA; notaA = c.currentTime + 0.6;
  window.clearInterval(orologio);
  orologio = window.setInterval(programma, 120);
}

export function spegni() {
  if (!accesa) return;
  accesa = false;
  avvisa();
  window.clearInterval(orologio);
  porta(0, 0.25);
  window.setTimeout(() => { if (!accesa) void ctx?.suspend(); }, 1400);
}

export const alterna = () => (accesa ? spegni() : void accendi());

/** Quando suona la batteria la musica si abbassa, poi torna. */
export function faiSpazio(si: boolean) {
  zitta = si;
  if (accesa && ctx) porta(si ? 0 : 0.85, si ? 0.12 : 0.8);
}

/** Ogni progetto cambia il suono: più aperto, con più eco, un'ottava sopra, con più sala. */
export function colora(nome: string) {
  if (!ctx || !accesa) return;
  const t = ctx.currentTime;
  const [apre, ripete, ambiente, ottava] = ({
    bucklet: [2600, 0.26, 0.5, 1], docs: [1500, 0.5, 0.5, 1], zenit: [1200, 0.3, 1, 2], plugin: [3200, 0.4, 0.4, 1], coperta: [420, 0.3, 0.7, 1],
  } as Record<string, number[]>)[nome] ?? [950, 0.26, 0.5, 1];
  filtro.frequency.setTargetAtTime(apre!, t, 0.5);
  eco.gain.setTargetAtTime(ripete!, t, 0.4);
  sala.gain.setTargetAtTime(ambiente!, t, 0.4);
  voci.forEach((v, i) => { if (i) v.osc.forEach((o) => o.frequency.setTargetAtTime(ACCORDI[passo]![i]! * ottava!, t, 0.5)); });
}

/** Quanto suona adesso, da 0 a 1: serve a ciò che si muove a tempo. */
export function livello(): number {
  if (!accesa || !ctx) return 0;
  ascolto.getByteFrequencyData(campioni);
  let s = 0;
  for (let i = 0; i < 12; i++) s += campioni[i]!;
  return s / (12 * 255);
}

/** Otto bande da 90 a 1500 Hz, da 0 a 1: le spie dello stereo sulla scrivania. */
const spettro = new Uint8Array(1024), BANDE = Array.from({ length: 9 }, (_, i) => 90 * (1500 / 90) ** (i / 8));
export function bande(): number[] {
  if (!accesa || !ctx) return [];
  fine.getByteFrequencyData(spettro);
  const passoHz = ctx.sampleRate / 2048;
  return BANDE.slice(0, 8).map((da, i) => {
    let m = 0;
    for (let k = Math.floor(da / passoHz); k <= Math.ceil(BANDE[i + 1]! / passoHz); k++) m = Math.max(m, spettro[k]!);
    return m / 255;
  });
}

/** Un colpo secco e breve: carta girata, tasto premuto. Tace se la musica è spenta. */
export function tac(alto = 1) {
  if (!ctx || !accesa || ctx.state !== 'running') return;
  const t = ctx.currentTime, g = new GainNode(ctx, { gain: 0 }), o = new OscillatorNode(ctx, { type: 'triangle', frequency: 1700 * alto });
  o.frequency.exponentialRampToValueAtTime(520 * alto, t + 0.06);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.1);
}

document.addEventListener('visibilitychange', () => {
  if (!ctx || !accesa) return;
  if (document.hidden) void ctx.suspend(); else void ctx.resume();
});
