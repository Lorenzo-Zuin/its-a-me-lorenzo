/**
 * «In ascolto»: il brano su Spotify. La pagina chiede a `/api/ascolto` (functions/api/ascolto.js), che tiene le chiavi.
 * Se Spotify non è collegato il riquadro resta nascosto; solo nelle anteprime spiega che cosa manca.
 */
import { dice } from '../testi/lingua';

const t = dice(document.documentElement.lang);
interface Brano { inAscolto: boolean; titolo: string; artista: string; copertina?: string; url?: string; durata?: number; posizione?: number }

const anteprima = import.meta.env.DEV || 'anteprima' in document.documentElement.dataset;

export default function spotify(el: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const stato = q('[data-stato]'), titolo = q<HTMLAnchorElement>('[data-titolo]'), artista = q('[data-artista]');
  const copertina = q<HTMLImageElement>('[data-copertina]'), barra = q('[data-barra]');
  let attesa = 0, visibile = false;

  const mostra = (b: Brano) => {
    el.hidden = false;
    el.toggleAttribute('data-suona', b.inAscolto);
    stato.textContent = b.inAscolto ? t('In ascolto adesso', 'Playing now') : t('Ultimo ascolto', 'Last played');
    titolo.textContent = b.titolo;
    if (b.url) titolo.href = b.url; else titolo.removeAttribute('href');
    artista.textContent = b.artista;
    copertina.hidden = !b.copertina;
    if (b.copertina && copertina.src !== b.copertina) copertina.src = b.copertina;
    barra.hidden = !(b.inAscolto && b.durata);
    if (b.durata) barra.style.cssText = `--da:${(b.posizione ?? 0) / b.durata};--resta:${b.durata - (b.posizione ?? 0)}ms`;
  };

  const chiedi = async () => {
    window.clearTimeout(attesa);
    if (document.hidden || !visibile) return;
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
  new IntersectionObserver((v) => { visibile = v.at(-1)!.isIntersecting; if (visibile) void chiedi(); }).observe(el.parentElement!);
  document.addEventListener('visibilitychange', () => void chiedi());
}
