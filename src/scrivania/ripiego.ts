/**
 * Quando la scrivania non può partire, o si interrompe, al suo posto ci sono le carte. Qui c'è anche la strada per tornare al 3D.
 * `cedi` è scritta nella testa della pagina (src/pagine/Sito.astro), perché deve esistere prima di ogni programma.
 */
export type Motivo = 'scelta' | 'movimento' | 'assente' | 'lenta' | 'scheda' | 'file';
type Radice = HTMLElement & { cedi(motivo: Motivo, riparti?: boolean): void; riserva?: number };
const radice = document.documentElement as Radice;

/** Passa alle carte. Con `riparti` prima ricarica la pagina, che riapre lo stesso oggetto: al massimo tre volte, mai due in un minuto. */
export const cedi = (motivo: Motivo, riparti = false) => radice.cedi(motivo, riparti);

/** La scena è arrivata: da qui in poi la linea lenta non conta. Risponde falso se intanto sono comparse le carte. */
export function arrivata() { window.clearTimeout(radice.riserva); return !radice.dataset.ferma; }

document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('[data-torna]')) return;
  try {
    if (radice.dataset.ferma === 'movimento' || radice.dataset.ferma === 'scelta') localStorage.setItem('vista', '3d');
    if (radice.dataset.ferma === 'lenta') sessionStorage.setItem('aspetta', '1');
    sessionStorage.removeItem('riprove');
  } catch { /* memoria bloccata: vale solo il tentativo */ }
  if (location.search) location.href = location.pathname + location.hash; else location.reload();
});
