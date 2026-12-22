/**
 * Il tavolo: collega la pagina alle carte. Funziona anche senza 3D: gira le immagini di riserva e tiene aggiornata la
 * sezione corrente. Se WebGL2 c'è e il movimento è gradito, accende la regia.
 */
import { colora, tac } from '../suoni/musica';
import { dice } from '../testi/lingua';
import { Regia } from './regia';

const radice = document.documentElement as HTMLElement & { riserva?: number };
const sezioni = [...document.querySelectorAll<HTMLElement>('[data-scena]')];
let regia: Regia | null = null;

function scena(s: HTMLElement) {
  const nome = s.dataset.scena!, mano = 'conMano' in s.dataset;
  radice.toggleAttribute('data-mano-aperta', mano);
  const nav = document.querySelector<HTMLElement>('[data-mano]')!;
  nav.inert = !mano;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.carta === nome) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
  regia?.cambiaScena(nome, mano);
  colora(nome);
}

// La scena è la sezione che attraversa la metà dello schermo. Si misura, invece di chiederlo a un IntersectionObserver:
// dentro una cornice di un altro sito il browser ignora `rootMargin` e la scena risulterebbe quella accanto.
let corrente: HTMLElement | null = null;
function guarda() {
  const meta = innerHeight / 2;
  let s = sezioni[0]!;
  for (const x of sezioni) if (x.getBoundingClientRect().top <= meta) s = x;
  if (s === corrente) return;
  corrente = s;
  s.classList.add('vista');
  scena(s);
}

// Un link interno apre un viaggio: finisce quando la pagina si ferma, non dopo un tempo deciso prima. ------------------

let viaggio: { sezione: HTMLElement; partito: number; mosso: number; ritocchi: number } | null = null;
let orologio = 0;

function fine() {
  window.clearInterval(orologio);
  viaggio = null;
  regia?.vaiVerso(null);
}
function controlla() {
  const v = viaggio!, ora = performance.now();
  if (ora - v.partito < 350 || ora - v.mosso < 140) return;
  const scarto = Math.abs(v.sezione.getBoundingClientRect().top);
  const inFondo = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  // Lungo la strada qualcosa ha cambiato altezza e la pagina si è fermata prima: si completa il percorso.
  if (scarto > 2 && !inFondo && v.ritocchi < 2) { v.ritocchi++; v.mosso = ora; v.sezione.scrollIntoView(); return; }
  fine();
}
function parti(id: string) {
  const s = sezioni.find((x) => x.id === id);
  if (!s) return;
  const ora = performance.now();
  window.clearInterval(orologio);
  viaggio = { sezione: s, partito: ora, mosso: ora, ritocchi: 0 };
  regia?.vaiVerso(s.dataset.scena!);
  orologio = window.setInterval(controlla, 60);
}

let chiesto = 0;
const aggiorna = () => { chiesto = 0; guarda(); };
const prenota = () => { chiesto ||= requestAnimationFrame(aggiorna); };
window.addEventListener('scroll', () => { if (viaggio) viaggio.mosso = performance.now(); prenota(); }, { passive: true });
window.addEventListener('resize', prenota);
// Chi scorre a mano durante il viaggio ha cambiato idea.
for (const ev of ['wheel', 'touchmove'] as const) window.addEventListener(ev, () => { if (viaggio) fine(); }, { passive: true });
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
  a.addEventListener('click', (e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) parti(a.hash.slice(1)); });
}
guarda();

// Girare una carta -----------------------------------------------------------------------------------------------------

const risposta = document.querySelector<HTMLElement>('[data-risposta]');
const rifiuti = dice(document.documentElement.lang)(['Non ancora.', 'Ancora no: prima deve funzionare.', 'Resta coperta finché non è pronta.'], ['Not yet.', 'Not yet: it has to work first.', 'It stays face down until it is ready.']);
let tentativi = 0;

for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-carta]')) {
  const nome = b.dataset.carta!;
  const segna = (dietro: boolean) => { b.dataset.girata = String(dietro); b.setAttribute('aria-pressed', String(dietro)); };
  const rifiuta = () => {
    if (risposta) risposta.textContent = rifiuti[tentativi++ % rifiuti.length]!;
    if (regia) regia.rifiuta(nome);
    else { b.removeAttribute('data-rifiuto'); void b.offsetWidth; b.dataset.rifiuto = ''; }
  };
  b.addEventListener('click', () => {
    if (nome === 'coperta') { rifiuta(); return; }
    const dietro = b.dataset.girata !== 'true';
    segna(dietro);
    tac(dietro ? 0.8 : 1);
    regia?.gira(nome, dietro);
  });
  b.addEventListener('gira', (e) => segna((e as CustomEvent<boolean>).detail));
  b.addEventListener('rifiuta', rifiuta);
}

// Il 3D ----------------------------------------------------------------------------------------------------------------

const spegni = () => { regia = null; radice.classList.remove('tre-d'); };

async function accendi() {
  if (!radice.classList.contains('tre-d')) return;
  let r: Regia;
  try {
    r = new Regia(document.querySelector<HTMLCanvasElement>('#tela')!, spegni);
    await Promise.all([r.carica(), document.fonts.ready]);
  } catch (e) {
    console.warn('Carte 3D non disponibili, restano le immagini.', e);
    spegni();
    return;
  }
  window.clearTimeout(radice.riserva);
  if (!radice.classList.contains('tre-d')) return; // troppo tardi: le immagini sono già in pagina
  r.mappa();
  r.ascolta();
  regia = r;
  corrente = null;
  guarda();
  // La bustina si apre una volta per visita, e solo a chi arriva dall'inizio.
  let visto: string | null = null;
  try { visto = sessionStorage.getItem('bustina'); sessionStorage.setItem('bustina', '1'); } catch { /* memoria bloccata: si apre ogni volta */ }
  const daInizio = corrente === sezioni[0] && scrollY < innerHeight * 0.2;
  r.parti(daInizio && !visto);
}
void accendi();
