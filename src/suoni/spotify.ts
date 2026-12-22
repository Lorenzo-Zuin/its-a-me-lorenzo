/**
 * Il brano su Spotify, nel pannello della musica. La pagina chiede a `/api/ascolto` (functions/api/ascolto.js), che tiene le
 * chiavi, quando il pannello è aperto e poi ogni mezzo minuto. Se Spotify non è collegato il riquadro resta nascosto; solo
 * nelle anteprime spiega che cosa manca.
 */
import { dice } from '../testi/lingua';

const radice = document.documentElement, t = dice(radice.lang);
interface Brano { inAscolto: boolean; titolo: string; artista: string; copertina?: string; url?: string; durata?: number; posizione?: number }

const anteprima = import.meta.env.DEV || 'anteprima' in radice.dataset;

export default function spotify(sezione: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => sezione.querySelector<T>(s)!;
  const el = q('[data-spotify]'), stato = q('[data-stato]'), titolo = q<HTMLAnchorElement>('[data-titolo]'), artista = q('[data-artista]');
  const copertina = q<HTMLAnchorElement>('[data-copertina]'), figura = copertina.querySelector('img')!, corsa = q('[data-corsa]');
  let attesa = 0, vicino = false;

  const mostra = (b: Brano) => {
    el.hidden = false;
    el.toggleAttribute('data-suona', b.inAscolto);
    stato.textContent = b.inAscolto ? t('In ascolto adesso', 'Playing now') : t('Ultimo ascolto', 'Last played');
    titolo.textContent = b.titolo;
    for (const a of [titolo, copertina]) if (b.url) a.href = b.url; else a.removeAttribute('href');
    artista.textContent = b.artista;
    copertina.hidden = !b.copertina;
    if (b.copertina && figura.src !== b.copertina) figura.src = b.copertina;
    corsa.hidden = !(b.inAscolto && b.durata);
    if (b.durata) corsa.style.cssText = `--da:${(b.posizione ?? 0) / b.durata};--resta:${b.durata - (b.posizione ?? 0)}ms`;
  };

  // Con il 3D conta il pannello aperto; senza, la sezione vicina allo schermo. Il riquadro non può decidere: finché è nascosto non ha misure.
  const visibile = () => !document.hidden && (radice.classList.contains('viva') ? sezione.classList.contains('aperto') : vicino);
  const chiedi = async () => {
    window.clearTimeout(attesa);
    if (!visibile()) return;
    try {
      const r = await fetch('/api/ascolto');
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(String(r.status));
      const b = (await r.json()) as Brano;
      if (!b.titolo) throw new Error('vuoto');
      mostra(b);
      attesa = window.setTimeout(chiedi, 30_000);
    } catch {
      el.hidden = !anteprima;
    }
  };
  new IntersectionObserver((v) => { vicino = v.at(-1)!.isIntersecting; void chiedi(); }).observe(sezione);
  let aperto = false;
  new MutationObserver(() => { const ora = sezione.classList.contains('aperto'); if (ora !== aperto) { aperto = ora; void chiedi(); } }).observe(sezione, { attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => void chiedi());
}
