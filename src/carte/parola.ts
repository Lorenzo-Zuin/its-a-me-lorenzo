/**
 * La parola che cambia nella frase dell'apertura: «un'app», «un sito», «un gioco», «un plugin».
 * Quando si indica una carta del ventaglio la parola dice che cos'è quella, e aspetta. Con meno movimento resta «un progetto».
 */
const OGNI = 2200, INIZIO = 2600; // la prima cambia quando le carte si sono aperte
const apertura = document.querySelector<HTMLElement>('.apertura')!, posto = apertura.querySelector<HTMLElement>('[data-cambia]')!, parole = [...posto.children] as HTMLElement[];
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
let qui = 0, orologio = 0, ferma = false, vista = true;

const mostra = (n: number) => {
  if (n === qui) return;
  const via = parole[qui]!, ora = parole[n]!;
  for (const p of parole) delete p.dataset.via;
  // La larghezza è scritta in em, così segue il carattere quando la finestra cambia. La prima volta parte da quella che c'è.
  const em = parseFloat(getComputedStyle(posto).fontSize), larga = (p: HTMLElement) => `${(p.offsetWidth / em).toFixed(3)}em`;
  if (!posto.style.width) { posto.style.width = larga(via); void posto.offsetWidth; }
  delete via.dataset.qui; if (!calmo.matches) via.dataset.via = '';
  ora.dataset.qui = ''; posto.style.width = larga(ora); qui = n;
};
const riparti = (fra = OGNI) => {
  clearTimeout(orologio);
  if (ferma || !vista || document.hidden || calmo.matches) return;
  orologio = window.setTimeout(() => { mostra((qui % (parole.length - 1)) + 1); riparti(); }, fra);
};

const indica = (genere?: string) => { ferma = !!genere; if (genere) mostra(parole.findIndex((p) => p.dataset.genere === genere)); else if (calmo.matches) mostra(0); riparti(); };
for (const a of apertura.querySelectorAll<HTMLElement>('[data-ventaglio] [data-genere]')) {
  a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') indica(a.dataset.genere); });
  a.addEventListener('pointerleave', () => indica());
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) indica(a.dataset.genere); });
  a.addEventListener('blur', () => indica());
}
document.addEventListener('visibilitychange', () => riparti()); calmo.addEventListener('change', () => { if (calmo.matches) mostra(0); riparti(); });
new IntersectionObserver(([e]) => { vista = e!.isIntersecting; riparti(); }).observe(posto);
riparti(INIZIO);
