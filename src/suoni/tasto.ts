/** I tasti «Musica»: qualunque bottone con `data-musica`. L'audio si carica al primo clic. */
const tasti = document.querySelectorAll<HTMLButtonElement>('[data-musica]');
const segna = (si: boolean) => tasti.forEach((t) => t.setAttribute('aria-pressed', String(si)));
window.addEventListener('musica', (e) => segna((e as CustomEvent<boolean>).detail));
tasti.forEach((t) => t.addEventListener('click', () => void import('./musica').then((m) => m.alterna())));
