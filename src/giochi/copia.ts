import { dice } from '../testi/lingua';

const t = dice(document.documentElement.lang);

/** Copia un testo e lo conferma sul bottone per un momento. */
export async function copia(b: HTMLButtonElement, testo: string) {
  const prima = b.dataset.testo ?? (b.dataset.testo = b.textContent!);
  try { await navigator.clipboard.writeText(testo); b.textContent = t('Copiato', 'Copied'); }
  catch { b.textContent = t('Copia non riuscita', 'Copy failed'); }
  window.setTimeout(() => { b.textContent = prima; }, 1600);
}
