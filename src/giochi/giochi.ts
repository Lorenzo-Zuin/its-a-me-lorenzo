/** Le prove e i giochi partono quando la loro sezione si avvicina: prima non occupano niente. */
const quando = (sel: string, parti: () => Promise<{ default: (el: HTMLElement) => void }>) => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) return;
  const o = new IntersectionObserver((v) => {
    if (!v.some((x) => x.isIntersecting)) return;
    o.disconnect();
    void parti().then((m) => m.default(el));
  }, { rootMargin: '600px' });
  o.observe(el);
};

quando('[data-detto]', () => import('./detto'));
quando('[data-note-prova]', () => import('./note'));
quando('[data-plugin]', () => import('./plugin'));
quando('[data-cielo]', () => import('./cielo'));
quando('[data-batteria]', () => import('./batteria'));
quando('[data-moneta]', () => import('./moneta'));
