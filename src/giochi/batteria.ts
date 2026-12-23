import { faiSpazio } from '../suoni/musica';
import { dice } from '../testi/lingua';
import { trovato } from '../officina/segreti';

const t_ = dice(document.documentElement.lang);

/** Una batteria di otto colpi. I suoni sono sintetizzati, il tempo lo tiene l'orologio audio e non quello della pagina. */
export default function batteria(el: HTMLElement) {
  const voci = Object.fromEntries([...el.querySelectorAll<HTMLElement>('[data-voce]')].map((v) => [v.dataset.voce!, [...v.querySelectorAll('button')]]));
  const suona = el.querySelector<HTMLButtonElement>('[data-suona]')!, tempo = el.querySelector<HTMLInputElement>('[data-tempo]')!;
  const battiti = el.querySelector<HTMLElement>('[data-battiti]')!;
  let ctx: AudioContext | null = null, uscita: AudioNode, fruscio: AudioBuffer;
  let acceso = false, giri = 0, colpo = 0, prossimo = 0, orologio = 0, disegno = 0;
  let coda: { colpo: number; quando: number }[] = [];

  const prepara = () => {
    if (ctx) return ctx;
    ctx = new AudioContext();
    const c = ctx.createDynamicsCompressor(), g = ctx.createGain();
    g.gain.value = 0.8;
    c.connect(g).connect(ctx.destination);
    uscita = c;
    fruscio = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = fruscio.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  };
  const volume = (t: number, da: number, durata: number) => {
    const g = ctx!.createGain();
    g.gain.setValueAtTime(da, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + durata);
    g.connect(uscita);
    return g;
  };
  const tono = (t: number, da: number, a: number, durata: number, forza: number, tipo: OscillatorType = 'sine') => {
    const o = ctx!.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(da, t);
    o.frequency.exponentialRampToValueAtTime(a, t + durata * 0.6);
    o.connect(volume(t, forza, durata));
    o.start(t); o.stop(t + durata);
  };
  const rumore = (t: number, filtro: BiquadFilterType, freq: number, durata: number, forza: number) => {
    const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter();
    s.buffer = fruscio; f.type = filtro; f.frequency.value = freq;
    s.connect(f).connect(volume(t, forza, durata));
    s.start(t, Math.random() * 0.4); s.stop(t + durata);
  };
  const SUONI: Record<string, (t: number) => void> = {
    cassa: (t) => { tono(t, 150, 46, 0.34, 1); rumore(t, 'lowpass', 900, 0.02, 0.4); },
    rullante: (t) => { tono(t, 230, 160, 0.13, 0.5, 'triangle'); rumore(t, 'highpass', 1500, 0.18, 0.55); },
    piatto: (t) => rumore(t, 'highpass', 7800, 0.06, 0.32),
    tom: (t) => tono(t, 190, 92, 0.32, 0.75),
  };

  /** «Ammazza la vecchia» scritta sulla riga del rullante. Dopo un giro la batteria si ferma e le bacchette rispondono, la prima volta. */
  const domanda = () => giri > 0 && document.documentElement.classList.contains('viva') && !trovato('toc') && voci.rullante!.map((x) => (x.getAttribute('aria-pressed') === 'true' ? 'x' : '-')).join('') === 'x-xxx-x-';
  const passo = () => 60 / Number(tempo.value) / 2; // ottavi
  const programma = () => {
    while (prossimo < ctx!.currentTime + 0.12) {
      if (colpo === 0 && domanda()) { window.dispatchEvent(new CustomEvent('ritmo', { detail: { fra: prossimo - ctx!.currentTime, battito: passo() * 2 } })); ferma(); return; }
      const ora = Object.keys(voci).filter((n) => voci[n]![colpo]!.getAttribute('aria-pressed') === 'true');
      for (const n of ora) SUONI[n]!(prossimo);
      // Sulla scrivania le bacchette battono insieme al suono.
      window.dispatchEvent(new CustomEvent('colpo', { detail: { voci: ora, fra: prossimo - ctx!.currentTime } }));
      coda.push({ colpo, quando: prossimo });
      prossimo += passo();
      colpo = (colpo + 1) % 8; if (!colpo) giri++;
    }
  };
  const segna = (n: number) => { for (const b of Object.values(voci)) b.forEach((x, i) => x.classList.toggle('ora', i === n)); };
  const mostra = () => {
    let n = -1;
    while (coda.length && coda[0]!.quando <= ctx!.currentTime) n = coda.shift()!.colpo;
    if (n >= 0) segna(n);
    disegno = requestAnimationFrame(mostra);
  };

  const ferma = () => {
    acceso = false;
    window.clearInterval(orologio); cancelAnimationFrame(disegno);
    coda = []; segna(-1); faiSpazio(false);
    suona.textContent = t_('Suona', 'Play'); suona.setAttribute('aria-pressed', 'false');
  };
  const parti = async () => {
    const c = prepara();
    acceso = true; faiSpazio(true);
    suona.textContent = t_('Ferma', 'Stop'); suona.setAttribute('aria-pressed', 'true');
    await c.resume();
    if (!acceso) return;
    colpo = giri = 0; prossimo = c.currentTime + 0.06;
    orologio = window.setInterval(programma, 30);
    programma();
    mostra();
  };

  suona.addEventListener('click', () => { if (acceso) ferma(); else void parti(); });
  for (const [nome, b] of Object.entries(voci)) for (const x of b) x.addEventListener('click', () => {
    const su = x.getAttribute('aria-pressed') !== 'true';
    x.setAttribute('aria-pressed', String(su));
    if (su && !acceso) { const c = prepara(); void c.resume().then(() => SUONI[nome]!(c.currentTime + 0.01)); }
  });
  el.querySelector('[data-vuota]')!.addEventListener('click', () => { for (const b of Object.values(voci)) for (const x of b) x.setAttribute('aria-pressed', 'false'); });
  // Il rullante della scrivania, toccato a mano.
  window.addEventListener('rullante', (e) => { const c = prepara(), { fra } = (e as CustomEvent<{ fra: number }>).detail; void c.resume().then(() => SUONI.rullante!(c.currentTime + 0.005 + fra)); });
  tempo.addEventListener('input', () => { battiti.textContent = tempo.value; });
  // Fuori dallo schermo o in un'altra scheda la batteria tace.
  new IntersectionObserver((v) => { if (acceso && !v[0]!.isIntersecting) ferma(); }).observe(el);
  document.addEventListener('visibilitychange', () => { if (document.hidden && acceso) ferma(); });
}
