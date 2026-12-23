/** I segreti trovati: quali sono, il riquadro che li conta e l'avviso quando se ne trova uno. I testi stanno in Scrivania.astro. */
import { memoria } from './memoria';
import { dice } from '@/testi/lingua';

export type Segreto = 'lampada' | 'oro' | 'raccolto' | 'doppio' | 'caffe' | 'rara' | 'toc' | 'epoche';
const t = dice(document.documentElement.lang), $$ = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const righe = $$('[data-segreto]'), nomi = new Set(righe.map((r) => r.dataset.segreto));
const trovati = new Set(memoria.leggi<string[]>('segreti', []).filter((x) => nomi.has(x))), avviso = document.querySelector<HTMLElement>('.avviso'); let chiude = 0;

const mostra = () => {
  for (const r of righe) r.toggleAttribute('data-trovato', trovati.has(r.dataset.segreto!));
  for (const s of $$('[data-stella]')) s.toggleAttribute('data-trovato', trovati.has(s.dataset.stella!));
  for (const c of $$('[data-conto]')) c.textContent = `${trovati.size}/${nomi.size}`;
  document.documentElement.toggleAttribute('data-tutti', trovati.size === nomi.size);
};
/** Una riga in alto, che se ne va da sola. */
export function dì(testo: string, secondi = 5) { if (!avviso) return; avviso.textContent = testo; avviso.classList.add('su'); window.clearTimeout(chiude); chiude = window.setTimeout(() => avviso.classList.remove('su'), secondi * 1000); }
/** Segna un segreto. Vero la prima volta. */
export function trova(chi: Segreto, testo = ''): boolean {
  if (trovati.has(chi)) return false; trovati.add(chi); memoria.scrivi('segreti', [...trovati]); mostra();
  const nome = righe.find((r) => r.dataset.segreto === chi)?.dataset.nome ?? '', tutti = trovati.size === nomi.size;
  dì(`${t('Segreto', 'Secret')} ${trovati.size}/${nomi.size}: ${nome}. ${tutti ? t('Trovati tutti.', 'That is all of them.') : testo}`.trim(), testo ? 7 : 5); return true;
}
export const quanti = () => trovati.size;
mostra();
