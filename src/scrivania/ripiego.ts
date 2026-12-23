/**
 * Quando il 3D non può partire, o si interrompe, la pagina resta leggibile: la foto e i testi. Qui ci sono le strade per tornare
 * al 3D. `cedi` è scritta nella testa della pagina (Scrivania.astro), perché deve esistere prima di ogni programma.
 */
export type Motivo = 'movimento' | 'assente' | 'lenta' | 'arrivata' | 'scheda' | 'file';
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

document.querySelector('[data-torna]')?.addEventListener('click', () => {
  if (radice.dataset.ferma === 'lenta' || radice.dataset.ferma === 'arrivata') {
    radice.classList.add('viva'); // se manca ancora qualche file si vede il caricamento
    dispatchEvent(new Event('torna'));
    return;
  }
  try { if (radice.dataset.ferma === 'movimento') localStorage.setItem('vista', '3d'); sessionStorage.removeItem('riprove'); } catch { /* memoria bloccata: vale solo il tentativo */ }
  location.reload();
});
