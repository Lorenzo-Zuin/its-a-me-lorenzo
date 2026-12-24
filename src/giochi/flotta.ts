import { tocca } from '@/suoni/musica';
import { dice } from '@/testi/lingua';

const t = dice(document.documentElement.lang), COLONNE = 6, RIGHE = 5;

/** La prova di Ammiragli: tre navi in orizzontale nascoste in trenta caselle. Una casella colpita mostra il suo pezzo di nave. */
export default function flotta(el: HTMLElement) {
  const caselle = [...el.querySelectorAll<HTMLButtonElement>('[data-casella]')], stato = el.querySelector<HTMLElement>('[data-stato]')!, elenco = [...el.querySelectorAll<HTMLElement>('[data-nave]')];
  const navi = elenco.map((v) => ({ v, nome: v.dataset.nave!, lunga: Number(v.dataset.lunga), affondata: v.dataset.affondata!, resta: 0 }));
  let mare: ({ nave: (typeof navi)[number]; pezzo: number } | null)[] = [], colpi = 0;

  const prepara = () => {
    mare = Array.from({ length: COLONNE * RIGHE }, () => null); colpi = 0;
    // Una nave per riga, in righe a caso: non si toccano mai.
    const righe = Array.from({ length: RIGHE }, (_, i) => i).sort(() => Math.random() - 0.5);
    navi.forEach((n, i) => { n.resta = n.lunga; delete n.v.dataset.giu; const x = Math.floor(Math.random() * (COLONNE - n.lunga + 1)); for (let k = 0; k < n.lunga; k++) mare[righe[i]! * COLONNE + x + k] = { nave: n, pezzo: k }; });
    for (const c of caselle) { delete c.dataset.esito; c.removeAttribute('style'); c.removeAttribute('aria-disabled'); c.setAttribute('aria-label', c.dataset.casella!); }
    stato.textContent = t('Tocca una casella per sparare.', 'Tap a square to fire.');
  };
  const spara = (i: number) => {
    const c = caselle[i]!, qui = mare[i]; if (c.dataset.esito || navi.every((n) => !n.resta)) return;
    colpi++; c.setAttribute('aria-disabled', 'true'); tocca('acqua', qui ? 0.8 : 1.1);
    const dice_ = (s: string) => { stato.textContent = s; c.setAttribute('aria-label', `${c.dataset.casella}, ${s}`); };
    if (!qui) { c.dataset.esito = 'acqua'; return dice_(t('Acqua.', 'Miss.')); }
    const n = qui.nave; n.resta--; c.dataset.esito = 'colpita';
    c.style.backgroundImage = `url(${JSON.stringify(n.v.querySelector('img')!.src)})`; c.style.backgroundSize = `${n.lunga * 100}% 100%`; c.style.backgroundPosition = `${(qui.pezzo / (n.lunga - 1)) * 100}% 0`;
    if (n.resta) return dice_(t('Colpita.', 'Hit.'));
    n.v.dataset.giu = '';
    dice_(navi.some((x) => x.resta) ? n.affondata : t(`Hai affondato tutto in ${colpi} colpi.`, `You sank the lot in ${colpi} shots.`));
  };
  caselle.forEach((c, i) => {
    c.addEventListener('click', () => spara(i));
    c.addEventListener('focus', () => caselle.forEach((x) => { x.tabIndex = x === c ? 0 : -1; }));
    c.addEventListener('keydown', (e) => {
      const x = i % COLONNE, y = Math.floor(i / COLONNE), v = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!v) return;
      e.preventDefault(); caselle[((y + v[1]! + RIGHE) % RIGHE) * COLONNE + ((x + v[0]! + COLONNE) % COLONNE)]!.focus();
    });
  });
  el.querySelector('[data-ancora]')!.addEventListener('click', prepara);
  prepara();
}
