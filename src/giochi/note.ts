import { dice } from '../testi/lingua';
import { copia } from './copia';

const t = dice(document.documentElement.lang);

/** Si sceglie una frase, poi un giudizio: la nota finisce nel brief con il suo numero di riga. */
export default function note(el: HTMLElement) {
  const righe = [...el.querySelectorAll<HTMLButtonElement>('[data-riga]')];
  const giudizi = [...el.querySelectorAll<HTMLButtonElement>('[data-giudizio]')];
  const brief = el.querySelector<HTMLElement>('[data-brief]')!, tasto = el.querySelector<HTMLButtonElement>('[data-copia]')!;
  const titolo = righe[0]!.textContent!.trim(), detto = giudizi.map((b) => b.textContent!.trim());
  const annotate = new Map<number, number>([[3, 1]]); // una nota di esempio, per far vedere il risultato
  let scelta: HTMLButtonElement | null = null;

  const testo = () => {
    const voci = [...annotate].sort((a, b) => a[0] - b[0]);
    if (!voci.length) return '';
    return [titolo, ...voci.map(([r, g]) => `${t('Riga', 'Line')} ${r}: ${t('«', '“')}${righe[r - 1]!.textContent!.trim()}${t('»', '”')} ${detto[g]}.`)].join('\n');
  };
  const aggiorna = () => {
    for (const r of righe) {
      const g = annotate.get(Number(r.dataset.riga));
      if (g === undefined) delete r.dataset.g; else r.dataset.g = String(g);
      r.setAttribute('aria-pressed', String(r === scelta));
    }
    giudizi.forEach((b) => { b.disabled = !scelta; });
    const x = testo();
    brief.textContent = x || t('Ancora nessuna nota. Il primo passo è scegliere una frase.', 'No notes yet. Start by choosing a sentence.');
    tasto.disabled = !x;
  };

  for (const r of righe) r.addEventListener('click', () => { scelta = scelta === r ? null : r; aggiorna(); });
  giudizi.forEach((b, i) => b.addEventListener('click', () => {
    if (!scelta) return;
    const n = Number(scelta.dataset.riga);
    if (annotate.get(n) === i) annotate.delete(n); else annotate.set(n, i); // lo stesso giudizio due volte toglie la nota
    aggiorna();
    brief.scrollTop = brief.scrollHeight;
  }));
  tasto.addEventListener('click', () => void copia(tasto, testo()));
  scelta = righe[4]!;
  aggiorna();
}
