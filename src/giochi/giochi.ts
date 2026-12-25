/** I programmi dei pannelli e delle prove partono quando la loro sezione si avvicina: prima non occupano niente. */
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

/** Da chiamare di nuovo quando le carte prendono il posto della scrivania: guarda solo ciò che c'è in pagina. */
export function prepara() {
  quando('[data-plugin]', () => import('./plugin'));
  quando('[data-batteria]', () => import('./batteria'));
  // La scrivania.
  quando('[data-taccuino]', () => import('./aperture'));
  quando('[data-ciotola]', () => import('./aperture'));
  quando('#musica', () => import('../suoni/spotify'));
  // Le prove accanto alle carte.
  quando('[data-detto]', () => import('./detto'));
  quando('[data-flotta]', () => import('./flotta'));
  quando('[data-note-prova]', () => import('./note'));
  quando('[data-piatti]', () => import('./piatti'));
}
