/** Le prove e i giochi partono quando la loro sezione si avvicina: prima non occupano niente. */
const quando = (sel: string, parti: () => Promise<{ default: (el: HTMLElement) => void }>) => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) return;
  const o = new IntersectionObserver((v) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    void parti().then((m) => m.default(el));
  }, { root: document, rootMargin: '600px' }); // senza `root` il margine non vale dentro la cornice di un altro sito
  o.observe(el);
};

quando('[data-detto]', () => import('./detto'));
quando('[data-note-prova]', () => import('./note'));
quando('[data-taccuino]', () => import('./aperture'));
quando('[data-ciotola]', () => import('./aperture'));
quando('[data-plugin]', () => import('./plugin'));
quando('[data-batteria]', () => import('./batteria'));
quando('.suoni', () => import('../suoni/spotify').then((m) => ({ default: (el) => m.default(el.querySelector('[data-spotify]')!) })));
