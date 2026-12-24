/** I tasti della musica: `data-musica` accende e spegne, `data-brano` sceglie. Nessun brano viene scaricato prima di un clic. */
import { accendi, alterna, type Musica } from './musica';

const $$ = (s: string) => document.querySelectorAll<HTMLElement>(s);
window.addEventListener('musica', (e) => {
  const m = (e as CustomEvent<Musica>).detail;
  $$('[data-musica]').forEach((t) => { t.setAttribute('aria-pressed', String(m.accesa)); t.toggleAttribute('data-attesa', m.attesa); });
  $$('[data-brano]').forEach((t) => { const suo = t.dataset.brano === m.brano; t.setAttribute('aria-pressed', String(m.accesa && suo)); t.toggleAttribute('data-attesa', m.attesa && suo); });
  $$('[data-guasto][role=status]').forEach((t) => { t.hidden = !m.guasto; });
});
// L'ascolto sta sul documento: vale anche per i tasti che entrano in pagina dopo.
document.addEventListener('click', (e) => {
  const t = (e.target as Element).closest<HTMLElement>('[data-musica], [data-brano]'); if (!t) return;
  if ('musica' in t.dataset || t.getAttribute('aria-pressed') === 'true') alterna(); else accendi(t.dataset.brano);
});
