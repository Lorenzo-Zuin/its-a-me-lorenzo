/**
 * Il brano su Spotify: nel pannello della musica sempre, nella barra solo mentre suona. Finché la pagina è in vista chiede ogni
 * mezzo minuto a `/api/ascolto` (functions/api/ascolto.js), che tiene le chiavi. Se Spotify non è collegato i due riquadri restano
 * nascosti; solo nelle anteprime quello del pannello spiega che cosa manca.
 */
import { dice } from '../testi/lingua';

const radice = document.documentElement, t = dice(radice.lang), OGNI = 30_000;
interface Brano { inAscolto: boolean; titolo: string; artista: string; copertina?: string; url?: string; durata?: number; posizione?: number }

const anteprima = import.meta.env.DEV || 'anteprima' in radice.dataset;

export default function spotify(sezione: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => sezione.querySelector<T>(s)!;
  const el = q('[data-spotify]'), stato = q('[data-stato]'), titolo = q<HTMLAnchorElement>('[data-titolo]'), artista = q('[data-artista]');
  const copertina = q<HTMLAnchorElement>('[data-copertina]'), figura = copertina.querySelector('img')!, corsa = q('[data-corsa]');
  const barra = document.querySelector<HTMLAnchorElement>('[data-in-ascolto]')!, disco = barra.querySelector('img')!, brano = barra.querySelector<HTMLElement>('.brano')!;
  let attesa = 0;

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
    barra.hidden = !b.inAscolto;
    if (!b.inAscolto) return;
    brano.textContent = barra.title = `${b.titolo}, ${b.artista}`;
    barra.href = b.url ?? 'https://open.spotify.com';
    if (!b.copertina) disco.removeAttribute('src'); else if (disco.src !== b.copertina) disco.src = b.copertina;
  };

  const chiedi = async () => {
    window.clearTimeout(attesa);
    if (document.hidden) return;
    try {
      const r = await fetch('/api/ascolto');
      if (r.status === 204 || r.status === 404) { el.hidden = !anteprima; return; } // non è collegato: inutile richiedere
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(String(r.status));
      const b = (await r.json()) as Brano;
      if (!b.titolo) throw new Error('vuoto');
      mostra(b);
    } catch {
      el.hidden = !anteprima; barra.hidden = true;
    }
    window.clearTimeout(attesa);
    attesa = window.setTimeout(chiedi, OGNI);
  };
  void chiedi();
  document.addEventListener('visibilitychange', () => void chiedi());
}
