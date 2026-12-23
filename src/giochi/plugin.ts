import { copia } from './copia';

/** L'elenco dei plugin è una serie di schede: clic, frecce, e la descrizione cambia accanto. */
export default function plugin(el: HTMLElement) {
  const sezione = el.closest('section')!;
  const schede = [...el.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const descrizione = sezione.querySelector<HTMLElement>('[data-descrizione]')!;
  const comando = sezione.querySelector<HTMLElement>('[data-comando]')!, tasto = sezione.querySelector<HTMLButtonElement>('[data-copia-comando]')!;

  const scegli = (b: HTMLButtonElement) => {
    if (b.getAttribute('aria-selected') === 'true') return;
    for (const s of schede) { s.setAttribute('aria-selected', String(s === b)); s.tabIndex = s === b ? 0 : -1; }
    const p = document.createElement('p');
    p.textContent = b.dataset.fa!;
    descrizione.replaceChildren(p);
    descrizione.setAttribute('aria-labelledby', b.id);
    comando.textContent = `claude plugin install ${b.dataset.nome}@lorenzo-plugins`;
  };
  schede.forEach((b, i) => {
    b.addEventListener('click', () => scegli(b));
    b.addEventListener('keydown', (e) => {
      const passo = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!passo) return;
      e.preventDefault();
      const n = schede[(i + passo + schede.length) % schede.length]!;
      n.focus(); scegli(n);
    });
  });
  tasto.addEventListener('click', () => void copia(tasto, `claude plugin marketplace add Lorenzo-Zuin/claude-plugins\n${comando.textContent}`));
}
