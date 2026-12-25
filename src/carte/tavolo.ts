/** Il tavolo: dice qual è la sezione corrente, muove le carte con delle molle, le fa volare fra la mano e il loro posto, sposta la luce sulle lamine. */
import { tocca } from '@/suoni/musica';
import './parola';

const radice = document.documentElement, sezioni = [...document.querySelectorAll<HTMLElement>('[data-scena]')], mano = document.querySelector<HTMLElement>('[data-mano]')!;
const calmo = matchMedia('(prefers-reduced-motion: reduce)'), larga = matchMedia('(min-width: 1000px) and (min-height: 640px)');
const imposta = () => radice.classList.toggle('anima', !calmo.matches);
imposta(); calmo.addEventListener('change', imposta);

/* Le molle ------------------------------------------------------------------------------------------------------------- */

/** x è il valore, v la velocità, a il punto d'arrivo. */
interface Molla { x: number; v: number; a: number }
const molla = (x = 0): Molla => ({ x, v: 0, a: x });
const PASSO = 1 / 120;
/** Fa avanzare la molla; risponde vero finché si muove. */
const avanza = (m: Molla, tira: number, frena: number, dt: number) => {
  for (let t = dt; t > 0; t -= PASSO) { const d = Math.min(PASSO, t); m.v += ((m.a - m.x) * tira - m.v * frena) * d; m.x += m.v * d; }
  if (Math.abs(m.a - m.x) < 0.02 && Math.abs(m.v) < 0.2) { m.x = m.a; m.v = 0; return false; }
  return true;
};
const fra = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Un solo ciclo di fotogrammi, acceso finché qualcosa si muove. */
const attivi = new Set<(dt: number) => boolean>(); let fotogramma = 0, ultimo = 0;
const ciclo = (ora: number) => {
  const dt = Math.min(0.05, (ora - ultimo) / 1000); ultimo = ora;
  for (const f of attivi) if (!f(dt)) attivi.delete(f);
  fotogramma = attivi.size ? requestAnimationFrame(ciclo) : 0;
};
const muovi = (f: (dt: number) => boolean) => { attivi.add(f); if (!fotogramma) { ultimo = performance.now(); fotogramma = requestAnimationFrame(ciclo); } };

/* Le carte ------------------------------------------------------------------------------------------------------------- */

interface Viva { inclina(ry: number, rx: number, lx: number, ly: number): void; riposa(): void; accenna(): void; dritta(): boolean }
const vive = new Map<HTMLElement, Viva>();

/** Una carta che si inclina; se è un bottone si gira anche, con un clic, dalla tastiera o prendendola e trascinandola. */
function viva(el: HTMLElement): Viva {
  const sta = el.querySelector<HTMLElement>('.inclina')!, gira = el.querySelector<HTMLElement>('.girevole')!, ombra = el.querySelector<HTMLElement>('.ombra'), girabile = el instanceof HTMLButtonElement;
  const rx = molla(), ry = molla(), giro = molla(), lx = molla(38), ly = molla(62); let sola = true, presa: { id: number; x: number; giro: number; mossa: boolean } | null = null, mangia = false;
  const luce = () => Number(getComputedStyle(el).getPropertyValue('--luce')) || 38;
  const disegna = () => {
    const a = (giro.x * Math.PI) / 180, su = Math.abs(Math.sin(a)), st = el.style;
    sta.style.transform = `translateZ(${(su * 70).toFixed(1)}px) rotateX(${rx.x.toFixed(2)}deg) rotateY(${ry.x.toFixed(2)}deg)`;
    if (!girabile) return;
    gira.style.transform = `rotateY(${giro.x.toFixed(2)}deg)`;
    // Mentre la carta gira la luce attraversa la lamina, e l'ombra si stringe con lei.
    st.setProperty('--lx', fra(lx.x + Math.sin(a) * 60, 0, 100).toFixed(1)); st.setProperty('--ly', fra(ly.x, 0, 100).toFixed(1));
    if (ombra) { ombra.style.transform = `translateY(${(su * 26).toFixed(1)}px) scaleX(${(0.12 + 0.88 * Math.abs(Math.cos(a))).toFixed(3)})`; ombra.style.opacity = (1 - su * 0.35).toFixed(2); }
    const giri = ((giro.x % 360) + 360) % 360, lato = giri === 0 ? '' : giri === 180 ? 'retro' : 'due';
    if ((el.dataset.lato ?? '') !== lato) if (lato) el.dataset.lato = lato; else delete el.dataset.lato;
  };
  const passo = (dt: number) => {
    let vive = false; const tira = presa?.mossa ? 420 : 95, frena = presa?.mossa ? 34 : 13;
    for (const m of [rx, ry]) vive = avanza(m, 150, 15, dt) || vive;
    vive = avanza(giro, tira, frena, dt) || vive;
    for (const m of [lx, ly]) vive = avanza(m, 110, 17, dt) || vive;
    disegna();
    if (!vive && sola && !presa) { el.style.removeProperty('--lx'); el.style.removeProperty('--ly'); } // la luce torna allo scorrimento
    return vive;
  };
  const parti = () => { if (calmo.matches) { for (const m of [rx, ry, giro, lx, ly]) { m.x = m.a; m.v = 0; } disegna(); if (sola) { el.style.removeProperty('--lx'); el.style.removeProperty('--ly'); } } else muovi(passo); };
  const attacca = () => { if (sola) { lx.x = luce(); ly.x = 100 - lx.x; sola = false; } };
  const posa = (gradi: number) => {
    const dietro = Math.round(gradi / 180) % 2 !== 0; giro.a = gradi; parti();
    if (el.getAttribute('aria-pressed') !== String(dietro)) { el.setAttribute('aria-pressed', String(dietro)); tocca('plugin', dietro ? 0.92 : 1.05); }
  };

  const io: Viva = {
    inclina(y, x, a, b) { attacca(); if (!calmo.matches) { ry.a = y; rx.a = x; } lx.a = a; ly.a = b; parti(); },
    riposa() { if (sola) return; rx.a = ry.a = 0; lx.a = luce(); ly.a = 100 - lx.a; sola = true; parti(); },
    /** Un piccolo colpo di lato quando la carta arriva: mostra che si può girare. */
    accenna() { if (!calmo.matches && !giro.x) { giro.v = -210; parti(); } },
    dritta: () => giro.x === 0,
  };
  const segui = (e: PointerEvent) => {
    const r = el.getBoundingClientRect(), x = fra((e.clientX - r.left) / r.width, 0, 1), y = fra((e.clientY - r.top) / r.height, 0, 1);
    if (presa && e.pointerId === presa.id && girabile && !calmo.matches) {
      const d = e.clientX - presa.x;
      if (!presa.mossa && Math.abs(d) > 7) { presa.mossa = true; presa.x = e.clientX; el.setPointerCapture(e.pointerId); el.dataset.presa = ''; }
      if (presa.mossa) { giro.a = presa.giro + ((e.clientX - presa.x) / el.offsetWidth) * 165; io.inclina(0, (0.5 - y) * 14, lx.a, ly.a); return; }
    }
    if (e.pointerType !== 'touch') io.inclina((x - 0.5) * 26, (0.5 - y) * 20, x * 100, y * 100);
  };
  const lascia = (e: PointerEvent) => {
    if (!presa || e.pointerId !== presa.id) return;
    const { mossa, giro: da } = presa; presa = null; delete el.dataset.presa; if (!mossa) return;
    mangia = e.type === 'pointerup'; window.setTimeout(() => { mangia = false; }, 0);
    // Bastano un quarto di giro o un colpo veloce: la carta finisce il giro da sola.
    const d = giro.a - da, spinta = d + giro.v * 0.12; posa(e.type === 'pointerup' && Math.abs(spinta) > 48 ? da + Math.sign(spinta) * 180 * Math.max(1, Math.round(Math.abs(d) / 180)) : da);
    if (e.pointerType === 'touch') io.riposa();
  };
  el.addEventListener('pointermove', segui);
  el.addEventListener('pointerleave', () => { if (!presa) io.riposa(); });
  if (girabile) {
    el.addEventListener('pointerdown', (e) => { if (e.button === 0) presa = { id: e.pointerId, x: e.clientX, giro: Math.round(giro.a / 180) * 180, mossa: false }; });
    for (const ev of ['pointerup', 'pointercancel'] as const) el.addEventListener(ev, lascia);
    el.addEventListener('click', (e) => {
      if (mangia) { mangia = false; return; }
      const r = el.getBoundingClientRect(), verso = e.detail && e.clientX < r.left + r.width / 2 ? -180 : 180; posa(Math.round(giro.a / 180) * 180 + verso);
    });
  }
  return io;
}
for (const el of document.querySelectorAll<HTMLElement>('[data-carta]')) if (!el.closest('[data-mano]')) vive.set(el, viva(el));

/** Nel ventaglio la luce è una sola: segue il puntatore e tutte le lamine rispondono insieme. */
const ventagli = [...document.querySelectorAll<HTMLElement>('[data-ventaglio]')].map((el) => {
  const x = molla(38), y = molla(62), passo = (dt: number) => { const a = avanza(x, 60, 14, dt), b = avanza(y, 60, 14, dt); el.style.setProperty('--lx', x.x.toFixed(1)); el.style.setProperty('--ly', y.x.toFixed(1)); return a || b; };
  const punta = (a: number, b: number) => { x.a = a; y.a = b; if (calmo.matches) { x.x = a; y.x = b; } muovi(passo); };
  el.closest('[data-scena]')!.addEventListener('pointermove', (e) => { const p = e as PointerEvent; if (p.pointerType !== 'touch') punta((p.clientX / innerWidth) * 100, (p.clientY / innerHeight) * 100); });
  return { el, punta };
});

/** Sul telefono la carta si guarda come una vera: inclinandolo. Dove il browser vuole un permesso (iPhone) i dati non arrivano, e resta la luce dello scorrimento. */
if (matchMedia('(hover: none)').matches) {
  let g0: number | null = null, b0 = 0;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null || calmo.matches || !corrente) return;
    if (g0 == null) { g0 = e.gamma; b0 = e.beta; }
    const g = fra(e.gamma - g0, -30, 30), b = fra(e.beta - b0, -30, 30); g0 += g * 0.015; b0 += b * 0.015; // il punto di riposo segue piano la mano
    const x = fra(50 + g * 2.6, 0, 100), y = fra(50 + b * 2.6, 0, 100), v = ventagli.find((q) => corrente!.contains(q.el)), c = corrente.querySelector<HTMLElement>('.posto [data-carta]');
    if (v) { if (Math.abs(x - 50) + Math.abs(y - 50) > 1.5) v.punta(x, y); } else if (c) vive.get(c)?.inclina(g * 0.7, b * -0.6, x, y);
  });
}

/* Il volo ---------------------------------------------------------------------------------------------------------------- */

const inMano = (nome: string) => mano.querySelector<HTMLElement>(`[data-carta="${nome}"]`), alPosto = (s: HTMLElement) => s.querySelector<HTMLElement>('.posto .volo');
/** Una molla che parte da ferma, da 0 a 1 nel tempo di un volo. */
const arriva = (t: number, frena: number, oscilla: number) => 1 - Math.exp(-frena * t) * (Math.cos(oscilla * t) + (frena / oscilla) * Math.sin(oscilla * t));

/** Il volo di una carta dalla mano in basso al suo posto, con un giro completo. La misura si prende una volta, alla partenza. */
function vola(s: HTMLElement) {
  const el = alPosto(s), da = inMano(s.dataset.scena!); if (!el || !da || calmo.matches || !larga.matches) return;
  const carta = el.closest<HTMLElement>('[data-carta]')!, posto = el.closest<HTMLElement>('.posto')!, a = posto.getBoundingClientRect(), b = da.getBoundingClientRect(); if (!b.width) return;
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, k = b.width / a.width, giri = x > 0 ? 360 : -360;
  for (const v of [...el.getAnimations(), ...posto.getAnimations(), ...da.getAnimations()]) if (v.id === 'volo') v.cancel();
  const quadro = (p: number, q: number, storta: number) => `translate3d(${(x * (1 - p)).toFixed(1)}px, ${(y * (1 - q)).toFixed(1)}px, 0) rotateZ(${storta.toFixed(1)}deg) scale(${(k + (1 - k) * p).toFixed(3)}) rotateY(${(giri * (1 - p)).toFixed(1)}deg)`;
  // Sale più in fretta di quanto si sposti: la strada è un arco, e all'arrivo la carta supera appena il posto e torna.
  const passi = Array.from({ length: 49 }, (_, i) => { const t = i / 48, p = arriva(t, 7.6, 6.6); return { transform: quadro(p, arriva(t, 9.5, 6), Math.sign(x) * 13 * Math.sin(Math.PI * fra(p, 0, 1))) }; });
  passi[48] = { transform: 'none' };
  const v = el.animate(passi, { duration: 1150, id: 'volo' }), dritta = vive.get(carta)?.dritta() ?? true; if (dritta) carta.dataset.lato = 'due';
  carta.querySelector('.ombra')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, {}], { duration: 1150 });
  // Appena arrivata la carta passa sotto la luce, una volta.
  posto.animate([{ '--luce': 100 }, { '--luce': -6, offset: 0.62 }, {}], { duration: 1500, delay: 260, easing: 'ease-in-out', id: 'volo' });
  void v.finished.then(() => { if (vive.get(carta)?.dritta()) delete carta.dataset.lato; if (s === corrente && !toccata) vive.get(carta)?.accenna(); }, () => {});
}
/**
 * Il ritorno. Vola la carta della mano, non quella grande: la mano è ferma sullo schermo, mentre la carta grande scorre via con la sua sezione.
 * Parte da dove la carta grande si trova in quel momento, anche a metà del volo di andata, e finisce nel suo posto a qualunque velocità di scorrimento.
 */
function torna(s: HTMLElement) {
  const el = alPosto(s), a = inMano(s.dataset.scena!); if (!el || !a || calmo.matches || !larga.matches) return;
  const carta = el.closest<HTMLElement>('[data-carta]')!, posto = el.closest<HTMLElement>('.posto')!, da = el.getBoundingClientRect();
  for (const v of [...el.getAnimations(), ...posto.getAnimations(), ...a.getAnimations()]) if (v.id === 'volo') v.cancel();
  if (vive.get(carta)?.dritta()) delete carta.dataset.lato;
  const b = a.getBoundingClientRect(); if (!b.height) return;
  const x = da.left + da.width / 2 - b.left - b.width / 2, y = da.top + da.height / 2 - b.top - b.height / 2;
  a.animate([{ translate: `${x.toFixed(1)}px ${y.toFixed(1)}px`, scale: (da.height / b.height).toFixed(3), rotate: '0deg' }, {}], { duration: 460, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', id: 'volo' });
}
/** Dopo che una carta è stata girata una volta, l'accenno non serve più. */
let toccata = false;
for (const b of document.querySelectorAll('button[data-carta]')) b.addEventListener('pointerdown', () => { toccata = true; }, { once: true });

/* Le scene --------------------------------------------------------------------------------------------------------------- */

let corrente: HTMLElement | null = null;
/** Dopo un clic su un collegamento le sezioni di passaggio non contano: si arriva dritti alla meta. */
let meta: HTMLElement | null = null, scade = 0;
function scena(s: HTMLElement) {
  if (s === corrente) return;
  if (meta && s !== meta && performance.now() < scade) return;
  meta = null;
  const prima = corrente; corrente = s;
  s.classList.add('vista', 'corrente');
  const nome = s.dataset.scena!, aperta = 'conMano' in s.dataset;
  if (prima) { if ('conMano' in prima.dataset) torna(prima); prima.classList.remove('corrente'); }
  radice.toggleAttribute('data-mano-aperta', aperta); mano.inert = !aperta;
  for (const a of mano.querySelectorAll('a')) if (a.dataset.carta === nome) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  if (aperta) vola(s);
}
const guarda = () => { const s = sezioni.filter((x) => x.getBoundingClientRect().top <= innerHeight / 2 + 1).at(-1) ?? sezioni[0]!; scena(s); };
// La scena è la sezione che attraversa la metà dello schermo. Con `root: document` il margine vale anche dentro la cornice di un altro sito.
const occhio = new IntersectionObserver((v) => { for (const x of v) if (x.isIntersecting) scena(x.target as HTMLElement); }, { root: document, rootMargin: '-50% 0px -50% 0px' });
sezioni.forEach((s) => occhio.observe(s));
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) a.addEventListener('click', (e) => {
  const s = sezioni.find((x) => x.id === a.hash.slice(1)); if (!s || e.metaKey || e.ctrlKey || e.shiftKey) return;
  meta = s; scade = performance.now() + 2500; window.setTimeout(guarda, 2600);
});
for (const ev of ['wheel', 'touchmove'] as const) window.addEventListener(ev, () => { if (meta) { meta = null; guarda(); } }, { passive: true });
