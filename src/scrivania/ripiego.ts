/**
 * Quando il 3D non può partire, o si interrompe, la pagina resta leggibile: la foto e i testi. Alle
 * carte si arriva anche per scelta, dal tasto nella barra. Qui ci sono le strade per andare e tornare. `cedi` è scritta nella testa della pagina (Scrivania.astro), perché deve esistere prima di ogni programma.
 */
export type Motivo = 'scelta' | 'movimento' | 'assente' | 'lenta' | 'arrivata' | 'scheda' | 'file';
/** La scelta di chi visita, in `localStorage.vista`. La legge la testa della pagina. */
type Vista = '3d' | 'carte';
type Radice = HTMLElement & { cedi(motivo: Motivo, riparti?: boolean): void; riserva?: number };
const radice = document.documentElement as Radice;

/** Passa alla pagina ferma. Con `riparti` prima ricarica la pagina, che riapre lo stesso oggetto: al massimo tre volte, mai due in un minuto. */
export const cedi = (motivo: Motivo, riparti = false) => radice.cedi(motivo, riparti);

/**
 * La scena è pronta. Se nel frattempo la linea lenta aveva fatto comparire la pagina ferma, il 3D torna da solo solo se nessuno la
 * sta leggendo; altrimenti aspetta il tasto.
 */
export async function torna() {
  if (!radice.classList.contains('viva') && scrollY > 8) {
    radice.dataset.ferma = 'arrivata' satisfies Motivo;
    await new Promise((ok) => addEventListener('torna', ok, { once: true }));
  }
  window.clearTimeout(radice.riserva);
  delete radice.dataset.ferma;
  radice.classList.add('viva');
  scrollTo(0, 0);
}

/** Cambia vista ricaricando, così la scheda grafica si libera. Si arriva dall'inizio, senza oggetti aperti. */
const daCapo = () => { history.replaceState(null, '', location.pathname + location.search); scrollTo(0, 0); location.reload(); };

document.querySelector('[data-carte]')?.addEventListener('click', () => {
  try { localStorage.setItem('vista', 'carte' satisfies Vista); } catch { return; /* memoria bloccata: ricaricando tornerebbe il 3D */ }
  daCapo();
});

for (const tasto of document.querySelectorAll('[data-torna]')) tasto.addEventListener('click', () => {
  if (radice.dataset.ferma === 'lenta' || radice.dataset.ferma === 'arrivata') {
    radice.classList.add('viva'); // se manca ancora qualche file si vede il caricamento
    dispatchEvent(new Event('torna'));
    return;
  }
  try { localStorage.setItem('vista', '3d' satisfies Vista); sessionStorage.removeItem('riprove'); } catch { /* memoria bloccata: vale solo il tentativo */ }
  if (radice.dataset.ferma === 'scelta') daCapo(); else location.reload();
});
