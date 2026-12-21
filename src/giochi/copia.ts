/** Copia un testo e lo conferma sul bottone per un momento. */
export async function copia(b: HTMLButtonElement, testo: string) {
  const prima = b.dataset.testo ?? (b.dataset.testo = b.textContent!);
  try { await navigator.clipboard.writeText(testo); b.textContent = 'Copiato'; }
  catch { b.textContent = 'Copia non riuscita'; }
  window.setTimeout(() => { b.textContent = prima; }, 1600);
}
