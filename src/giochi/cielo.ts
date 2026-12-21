import { PIANETI, longitudine, elongazione, nomeFase } from './astri';

const NS = 'http://www.w3.org/2000/svg';
const GIORNO = 86_400_000;
// Le distanze vere non starebbero in una figura: le orbite sono a passo costante, gli angoli sono quelli reali.
const orbita = (i: number) => 38 + i * 27;

export default function cielo(el: HTMLElement) {
  const svg = el.querySelector<SVGSVGElement>('[data-orbite]')!;
  const campo = el.querySelector<HTMLInputElement>('#giorno')!, scorri = el.querySelector<HTMLInputElement>('#scorri')!;
  const testoLuna = el.querySelector<HTMLElement>('[data-luna]')!, luce = el.querySelector<SVGPathElement>('[data-luna-luce]')!;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nodo = <K extends keyof SVGElementTagNameMap>(tipo: K, attributi: Record<string, string | number>, padre: Element = svg) => {
    const n = document.createElementNS(NS, tipo);
    for (const [k, v] of Object.entries(attributi)) n.setAttribute(k, String(v));
    padre.append(n);
    return n;
  };

  const corpi = PIANETI.map((p, i) => {
    const r = orbita(i);
    nodo('circle', { r, class: 'orbita' });
    const arco = (28 / r) * (i < 4 ? 1 : 1.4); // la scia indica il verso del moto
    const scia = nodo('path', { class: 'scia', stroke: p.colore, d: `M${r} 0A${r} ${r} 0 0 1 ${r * Math.cos(arco)} ${r * Math.sin(arco)}` });
    const g = nodo('g', {});
    nodo('circle', { r: p.raggio, fill: p.colore }, g);
    if (p.nome === 'Saturno') nodo('ellipse', { rx: 16, ry: 5, fill: 'none', stroke: p.colore, 'stroke-width': 2, transform: 'rotate(-18)' }, g);
    const nome = nodo('text', { y: -p.raggio - 6 }, g);
    nome.textContent = p.nome;
    return { p, r, g, scia };
  });
  nodo('circle', { r: 13, fill: '#ffd23f' });

  const disegna = (ms: number) => {
    const d = new Date(ms);
    for (const { p, r, g, scia } of corpi) {
      const a = longitudine(p.el, d);
      g.setAttribute('transform', `translate(${(r * Math.cos(a)).toFixed(2)} ${(-r * Math.sin(a)).toFixed(2)})`);
      scia.setAttribute('transform', `rotate(${((-a * 180) / Math.PI).toFixed(2)})`);
    }
  };

  const formato = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const descrivi = (ms: number) => {
    const g = elongazione(new Date(ms)), k = (1 - Math.cos((g * Math.PI) / 180)) / 2;
    testoLuna.textContent = `${formato.format(ms)}: Luna ${nomeFase(g)}, illuminata al ${Math.round(k * 100)} %.`;
    // Il terminatore è mezza ellisse: la parte chiara sta a destra quando la Luna cresce (visto da nord).
    const x = 18 * Math.cos((g * Math.PI) / 180), cresce = g < 180;
    luce.setAttribute('d', `M0 -18A18 18 0 0 ${cresce ? 1 : 0} 0 18A${Math.abs(x).toFixed(2)} 18 0 0 ${(x > 0) === cresce ? 0 : 1} 0 -18`);
  };

  let base = Date.parse(`${campo.value}T12:00:00Z`), ora = base, viaggio = 0;
  const vai = (a: number, subito: boolean) => {
    cancelAnimationFrame(viaggio);
    descrivi(a);
    if (subito || calmo) { ora = a; disegna(ora); return; }
    // I pianeti percorrono davvero il tempo che separa le due date; i viaggi lunghi partono dagli ultimi anni.
    const da = Math.abs(a - ora) > 4 * 365 * GIORNO ? a - Math.sign(a - ora) * 4 * 365 * GIORNO : ora, t0 = performance.now();
    const passo = (t: number) => {
      const q = Math.min(1, (t - t0) / 1500), e = 1 - Math.pow(1 - q, 4);
      ora = da + (a - da) * e;
      disegna(ora);
      if (q < 1) viaggio = requestAnimationFrame(passo);
    };
    viaggio = requestAnimationFrame(passo);
  };

  const min = Date.parse(`${campo.min}T12:00:00Z`), max = Date.parse(`${campo.max}T12:00:00Z`);
  campo.addEventListener('change', () => {
    const d = Date.parse(`${campo.value}T12:00:00Z`);
    if (Number.isNaN(d)) return;
    base = Math.min(max, Math.max(min, d));
    scorri.value = '0';
    vai(base, false);
  });
  scorri.addEventListener('input', () => {
    const d = Math.min(max, Math.max(min, base + Number(scorri.value) * GIORNO));
    campo.value = new Date(d).toISOString().slice(0, 10);
    vai(d, true);
  });
  // Il valore scritto nella pagina è il giorno della pubblicazione: qui diventa oggi.
  const oggi = new Date();
  campo.value = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}-${String(oggi.getDate()).padStart(2, '0')}`;
  base = Date.parse(`${campo.value}T12:00:00Z`);
  ora = base - 500 * GIORNO;
  disegna(ora);
  descrivi(base);
  const arrivo = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) { arrivo.disconnect(); vai(base, false); } }, { threshold: 0.35 });
  arrivo.observe(svg);
}
