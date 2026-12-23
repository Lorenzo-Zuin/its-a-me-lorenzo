/** I tasti della musica: `data-musica` accende e spegne, `data-brano` sceglie. Nessun brano viene scaricato prima di un clic. */
import { accendi, alterna, type Musica } from './musica';

const tasti = document.querySelectorAll<HTMLButtonElement>('[data-musica]'), scelte = document.querySelectorAll<HTMLButtonElement>('[data-brano]'), guasto = document.querySelector<HTMLElement>('[data-guasto]');
window.addEventListener('musica', (e) => {
  const m = (e as CustomEvent<Musica>).detail;
  tasti.forEach((t) => { t.setAttribute('aria-pressed', String(m.accesa)); t.toggleAttribute('data-attesa', m.attesa); });
  scelte.forEach((t) => { const suo = t.dataset.brano === m.brano; t.setAttribute('aria-pressed', String(m.accesa && suo)); t.toggleAttribute('data-attesa', m.attesa && suo); });
  if (guasto) guasto.hidden = !m.guasto;
});
tasti.forEach((t) => t.addEventListener('click', alterna));
scelte.forEach((t) => t.addEventListener('click', () => (t.getAttribute('aria-pressed') === 'true' ? alterna() : accendi(t.dataset.brano))));
