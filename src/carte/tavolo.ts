/**
 * Il tavolo: collega la pagina alle carte. Funziona anche senza 3D: gira le immagini di riserva e tiene aggiornata la
 * sezione corrente. Se WebGL2 c'è e il movimento è gradito, accende la regia.
 */
import { Regia } from './regia';

const radice = document.documentElement as HTMLElement & { riserva?: number };
const sezioni = [...document.querySelectorAll<HTMLElement>('[data-scena]')];
let regia: Regia | null = null;

function scena(s: HTMLElement) {
  const nome = s.dataset.scena!, mano = 'conMano' in s.dataset;
  radice.toggleAttribute('data-mano-aperta', mano);
  const nav = document.querySelector<HTMLElement>('[data-mano]')!;
  nav.inert = !mano;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.carta === nome) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
  regia?.cambiaScena(nome, mano);
}

// La scena è la sezione che attraversa la metà dello schermo.
const meta = new IntersectionObserver((voci) => {
  for (const v of voci) if (v.isIntersecting) { v.target.classList.add('vista'); scena(v.target as HTMLElement); }
}, { rootMargin: '-50% 0px -50% 0px' });
sezioni.forEach((s) => meta.observe(s));

// Girare una carta -----------------------------------------------------------------------------------------------------

const risposta = document.querySelector<HTMLElement>('[data-risposta]');
const rifiuti = ['Non ancora.', 'Ancora no: prima deve funzionare.', 'Resta coperta finché non è pronta.'];
let tentativi = 0;

for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-carta]')) {
  const nome = b.dataset.carta!;
  const segna = (dietro: boolean) => { b.dataset.girata = String(dietro); b.setAttribute('aria-pressed', String(dietro)); };
  const rifiuta = () => {
    if (risposta) risposta.textContent = rifiuti[tentativi++ % rifiuti.length]!;
    if (regia) regia.rifiuta(nome);
    else { b.removeAttribute('data-rifiuto'); void b.offsetWidth; b.dataset.rifiuto = ''; }
  };
  b.addEventListener('click', () => {
    if (nome === 'coperta') { rifiuta(); return; }
    const dietro = b.dataset.girata !== 'true';
    segna(dietro);
    regia?.gira(nome, dietro);
  });
  b.addEventListener('gira', (e) => segna((e as CustomEvent<boolean>).detail));
  b.addEventListener('rifiuta', rifiuta);
}

// Il 3D ----------------------------------------------------------------------------------------------------------------

const spegni = () => { regia = null; radice.classList.remove('tre-d'); };

async function accendi() {
  if (!radice.classList.contains('tre-d')) return;
  let r: Regia;
  try {
    r = new Regia(document.querySelector<HTMLCanvasElement>('#tela')!, spegni);
    await Promise.all([r.carica(), document.fonts.ready]);
  } catch (e) {
    console.warn('Carte 3D non disponibili, restano le immagini.', e);
    spegni();
    return;
  }
  window.clearTimeout(radice.riserva);
  if (!radice.classList.contains('tre-d')) return; // troppo tardi: le immagini sono già in pagina
  r.mappa();
  r.ascolta();
  regia = r;
  const attuale = sezioni.find((s) => { const q = s.getBoundingClientRect(); return q.top <= innerHeight / 2 && q.bottom > innerHeight / 2; }) ?? sezioni[0]!;
  scena(attuale);
  // La bustina si apre una volta per visita, e solo a chi arriva dall'inizio.
  let visto: string | null = null;
  try { visto = sessionStorage.getItem('bustina'); sessionStorage.setItem('bustina', '1'); } catch { /* memoria bloccata: si apre ogni volta */ }
  const daInizio = attuale === sezioni[0] && scrollY < innerHeight * 0.2;
  r.parti(daInizio && !visto);

  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-carta]')) {
    a.addEventListener('click', (e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) r.vaiVerso(a.dataset.carta!); });
  }
}
void accendi();
