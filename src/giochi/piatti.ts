import { tocca } from '@/suoni/musica';
import { dice, regione } from '@/testi/lingua';

const l = document.documentElement.lang, t = dice(l), MASSIMO = 10;
const soldi = (x: number) => new Intl.NumberFormat(regione(l), { style: 'currency', currency: 'EUR' }).format(x);

/** La prova di Napkin: ogni tocco su un piatto aggiunge un segno, a gruppi di cinque. */
export default function piatti(el: HTMLElement) {
  const voci = [...el.querySelectorAll<HTMLButtonElement>('[data-prezzo]')], conto = el.querySelector<HTMLElement>('[data-conto]')!, via = el.querySelector<HTMLButtonElement>('[data-cancella]')!, segni = voci.map((v) => Number(v.dataset.segni ?? 0));
  const mostra = () => {
    voci.forEach((v, i) => { v.querySelectorAll('path').forEach((p, k) => p.toggleAttribute('data-su', k < segni[i]!)); v.querySelector('[data-quanti]')!.textContent = segni[i] ? t(`, segnato ${segni[i]}`, `, marked ${segni[i]}`) : ''; });
    const n = segni.reduce((a, b) => a + b, 0), somma = segni.reduce((a, b, i) => a + b * Number(voci[i]!.dataset.prezzo), 0);
    conto.textContent = n ? `${n} ${n === 1 ? t('piatto', 'dish') : t('piatti', 'dishes')}, ${soldi(somma)}` : t('Nessun piatto segnato', 'No dishes marked'); via.disabled = !n;
  };
  voci.forEach((v, i) => v.addEventListener('click', () => { if (segni[i]! >= MASSIMO) return; segni[i]!++; tocca('napkin'); mostra(); }));
  via.addEventListener('click', () => { segni.fill(0); mostra(); voci[0]!.focus(); });
  mostra();
}
