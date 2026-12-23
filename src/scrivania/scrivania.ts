/** La scrivania: camera, tocchi, pannelli e ciclo di disegno. Gli oggetti e le loro animazioni stanno in voci.ts. */
import { LAMPADINA, Mat4, Palco, SCHEDA, Vec3, giraX, type Ora } from './palco';
import { Ombre, crea, luceCarta, luceSchermo, type Corpo, type IdSito, type Lego, type Raggio, type Vista, type Voce } from './voci';
import { Alone } from './alone';
import { Schermi, type Sito } from './schermi';
import colori from '@/marchio/colori.json';
import { Inseguitore, limita, liscia, misto, tratto } from './moto';
import * as fogli from './fogli';
import * as suono from '@/suoni/musica';
import { cedi, torna } from './ripiego';
import type { Terna } from './geometria';
import { dice } from '@/testi/lingua';
import { Officina, type Cosa } from '@/officina/officina';

const radice = document.documentElement, G = Math.PI / 180, t = dice(radice.lang);
const $ = <T extends Element>(s: string, da: ParentNode = document) => da.querySelector<T>(s)!;
const tela = $<HTMLCanvasElement>('#scena'), cartello = $<HTMLElement>('.cartello'), tastoLuce = $<HTMLButtonElement>('[data-luce]');
const pannelli = new Map([...document.querySelectorAll<HTMLElement>('main > section')].map((p) => [p.id, p]));
const legami = [...document.querySelectorAll<HTMLAnchorElement>('.voci a')];

let ora: Ora = radice.dataset.ora === 'sera' ? 'sera' : 'giorno';
const TINTE: Record<Ora, Terna> = { giorno: [0.975, 0.97, 0.95], sera: [0.945, 0.93, 0.905] };

/** Appena acceso il browser, o dopo un guasto, la scheda grafica può non rispondere subito: si riprova per un paio di secondi. */
async function chiediScheda() {
  for (let volta = 0; !tela.getContext('webgl2', SCHEDA); volta++) { if (volta > 2) throw new Error('scheda'); await new Promise((ok) => window.setTimeout(ok, 700)); }
}

async function avvia() {
  await chiediScheda();
  let viva = true, giro = 0;
  // Scheda grafica persa: succede quando il sistema la riprende, per esempio con la pagina in secondo piano sul telefono. Si riparte appena la pagina torna visibile.
  tela.addEventListener('webglcontextlost', () => {
    viva = false; cancelAnimationFrame(giro); radice.classList.remove('pronta');
    const riparti = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', riparti); window.setTimeout(() => cedi('scheda', true), 400); };
    document.addEventListener('visibilitychange', riparti); riparti();
  });
  const palco = new Palco(tela, matchMedia('(min-width: 1000px)').matches), ombre = new Ombre(palco), { camera } = palco;
  await Promise.all([palco.monta(ora), fogli.caratteri()]);

  let salto = 0; const adesso = () => performance.now() / 1000 + salto; // il salto serve alle prove, e quando il tempo corre (vedi `corsa` in officina.ts)
  const aperture = [...document.querySelectorAll<HTMLButtonElement>('[data-taccuino] [role=tab]')];
  const schede = [...document.querySelectorAll<HTMLButtonElement>('[data-plugin] [role=tab]')];
  const ciotola = [...document.querySelectorAll<HTMLButtonElement>('[data-ciotola] [role=tab]')];
  const modelli = [...document.querySelectorAll<HTMLButtonElement>('[data-lego]')];
  const leggiDati = JSON.parse($<HTMLScriptElement>('#dati').textContent!) as { plugin: string[]; persona: { nome: string; mestiere: string; luogo: string }; canali: { nome: string; testo: string }[]; siti: Record<IdSito, Sito> };
  const richiami = new Alone(palco), { insegna } = palco, schermi = new Schermi(palco, $('.schermi'), () => { contati = somma = 0; sveglia(); }), { siti } = leggiDati;
  // Un sito che accetta solo alcuni domini, da un altro indirizzo mostrerebbe l'errore del browser: lì resta la sua fotografia.
  for (const s of Object.values(siti)) if (s.accetta && !s.accetta.includes(location.hostname)) { s.dentro = false; document.getElementById(s.id)?.setAttribute('data-foto', ''); }
  const voci = crea(palco, ombre, schermi, { ...leggiDati, adesso, legami: $('.legami'), scegli: (i) => schede[i]?.click(), assaggia: (i) => ciotola[i]?.click(), smonta: (i) => modelli[i]?.click(), suona: suono.tocca, sfoglia: (i) => aperture[i]?.click() });
  const voce = (id: string | null) => voci.find((v) => v.id === id) ?? null;
  const pronte = new Map<string, Promise<void>>();
  const LAMPADA: [Terna, Terna][] = [[[0.52, 0.375, -0.32], [0.65, 0.505, -0.19]], [[0.57, 0.02, -0.27], [0.6, 0.38, -0.24]], [[0.53, 0, -0.355], [0.705, 0.02, -0.18]]];
  const officina: Officina = new Officina(palco, ombre, voci, suono.tocca, () => sveglia(), () => { ora = 'sera'; cambio = adesso(); sera = Math.max(sera, 0.4); scriviOra(); });
  aperture.forEach((s, i) => s.addEventListener('click', () => { (voce('chi-sono') as Voce & { apertura: number }).apertura = i; sveglia(); }));
  schede.forEach((s, i) => s.addEventListener('click', () => { (voce('plugin') as Voce & { scelta: number }).scelta = i; }));
  ciotola.forEach((s, i) => s.addEventListener('click', () => { (voce('giappone') as Voce & { scelta: number }).scelta = i; sveglia(); }));

  modelli.forEach((s, i) => s.addEventListener('click', () => { (voce('lego') as Lego).cambia(i); sveglia(); }));

  await voce('docs')!.prepara!(); pronte.set('docs', Promise.resolve()); // l'app è già sullo schermo del tablet
  if (viva) await torna();
  if (!viva) return;

  // ---- Camera ------------------------------------------------------------------------------------------------------------
  let l = 1, a = 1, stretta = false, attiva: Voce | null = null, fascia = 0, pannelloL = 0, pannelloA = 0, giu = 0; // giu: di quanti pixel il dito tiene abbassato il pannello
  // Sul telefono la scrivania ha tre tappe: a riposo la vista è sempre in una delle tre, dove gli oggetti elencati stanno interi.
  const TAPPE = [{ x: -0.565, voci: ['batteria', 'musica'] }, { x: -0.068, voci: ['giappone', 'docs', 'zenit', 'plugin', 'lego'] }, { x: 0.405, voci: ['bucklet', 'napkin', 'chi-sono', 'contatti'] }];
  /** Tutti gli oggetti, da sinistra a destra. */
  const FILA = TAPPE.flatMap((x) => x.voci);
  let tappa = 1, ritorno = 5.6, girX = 0, girY = 0;
  const tang = Math.tan((36 * G) / 2);
  const casa = (): number[] => {
    const asp = l / a;
    if (stretta) {
      // Dal nome sul muro al biglietto in fondo al piano, tra il bordo in alto e il segno delle tappe. Se lo schermo è alto, il disegno resta in mezzo.
      const el = 34 * G, s = Math.sin(el), c = Math.cos(el), su = 18, sotto = fascia + 42, parte = (2 * (a - su - sotto)) / a;
      const vede = (y: number, z: number, d: number) => ((y - 0.13) * c - (z + 0.07) * s) / ((d - (y - 0.13) * s - (z + 0.07) * c) * tang);
      let d = Math.max(0.382 / (tang * asp), 1.6); while (d < 3.4 && vede(0.715, -0.47, d) - vede(0, 0.385, d) > parte) d += 0.01;
      return [TAPPE[tappa]!.x, 0.13, -0.07, 0, el, d, 0, (sotto - su) / a - (vede(0.715, -0.47, d) + vede(0, 0.385, d)) / 2];
    }
    const n = liscia(officina.notte); // al buio la vista si alza verso il cielo
    return [0, misto(0.15, 0.27, n), -0.07, 0, misto(28, 17, n) * G, limita(0.88 / (tang * asp), (1.5 / (1 - fascia / a)) * 1.01, 2.5) * misto(1, 1.04, n), 0, fascia / a];
  };
  const inquadra = (v: Vista): number[] => {
    // La parte libera dello schermo: a sinistra del pannello, oppure sopra.
    const su = stretta ? 16 : 24, lib = stretta ? { x: 0, y: pannelloA, l, a: a - pannelloA - su } : { x: 0, y: fascia, l: l - pannelloL, a: a - fascia - su };
    const d = Math.max(v.alta / 2 / tang / (lib.a / a), v.largo / 2 / (tang * (l / a)) / (lib.l / l)) * 1.1;
    return [...v.mira, v.angolo, v.alto, d, (2 * (lib.x + lib.l / 2)) / l - 1, (2 * (lib.y + lib.a / 2)) / a - 1];
  };
  const camera8 = new Inseguitore([0, 0.2, -0.1, 0, 40 * G, 3, 0, 0]);
  const punta = (x: Float64Array) => {
    const az = x[3]! + girX, el = limita(x[4]! + girY, 0.05, 1.45), d = x[5]!, m = [x[0]!, x[1]!, x[2]!] as const;
    camera.position.set(m[0] + d * Math.cos(el) * Math.sin(az), m[1] + d * Math.sin(el), m[2] + d * Math.cos(el) * Math.cos(az));
    camera.lookAt(new Vec3(...m)); camera.perspective({ aspect: l / a });
    // Il centro dell'immagine si sposta verso la parte libera dello schermo.
    camera.projectionMatrix[8] = -x[6]!; camera.projectionMatrix[9] = -x[7]!; camera.updateMatrixWorld();
  };

  const misura = () => {
    tela.style.width = tela.style.height = ''; // ogl scrive le sue misure sulla tela: valgono quelle del foglio di stile
    l = tela.clientWidth || innerWidth; a = tela.clientHeight || innerHeight; stretta = palco.stretta = l < 1000 && l / a < 1.25;
    palco.renderer.dpr = Math.min(devicePixelRatio, 2) * qualita; palco.renderer.setSize(l, a); tela.style.width = tela.style.height = '';
    fascia = $<HTMLElement>('.barra').offsetHeight;
    const p = attiva && pannelli.get(attiva.id); pannelloL = p ? p.offsetWidth + 24 : 0; pannelloA = p ? p.offsetHeight - giu : 0;
    // L'insegna: centro del segno e metri per unità del disegno. Con il nome è larga 735 unità.
    if (stretta) insegna.metti(-0.268, 0.605, 0.00088); else insegna.metti(-0.7, 0.402, 0.00099);
    schermi.finestra(l, a);
    if (attiva) { const d = inquadra(attiva.vista)[5]!; for (const v of schermi.tutti) v.atteso = ((v === schermi.tavoletta && stretta ? v.a : v.l) / (2 * tang * d)) * a; }
  };
  let qualita = 1;

  // ---- Aprire e chiudere ---------------------------------------------------------------------------------------------------
  let daFuoco: HTMLElement | null = null;
  const prepara = (v: Voce) => { if (!viva) return Promise.resolve(); if (!pronte.has(v.id)) pronte.set(v.id, v.prepara?.().catch((e) => { pronte.delete(v.id); console.warn(e); }) ?? Promise.resolve()); return pronte.get(v.id)!; };
  const mostra = (id: string | null, gesto = false, da: 'tocco' | 'lato' | '' = '') => {
    if (!viva) return;
    const nuova = voce(id); if (nuova === attiva) return;
    const prima = attiva; attiva = nuova; indica(null); coda = []; quiete = 0; ritorno = 5.6;
    if (schermi.grande) schermi.riduci();
    if (prima) { if (prima.id === 'lego') officina.razzo.annulla(); for (const x of schermi.tutti) x.chiudi(); const p = pannelli.get(prima.id)!; p.classList.remove('aperto'); p.inert = true; p.style.translate = p.style.transition = ''; giu = 0; }
    radice.classList.toggle('aperta', !!attiva);
    legami.forEach((x) => { if (x.hash === `#${attiva?.id}`) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    if (attiva) {
      const v = attiva, p = pannelli.get(v.id)!; p.inert = false; p.classList.add('aperto'); p.scrollTop = 0; if (v.q <= 0) { v.t = 0; v.q = v.gia?.() ?? 0; } aperte.add(v.id);
      if (v.id in siti) schermi.di(v.id).apri(siti[v.id as IdSito]);
      void prepara(v); if (gesto) { daFuoco ??= document.activeElement as HTMLElement; $<HTMLElement>('h2', p).focus({ preventScroll: true }); }
      if (da !== 'tocco') tappa = TAPPE.findIndex((x) => x.voci.includes(v.id)); // un oggetto toccato era già in vista: alla chiusura la vista torna lì
      if (v.id === 'musica' && gesto && da !== 'lato') suono.accendi(); // dentro il clic, o Safari non la fa partire
    } else { daFuoco?.focus({ preventScroll: true }); daFuoco = null; }
    if (attiva) suono.tocca(attiva.id); else if (prima) suono.tocca(prima.id, 0.88, 0.55); // alla chiusura lo stesso oggetto, più piano
    misura(); sveglia();
  };
  // «Riduci» torna indietro anche nella cronologia, tranne quando nel sito si è cambiata pagina: allora il passo indietro è del sito.
  let passi = 0; const riduci = () => { if (!schermi.grande) return; const pulita = history.state?.grande && history.length === passi; schermi.riduci(); if (pulita) history.back(); };
  $('.cornice button').addEventListener('click', riduci);
  document.querySelectorAll<HTMLButtonElement>('[data-tutto]').forEach((b) => b.addEventListener('click', () => {
    history.pushState({ grande: 1 }, '', location.href); passi = history.length; schermi.ingrandisci(schermi.di(b.closest('section')!.id));
  }));
  const vai = (id: string | null, da: 'tocco' | '' = '') => { if ((attiva?.id ?? null) === id) return; history.pushState(null, '', id ? `#${id}` : location.pathname + location.search); mostra(id, true, da); };
  /** L'oggetto accanto a quello aperto. Nella cronologia ne prende il posto: il tasto indietro riporta alla scrivania. */
  const accanto = (verso: number) => (attiva ? FILA[FILA.indexOf(attiva.id) + verso] ?? null : null);
  const passaA = (id: string) => { history.replaceState(history.state, '', `#${id}`); mostra(id, true, 'lato'); };
  addEventListener('popstate', () => {
    schermi.riduci(); mostra(location.hash.slice(1) || null, true);
    const t = schermi.torna; schermi.torna = null; if (t && !history.state?.grande) window.setTimeout(() => t.focus({ preventScroll: true })); // il passo indietro toglie il fuoco
  });
  addEventListener('hashchange', () => mostra(location.hash.slice(1) || null, true));
  document.addEventListener('click', (e) => {
    const x = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!viva || !x || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); const id = x.hash.slice(1); if (id) daFuoco = x; vai(voce(id) ? id : null);
  });
  // L'elenco delle voci si vede solo a chi usa la tastiera: il fuoco che torna indietro dopo un clic o la rotella non lo apre.
  const tasti = (si: boolean) => radice.classList.toggle('tasti', si);
  addEventListener('keydown', (e) => { if (e.key === 'Tab') tasti(true); }, true);
  for (const x of ['pointerdown', 'wheel'] as const) addEventListener(x, () => tasti(false), { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (officina.raggi.acceso) { officina.raggi.metti(false); return; } if (!attiva) return; if (schermi.grande) riduci(); else vai(null); });

  // ---- Giorno e sera ---------------------------------------------------------------------------------------------------------
  let sera = ora === 'sera' ? 1 : 0, cambio = -9, inCambio = false;
  const scriviOra = () => { radice.dataset.ora = ora; tastoLuce.setAttribute('aria-pressed', String(ora === 'sera')); $<HTMLElement>('span', tastoLuce).textContent = officina.rotta ? t('Ripara', 'Mend') : ora === 'sera' ? t('Giorno', 'Day') : t('Sera', 'Evening'); radice.toggleAttribute('data-buio', officina.rotta); try { sessionStorage.setItem('ora', ora); } catch { /* senza memoria vale il tema del sistema */ } $<HTMLMetaElement>('meta[name=theme-color]').content = ora === 'sera' ? colori.notte : colori.muro; };
  const cambiaOra = async () => {
    if (inCambio) return; if (officina.rotta) { officina.globo.ripara(); sveglia(); return; } const nuova: Ora = ora === 'sera' ? 'giorno' : 'sera'; inCambio = true;
    try { await palco.accendi(nuova); ora = nuova; cambio = adesso(); scriviOra(); suono.tocca('lampada'); } catch (e) { console.warn(e); } finally { inCambio = false; }
    sveglia();
  };
  /** Un clic sulla lampada: la accende o la spegne. Troppi, troppo in fretta, e il vetro cede. */
  const premiLampada = () => {
    if (!officina.batti(camera.position)) { void cambiaOra(); return; }
    ora = 'sera'; cambio = -9; scriviOra(); indica(null); void palco.accendi('sera').catch(() => {}); sveglia();
  };
  tastoLuce.addEventListener('click', () => void cambiaOra()); document.querySelector('[data-cosa=lampada]')?.addEventListener('click', premiLampada); scriviOra();

  // ---- Puntatore ---------------------------------------------------------------------------------------------------------------
  const raggio = (e: { clientX: number; clientY: number }): Raggio => {
    const r = tela.getBoundingClientRect(), o = new Vec3().copy(camera.position), d = new Vec3(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, 0.5);
    camera.unproject(d); d.sub(o).normalize(); return { o, d };
  };
  const colpisce = (g: Raggio, [m, n]: [Terna, Terna], largo: number) => {
    let da = 0, al = 99;
    for (let i = 0; i < 3; i++) { const x = 1 / g.d[i]!, p = (m[i]! - largo - g.o[i]!) * x, q = (n[i]! + largo - g.o[i]!) * x; da = Math.max(da, Math.min(p, q)); al = Math.min(al, Math.max(p, q)); }
    return al >= da ? da : Infinity;
  };
  type Meta = Voce | Cosa | 'luce' | null;
  const cosa = (v: Meta): v is Cosa => !!v && v !== 'luce' && 'sotto' in v;
  const sotto = (g: Raggio, largo: number): Meta => {
    let chi: Meta = null, t = Infinity;
    for (const v of voci) if (v !== attiva) for (const s of v.scatole) { const d = colpisce(g, s, largo); if (d < t) { t = d; chi = v; } }
    for (const s of LAMPADA) { const d = colpisce(g, s, 0); if (d < t) { t = d; chi = 'luce'; } }
    if (!attiva) chi = officina.sotto(g, t) ?? chi; // con un oggetto aperto le cose piccole non rispondono
    return chi;
  };
  /** Il logo sul muro, se niente gli sta davanti. */
  const suLogo = (g: Raggio) => { const t = (-0.47 - g.o.z) / g.d.z; return t > 0 && insegna.tocca(g.o.x + g.d.x * t, g.o.y + g.d.y * t); };
  /** A che distanza il raggio incontra l'oggetto aperto, dov'è adesso. `largo` è il margine in metri. */
  const suCorpo = ({ m, da, a: al }: Corpo, g: Raggio, largo: number) => {
    const inv = new Mat4().inverse(m.worldMatrix), o = new Vec3().copy(g.o).applyMatrix4(inv), d = new Vec3().copy(g.o).add(g.d).applyMatrix4(inv).sub(o), k = [0, 1, 2].map((i) => largo / Math.hypot(...[0, 1, 2].map((j) => m.worldMatrix[i * 4 + j]!)));
    return colpisce({ o, d }, [da.map((x, i) => x - k[i]!) as Terna, al.map((x, i) => x + k[i]!) as Terna], 0);
  };
  /** Vero se sotto il puntatore c'è l'oggetto aperto: ciò che gli sta dietro non deve rispondere. */
  const suAttiva = (g: Raggio, largo: number) => {
    if (!attiva) return false; const v = attiva;
    const qui = Math.min(...(v.corpi ?? []).map((c) => suCorpo(c, g, largo)), ...(v.corpi && v.id !== 'zenit' && v.id !== 'batteria' ? [] : v.scatole).map((s) => colpisce(g, s, largo)));
    if (qui === Infinity) return false;
    return !voci.some((x) => x !== v && x.scatole.some((s) => colpisce(g, s, 0) < qui));
  };
  let sopra: Meta = null, brilla = 0, nominata: Voce | null = null, cerca = 0, cercaFino = -9, lampada = 0;
  const pezziLampada = [palco.pezzi.lampada!, palco.pezzi.globo!];
  /** L'oggetto fa il suo gesto. Non lo ripete subito: un puntatore che trema sul bordo lo farebbe ripartire di continuo. */
  const chiama = (v: Voce, attesa = 0) => { const o = adesso(); if (v.c >= 0 || v.q > 0 || o - v.fine < attesa) return; v.c = 0; v.f = 1; v.comincia?.(o); };
  /** Il sito di un oggetto che si sta per aprire: si prepara subito. */
  const scalda = (id: string) => { if (id in siti) schermi.scalda(siti[id as IdSito]); };
  const indica = (v: Meta) => {
    if (cosa(v)) cartello.textContent = v.nome; if (v === sopra) return; if (cosa(sopra)) sopra.punta(false); if (cosa(v)) v.punta(true); sopra = v; sveglia(); if (v && v !== 'luce' && !cosa(v)) { scalda(v.id); if (!attiva) chiama(v, 1.2); }
    tela.style.cursor = v ? 'pointer' : ''; cartello.classList.toggle('su', !!v && !attiva);
    if (!v || cosa(v)) return;
    illumina(v === 'luce' ? LAMPADA : v.scatole);
    cartello.textContent = v === 'luce' ? officina.rotta ? t('Ripara la lampada', 'Mend the lamp') : (ora === 'sera' ? t('Spegni la lampada', 'Turn the lamp off') : t('Accendi la lampada', 'Turn the lamp on')) : nome(v);
  };
  const nome = (v: Voce) => legami.find((x) => x.hash === `#${v.id}`)!.textContent!.trim();
  const illumina = (s: [Terna, Terna][]) => { const k = palco.scatola; k.da.value = [0, 1, 2].map((i) => Math.min(...s.map((x) => x[0][i]!)) - 0.006); k.a.value = [0, 1, 2].map((i) => Math.max(...s.map((x) => x[1][i]!)) + 0.006); };
  legami.forEach((x) => { const v = voce(x.hash.slice(1)); for (const t of ['pointerenter', 'focus']) x.addEventListener(t, () => { if (!attiva) indica(v); if (v) { scalda(v.id); void prepara(v); } }); for (const t of ['pointerleave', 'blur']) x.addEventListener(t, () => indica(null)); });

  // ---- Dito: di lato si va lungo la scrivania, giù si chiude il pannello, un tocco apre. Vale uguale sulla scena e sul pannello. -------------
  type Gesto = { x: number; y: number; ux: number; uy: number; t: number; vx: number; vy: number; asse: '' | 'x' | 'y'; prof: number; da: number };
  let gesto: Gesto | null = null;
  const comincia = (e: { clientX: number; clientY: number }, t: number, prof: number): Gesto => ({ x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY, t, vx: 0, vy: 0, asse: '', prof, da: tappa });
  /** Quanto è lontano dalla camera il punto toccato, sul piano o sul muro: così resta sotto il dito. */
  const lontano = (g: Raggio) => { if (attiva) return camera8.x[5]!; const el = camera8.x[4]!, t = Math.min(g.d.y < 0 ? -g.o.y / g.d.y : 9, g.d.z < 0 ? (-0.47 - g.o.z) / g.d.z : 9); return limita(t * -(g.d.y * Math.sin(el) + g.d.z * Math.cos(el)), 1, 4); };
  const segue = (s: Gesto, e: { clientX: number; clientY: number }, t: number) => {
    const dx = e.clientX - s.ux, dy = e.clientY - s.uy, dt = Math.max(1, t - s.t); s.ux = e.clientX; s.uy = e.clientY; s.t = t;
    s.vx = misto(s.vx, dx / dt, 0.5); s.vy = misto(s.vy, dy / dt, 0.5);
    if (s.asse === 'x') {
      // Oltre l'ultimo oggetto la scrivania cede sempre meno.
      const m = (-dx / a) * 2 * tang * s.prof, via = s.x - s.ux, x = camera8.x[0]!, fine = attiva ? !accanto(Math.sign(via)) && dx * via < 0 : m > 0 ? x > TAPPE.at(-1)!.x : x < TAPPE[0]!.x, k = fine ? 0.28 : 1, az = camera8.x[3]!;
      camera8.sposta(0, x + m * k * Math.cos(az)); camera8.sposta(2, camera8.x[2]! - m * k * Math.sin(az));
    } else if (s.asse === 'y' && attiva) { const p = pannelli.get(attiva.id)!; giu = limita(s.uy - s.y, 0, p.offsetHeight); p.style.transition = 'none'; p.style.translate = `0 ${giu}px`; pannelloA = p.offsetHeight - giu; }
    sveglia();
  };
  const molla = (s: Gesto, t: number, annulla = false) => {
    if (t - s.t > 70) s.vx = s.vy = 0; const via = s.x - s.ux, v = (-s.vx * 1000 / a) * 2 * tang * s.prof; sveglia();
    if (s.asse === 'x') {
      camera8.lancia(0, limita(v, -3, 3)); ritorno = 9;
      if (attiva) { const altro = accanto(Math.sign(via)); if (!annulla && altro && s.vx * via <= 0 && (Math.abs(via) > l * 0.24 || Math.abs(s.vx) > 0.35)) passaA(altro); }
      else { const x = camera8.x[0]! + (annulla ? 0 : v * 0.2); let k = 0; TAPPE.forEach((q, i) => { if (Math.abs(q.x - x) < Math.abs(TAPPE[k]!.x - x)) k = i; }); tappa = limita(k, s.da - 1, s.da + 1); if (tappa !== s.da) presenta(0.55); }
    } else if (s.asse === 'y' && attiva) {
      const p = pannelli.get(attiva.id)!; if (!annulla && (s.vy > 0.45 || (giu > p.offsetHeight * 0.3 && s.vy > -0.2))) { vai(null); return; }
      giu = 0; pannelloA = p.offsetHeight; p.style.transition = 'translate 0.45s var(--esce)'; p.style.translate = ''; window.setTimeout(() => { if (!giu) p.style.transition = ''; }, 460);
    }
  };
  for (const p of pannelli.values()) {
    p.addEventListener('touchstart', (e) => { gesto = e.touches.length === 1 && !(e.target as Element).closest('input') ? { ...comincia(e.touches[0]!, e.timeStamp, camera8.x[5]!), da: p.scrollTop } : null; }, { passive: true });
    p.addEventListener('touchmove', (e) => {
      const s = gesto, c = e.touches[0]!; if (!s) return;
      if (!s.asse) {
        const dx = c.clientX - s.x, dy = c.clientY - s.y; if (Math.hypot(dx, dy) < 7) return;
        // In giù il pannello segue il dito solo se il testo è già all'inizio; altrimenti scorre il testo.
        if (Math.abs(dx) > Math.abs(dy) * 1.2) s.asse = 'x'; else if (stretta && dy > 0 && s.da <= 0) s.asse = 'y'; else { gesto = null; return; }
        s.x = s.ux = c.clientX; s.y = s.uy = c.clientY; s.t = e.timeStamp;
      }
      if (e.cancelable) e.preventDefault(); segue(s, c, e.timeStamp);
    }, { passive: false });
    for (const x of ['touchend', 'touchcancel'] as const) p.addEventListener(x, (e) => { const s = gesto; gesto = null; if (s?.asse) molla(s, e.timeStamp, x === 'touchcancel'); });
  }

  let preso: Voce | null = null; // l'oggetto di cui il dito tiene un foglio
  let premuto: (Gesto & { id: number; mosso: boolean; dito: boolean; su: boolean; nato: number }) | null = null, mx = 0, my = 0;
  /** Con la lente accesa il dito muove la lente e niente altro; il mouse continua a toccare. */
  const conLente = (e: PointerEvent) => { officina.raggi.sposta(e.clientX, e.clientY); return officina.raggi.acceso && e.pointerType !== 'mouse'; };
  tela.addEventListener('pointerdown', (e) => { if (premuto) return; if (conLente(e)) { tela.setPointerCapture(e.pointerId); sveglia(); return; } tela.setPointerCapture(e.pointerId); const g = raggio(e), dito = e.pointerType !== 'mouse', v = sotto(g, dito ? 0.014 : 0.004); premuto = { ...comincia(e, e.timeStamp, lontano(g)), id: e.pointerId, mosso: false, dito, su: suAttiva(g, 0.014), nato: adesso() }; attiva?.premi?.(g, e.timeStamp / 1000); insegna.premuta = !suAttiva(g, 0.004) && !v && suLogo(g); if (v && v !== 'luce' && !cosa(v)) scalda(v.id); preso = attiva?.prende?.(g) ? attiva : null; if (!attiva) cercaFino = adesso() + 1.8; sveglia(); });
  tela.addEventListener('pointermove', (e) => {
    sveglia(); if (conLente(e)) return;
    if (e.pointerType === 'mouse') { if (!attiva) cercaFino = adesso() + 1.8; mx = (e.clientX / l) * 2 - 1; my = (e.clientY / a) * 2 - 1; if (!premuto) { const g = raggio(e); indica(attiva ? (attiva.punta?.(g) ? attiva : null) : sotto(g, 0.004)); insegna.sopra = !sopra && !suAttiva(g, 0.004) && suLogo(g); if (insegna.sopra) tela.style.cursor = 'pointer'; else if (!sopra) tela.style.cursor = ''; } }
    if (!premuto || e.pointerId !== premuto.id) return;
    const p = premuto, dx = e.clientX - p.ux, dy = e.clientY - p.uy, dt = Math.max(1, e.timeStamp - p.t);
    if (!p.mosso) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 8) return; p.mosso = true; if (p.dito) indica(null);
      const lato = Math.abs(e.clientX - p.x) > Math.abs(e.clientY - p.y), scorre = attiva?.trascina && (p.su || !p.dito);
      // Con il mouse, davanti a un oggetto aperto, la vista gira da sola: trascinare vale solo per ciò che scorre.
      if (!preso && (stretta || (p.dito && attiva)) && !(scorre && !lato)) p.asse = lato ? 'x' : stretta ? 'y' : '';
      Object.assign(p, { x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY, t: e.timeStamp }); if (!preso) return;
    }
    if (p.asse) { segue(p, e, e.timeStamp); return; }
    Object.assign(p, { ux: e.clientX, uy: e.clientY, t: e.timeStamp });
    if (preso) preso.muove!(raggio(e), dt / 1000); else if (attiva?.trascina && (p.su || !p.dito)) attiva.trascina(-dy / a);
    else if (attiva && !p.dito) { mx = limita(mx - (dx / l) * 2.4, -1.4, 1.4); my = limita(my - (dy / a) * 2.4, -1.2, 1.2); }
  });
  const lascia = (e: PointerEvent, annulla = false) => {
    if (!premuto || e.pointerId !== premuto.id) return; const p = premuto; premuto = null; insegna.premuta = false; sveglia(); preso?.lascia!(annulla || !p.mosso); preso = null; if (e.pointerType === 'mouse') attiva?.punta?.(raggio(e));
    if (p.dito) indica(null); if (p.asse) molla(p, e.timeStamp, annulla);
    if (p.mosso || annulla) return;
    const g = raggio(e), largo = e.pointerType === 'mouse' ? 0.004 : 0.014; if (attiva?.tocca?.(g) || suAttiva(g, largo)) return;
    const v = sotto(g, largo);
    if (!v && suLogo(g)) { insegna.gira(); suono.tocca('logo'); if (attiva) vai(null); return; } // il logo riporta alla scrivania
    if (v === 'luce') premiLampada(); else if (cosa(v)) { v.tocca(g); cartello.textContent = v.nome; } else if (v) { daFuoco = legami.find((x) => x.hash === `#${v.id}`) ?? null; vai(v.id, attiva ? '' : 'tocco'); } else if (attiva && !attiva.scatole.some((s) => colpisce(g, s, 0.05) < 9)) vai(null);
  };
  tela.addEventListener('pointerup', (e) => lascia(e)); tela.addEventListener('pointercancel', (e) => lascia(e, true));
  tela.addEventListener('pointerleave', () => { indica(null); cercaFino = -9; attiva?.punta?.(null); insegna.sopra = false; if (!premuto) mx = my = 0; });

  // ---- Rotella: in avanti si entra, prima nell'oggetto e poi nel sito a tutto schermo; all'indietro si esce ------------------------
  // Chi entra con la rotella può continuare a usarla per salire o tornare indietro. Appena il puntatore si sposta, la rotella è del sito.
  let conto = 0, scatto = 0, mosso = 0, verso = 0, guida: { x: number; y: number } | null = null;
  const guidata = (p: typeof guida) => { guida = p; radice.classList.toggle('rotella', !!p); };
  addEventListener('pointermove', (e) => { if (guida && Math.hypot(e.clientX - guida.x, e.clientY - guida.y) > 8) guidata(null); }, { passive: true });
  /** Vero se sotto il puntatore c'è un testo che può ancora scorrere in quella direzione: la rotella è sua. */
  const scorreDi = (e: Element | null, dy: number) => { for (; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY) && (dy < 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1)) return true; return false; };
  addEventListener('wheel', (e) => {
    if (!viva || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? a : 1), ferma = e.timeStamp - scatto > 110, da = e.timeStamp - mosso, g = raggio(e); scatto = e.timeStamp;
    if (!guida && attiva?.trascina && !schermi.grande && !schermi.fermo && suAttiva(g, 0.004)) { attiva.trascina(limita(dy, -160, 160) / a); conto = 0; sveglia(); return; }
    // Un secondo passo nello stesso verso vuole la rotella ferma e l'oggetto arrivato: lo slancio di un trackpad non ne fa due. Ripensarci è subito.
    if (mosso && !(dy * verso < 0 ? da > 200 : ferma && da > 900)) return; mosso = 0;
    if (!guida && scorreDi(e.target as Element, dy)) { conto = 0; return; }
    conto = (ferma || conto * dy < 0 ? 0 : conto) + dy; if (Math.abs(conto) < 40) return;
    const avanti = conto < 0; verso = conto; conto = 0;
    if (!avanti) { if (schermi.grande) riduci(); else if (attiva) vai(null); else return; }
    else if (attiva) { const b = $<HTMLButtonElement>('[data-tutto]', pannelli.get(attiva.id)!); if (schermi.grande || !b || !b.offsetParent) return; b.click(); }
    else { if (e.target !== tela) return; const v = [0.004, 0.03].map((m) => sotto(g, m)).find((x) => x && x !== 'luce' && !cosa(x)) as Voce | undefined; if (!v) return; daFuoco = legami.find((x) => x.hash === `#${v.id}`) ?? null; vai(v.id); }
    mosso = e.timeStamp; guidata(attiva ? { x: e.clientX, y: e.clientY } : null);
  }, { passive: true });

  // ---- Vapore: la tazza e la ciotola di ramen --------------------------------------------------------------------------------------------------------------------
  const { vapore } = await import('./ombreggiatori'), fumi = ([[0.245, 0.163, -0.135, 0.075, 0.17], [-0.29, 0.168, -0.145, 0.14, 0.21]] as const).map(([x, y, z, largo, alto], i) => {
    const p = palco.programma(vapore, { uT: { value: 0 }, uForza: { value: 0 } }, { trasparente: true }), n = palco.piano(p, largo, alto, palco.scena, 5); n.position.set(x, y, z); n.rotation.x = Math.PI / 2; return { u: p.uniforms, da: i * 37, i };
  });

  // Il globo acceso: la luce attorno, solo di sera.
  const { alone } = await import('./ombreggiatori'), brillio = palco.programma(alone, { uForza: { value: 1 } }, { trasparente: true }), luceAccesa = palco.piano(brillio, 0.496, 0.496, palco.scena, 6);
  luceAccesa.position.set(...LAMPADINA);

  // ---- Ciclo -----------------------------------------------------------------------------------------------------------------------
  let ultimo = 0, sveglioFino = 0, nata = adesso(), lente = 0, contati = 0, somma = 0;
  const sveglia = () => { sveglioFino = adesso() + (attiva ? 40 : 120); if (viva && !giro && !document.hidden && !schermi.coperto) { ultimo = 0; giro = requestAnimationFrame(disegna); } };
  const dritto = giraX(Math.PI / 2);
  /** Il punto del muro sotto il mouse, e dove cade sullo schermo un punto del muro: servono al cielo. */
  let puntato: [number, number] | null = null, tastiAccesi = false; tela.addEventListener('pointermove', (e) => { const g = raggio(e), k = (-0.47 - g.o.z) / g.d.z; puntato = k > 0 && !sopra ? [g.o.x + g.d.x * k, g.o.y + g.d.y * k] : null; }); tela.addEventListener('pointerleave', () => { puntato = null; });
  const visto = (x: number, y: number): [number, number] | null => { const p = new Vec3(x, y, -0.47); camera.project(p); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? [((p.x + 1) / 2) * l, ((1 - p.y) / 2) * a] : null; };
  // ---- Richiami: che cosa si può aprire -----------------------------------------------------------------------------------------------
  // All'arrivo ogni oggetto dice il suo nome e fa il suo gesto, uno dopo l'altro; sul telefono, quelli della tappa in vista, la prima
  // volta che ci si arriva. Poi, finché nessuno apre qualcosa, uno alla volta ogni tanto: prima quelli non ancora aperti.
  const TURNO = ['zenit', 'batteria', 'napkin', 'giappone', 'bucklet', 'musica', 'chi-sono', 'docs', 'lego', 'contatti', 'plugin'], PASSO = 0.8, PAUSA = 1.5;
  let coda: Voce[] = [], codaT = 0, quiete = 0, turno = 0; // i tempi avanzano con i fotogrammi: su un telefono lento nessun nome viene saltato
  const detti = new Set<string>(), aperte = new Set<string>(), indicatore = $<HTMLElement>('.tappe');
  const presenta = (attesa: number) => { coda = (stretta ? TAPPE[tappa]!.voci : FILA).filter((id) => !detti.has(id)).map((id) => voce(id)!); codaT = -attesa; quiete = 0; };
  const aChiTocca = () => {
    const qui = TURNO.filter((id) => !stretta || TAPPE[tappa]!.voci.includes(id)), nuove = qui.filter((id) => !aperte.has(id)), tra = nuove.length ? nuove : qui;
    for (let i = 0; i < TURNO.length; i++) { const id = TURNO[turno++ % TURNO.length]!; if (tra.includes(id)) return voce(id)!; }
    return voce(tra[0]!)!;
  };
  /** Il gesto di un oggetto, sopra la sua posa. Se qualcosa si apre, si spegne in un attimo. */
  const gesticola = (v: Voce, dt: number, o: number, ferma: boolean) => {
    if (v.c < 0) return; v.c += dt; if (attiva) v.f = limita(v.f - dt / 0.28); const finito = v.c >= v.gesto || v.f <= 0;
    if (ferma) v.posa(0, 0, o); v.cenno(finito ? v.gesto : v.c, finito ? 0 : v.f, o); if (finito) { v.c = -1; v.fine = o; }
  };
  /** Quanto è acceso un oggetto mentre fa il suo gesto. */
  const acceso = (v: Voce) => (v.c < 0 ? 0 : liscia(tratto(v.c, 0, 0.3)) * (1 - liscia(tratto(v.c, v.gesto - 0.55, v.gesto))));

  /** Un passo di tutta la scena: luce, camera, oggetti. Dice quanto manca alla camera per arrivare. */
  function muovi(dt: number, o: number) {
    // Luce: la lampada sfarfalla due volte prima di restare accesa, il giorno se ne va con calma.
    const m = ora === 'sera' ? 1 : 0; sera += limita(m - sera, -dt / 0.9, dt / 0.9);
    const da = o - cambio, sfarfalla = ora === 'sera' && da < 0.42 ? (da < 0.07 ? 0.5 : da < 0.16 ? 0.08 : da < 0.24 ? 0.8 : da < 0.32 ? 0.3 : 1) : 1, spenta = officina.notte;
    const nasce = liscia(limita((o - nata) / 0.9)), e = liscia(sera);
    // Con la lampada rotta resta la luna: la luce del giorno, poca. Il colore lo cambia `buio` in ombreggiatori.ts.
    palco.ora.value = [misto(1 - e, 0.17, spenta) * nasce, (ora === 'sera' ? Math.max(e, da < 0.42 ? 0.55 : 0) * sfarfalla : e) * nasce * (1 - spenta) * (1 - 0.25 * officina.globo.tesa * (0.5 + 0.5 * Math.sin(o * 60)))];
    palco.tinta.value = TINTE.giorno.map((x, i) => (x * (1 - e) + TINTE.sera[i]! * e) * nasce * misto(1, [0.40, 0.49, 0.64][i]!, spenta)); luceCarta.value = palco.tinta.value[1]!; luceSchermo.value = misto(1, 0.78, e) * nasce;
    insegna.passo(dt, o - nata, m);

    // Camera
    const meta = attiva ? inquadra(attiva.vista) : casa(), tenuta = (premuto ?? gesto)?.asse;
    if (tenuta === 'x') { meta[0] = camera8.x[0]!; meta[2] = camera8.x[2]!; } // la vista è attaccata al dito
    const resta = camera8.passo(meta, tenuta === 'y' ? 18 : attiva ? 7 : ritorno, dt);
    if (stretta && !attiva) { const x = camera8.x[0]!, i = x < TAPPE[1]!.x ? 0 : 1; indicatore.style.setProperty('--dove', limita(i + (x - TAPPE[i]!.x) / (TAPPE[i + 1]!.x - TAPPE[i]!.x), -0.2, 2.2).toFixed(2)); }
    if (stretta) insegna.metti(-0.268, 0.605 + 0.4 * liscia(voce('lego')!.q), 0.00088); // davanti alla mensola il nome sale e le lascia il posto
    if (premuto?.dito && !premuto.mosso && !sopra && !attiva && o - premuto.nato > 0.09) indica(sotto(raggio({ clientX: premuto.x, clientY: premuto.y }), 0.014));
    const ampio = schermi.fermo ? 0 : attiva ? 0.07 : 0.045, k = 1 - Math.exp(-5 * dt); girX += (mx * ampio - girX) * k; girY += (my * ampio * 0.7 - girY) * k;
    const [tx, ty] = officina.tremito(o); girX += tx; girY += ty; punta(camera8.x);

    // Oggetti
    ombre.inizia();
    for (const v of voci) {
      const su = v === attiva, prima = v.q; v.q = limita(v.q + (su ? dt / 0.95 : -dt / 0.7)); if (su) v.t += dt; else if (v.q <= 0) v.t = 0;
      v.sempre?.(dt); const muove = v.q > 0 || prima > 0; if (muove) v.posa(v.q, v.t, o); gesticola(v, dt, o, !muove);
    }
    (voce('lego') as Lego).smontati().forEach((x, i) => modelli[i]?.toggleAttribute('data-smontato', x));
    schermi.passo(dt, resta, e);
    officina.passo(dt, o, sopra === 'luce' && !attiva ? 0.25 : 0, puntato, visto, l, a); officina.raggi.passo(dt, l, a, raggio); if (officina.notte > 0 && palco.tasti.value[1]! < officina.notte) palco.tasti.value = [1, officina.notte * 0.8]; else if (tastiAccesi && !officina.notte) palco.tasti.value = [0, 0]; tastiAccesi = officina.notte > 0;
    ombre.finisci(); const forte = suono.livello(); palco.spinta.value += (forte * (0.008 + 0.005 * Math.sin(o * 61)) - palco.spinta.value) * (1 - Math.exp(-36 * dt));

    // Chi si presenta: prima la fila dell'arrivo, poi uno ogni tanto. Con il puntatore su un oggetto o il dito sullo schermo si aspetta.
    const occupato = !!(attiva || sopra || officina.rotta || officina.raggi.acceso || officina.parla || premuto || gesto); let nomina: Voce | null = null, quanto = 0;
    if (coda.length && !occupato) {
      codaT += dt; const n = Math.floor(codaT / PASSO), v = codaT >= 0 ? coda[n] : undefined;
      if (n >= coda.length) coda = []; else if (v) { if (!detti.has(v.id)) { detti.add(v.id); chiama(v); } nomina = v; quanto = Math.sin((codaT / PASSO - n) * Math.PI); }
    } else if (!occupato) {
      const chi = voci.find((v) => v === nominata && v.c >= 0); if (chi) { nomina = chi; quanto = acceso(chi); quiete = 0; }
      else if ((quiete += dt) > PAUSA && o < sveglioFino && !voci.some((v) => v.c >= 0 || v.q > 0)) { nomina = aChiTocca(); chiama(nomina); quiete = 0; }
    }
    if (nomina !== nominata) { nominata = nomina; cartello.style.transition = nomina ? 'none' : ''; cartello.style.opacity = ''; if (nomina) { cartello.textContent = nome(nomina); illumina(nomina.scatole); } }
    if (nomina) { brilla = quanto * 0.5; cartello.style.opacity = limita(quanto * 2.4).toFixed(2); } else brilla += ((sopra && !attiva ? 0.42 : 0) - brilla) * (1 - Math.exp(-12 * dt));
    // L'alone: pieno sull'oggetto indicato e su chi fa il suo gesto, tenue su tutti mentre il puntatore cerca.
    const via = 1 - Math.exp(-(attiva ? 14 : 8) * dt); cerca += ((!attiva && o < cercaFino ? 0.55 : 0) - cerca) * via;
    for (const v of voci) v.lume += ((attiva ? 0 : Math.max(cerca, v === sopra ? 1 : 0, acceso(v) * v.f)) - v.lume) * via;
    lampada += ((attiva ? 0 : Math.max(cerca, sopra === 'luce' ? 1 : 0)) - lampada) * via; for (const c of officina.cose) c.lume += ((attiva ? 0 : Math.max(cerca, c === sopra ? 1 : 0)) - c.lume) * via;
    palco.scatola.forza.value = brilla;
    for (const f of fumi) { f.u.uT!.value = o + f.da; f.u.uForza!.value = (f.i ? misto(0.24, 0.5, Math.max(voce('giappone')!.q * 0.6, acceso(voce('giappone')!))) : 0.32 * officina.caffe.fumo) * nasce; }
    luceAccesa.quaternion.copy(camera.quaternion).multiply(dritto); luceAccesa.visible = palco.ora.value[1]! > 0.01;
    return resta;
  }

  function immagine() {
    richiami.disegna([...voci.map((v) => ({ pezzi: v.sagoma, quanto: v.lume })), { pezzi: pezziLampada, quanto: lampada }, ...officina.cose.map((c) => ({ pezzi: c.sagoma, quanto: c.lume }))], l, a);
    palco.renderer.render({ scene: palco.scena, camera, frustumCull: false }); officina.raggi.disegna(l, a); officina.epoche.disegna(adesso());
  }

  function disegna(ms: number) {
    const t = ms / 1000, passato = ultimo ? t - ultimo : 0, corsa = officina.corsa, dt = (ultimo ? Math.min(0.05, passato) : 1 / 60) * corsa; giro = 0; ultimo = t; if (passato) salto += Math.min(0.05, passato) * (corsa - 1);
    // Se la scheda grafica non tiene il passo si abbassa la definizione, mai la fluidità.
    if (passato && passato < 0.4 && !schermi.tutti.some((v) => v.sito?.dentro)) { somma += passato; if (++contati === 45) { lente = somma / 45 > 0.024 ? lente + 1 : 0; if (lente >= 2 && qualita > 0.5) { qualita *= 0.8; lente = 0; misura(); } contati = somma = 0; } }
    const o = adesso(), resta = muovi(dt, o);
    const parla = !attiva && !sopra ? officina.parla : null, detto = parla ? null : sopra ?? nominata, piccola = parla?.dove ?? (cosa(detto) && !attiva ? detto.dove : null); cartello.classList.toggle('parla', !!parla);
    if (parla) cartello.textContent = parla.testo;
    if (piccola) { const p = new Vec3(...piccola); p.y += 0.012; camera.project(p); cartello.style.visibility = ''; cartello.style.transform = `translate(${limita(((p.x + 1) / 2) * l, 90, l - 90)}px, ${Math.max(64, ((1 - p.y) / 2) * a)}px) translate(-50%, -100%)`; }
    else if (detto && !cosa(detto) && !attiva) { const s = detto === 'luce' ? LAMPADA.slice(0, 1) : detto.scatole, p = new Vec3((s[0]![0][0] + s[0]![1][0]) / 2, Math.max(...s.map((x) => x[1][1])) + 0.014 + (detto === 'luce' ? 0 : detto.spazio ?? 0), Math.min(...s.map((x) => x[0][2]))); camera.project(p); cartello.style.visibility = !sopra && Math.abs(p.x) > 0.96 ? 'hidden' : ''; cartello.style.transform = `translate(${limita(((p.x + 1) / 2) * l, 80, l - 80)}px, ${Math.max(64, ((1 - p.y) / 2) * a)}px) translate(-50%, -100%)`; }
    if (schermi.coperto) return; // sotto un sito a tutto schermo non c'è niente da disegnare
    immagine();
    // Senza gesti, dopo due minuti (quaranta secondi con un oggetto aperto) la scena si ferma, appena niente si muove.
    if (!document.hidden && (o < sveglioFino || resta > 0.0005 || voci.some((v) => v.c >= 0) || officina.vive || suono.suona())) giro = requestAnimationFrame(disegna);
  }

  new ResizeObserver(() => { misura(); sveglia(); }).observe(tela); addEventListener('resize', () => { misura(); sveglia(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sveglia(); });
  addEventListener('musica', sveglia); addEventListener('colpo', sveglia);
  for (const p of pannelli.values()) p.inert = true;
  misura();
  // Arrivo: la camera scende verso il piano. Sul telefono parte da sinistra, così si capisce che la scrivania continua.
  const c = casa(); camera8.metti(stretta ? [TAPPE[0]!.x, c[1]!, c[2]!, 0, c[4]! + 6 * G, c[5]! * 1.12, 0, c[7]!] : [c[0]!, c[1]!, c[2]!, -7 * G, c[4]! + 9 * G, c[5]! * 1.22, 0, c[7]!]);
  if (location.hash.length > 1) { mostra(location.hash.slice(1)); camera8.metti(attiva ? inquadra((attiva as Voce).vista) : casa()); }
  nata = adesso(); if (!attiva) presenta(1.4); sveglia(); radice.classList.add('pronta');
  // Il resto si carica con calma, un'immagine alla volta.
  const poi = (f: () => void) => void (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 1200 }) : window.setTimeout(f, 400)); // al primo momento libero, ma senza aspettare per sempre
  const fila = voci.filter((v) => v.prepara && !pronte.has(v.id)).sort((v, w) => Number(w.id === 'plugin') - Number(v.id === 'plugin')); // prima le carte: le mostra il gesto del mazzo
  const prossima = () => { const v = fila.shift(); if (v) void prepara(v).then(() => poi(prossima)); else if (viva) void palco.accendi(ora === 'sera' ? 'giorno' : 'sera').catch(() => {}); };
  window.setTimeout(() => poi(prossima), 1600);
  // Anche i siti si preparano prima che servano, uno alla volta. Con una linea lenta o a consumo si aspetta il gesto.
  const linea = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!linea?.saveData && !/2g|3g/.test(linea?.effectiveType ?? '')) {
    const coda = (['docs', 'zenit', 'napkin', 'bucklet'] as const).filter((id) => siti[id].dentro); let fino = 0;
    const altro = () => { if (!viva) return; const ultimo = coda[fino - 1]; if (ultimo && !schermi.carico(siti[ultimo]) && adesso() < limite) { window.setTimeout(altro, 300); return; } const id = coda[fino++]; if (id) { limite = adesso() + 8; scalda(id); window.setTimeout(altro, 300); } };
    let limite = 0; window.setTimeout(() => poi(altro), 2400);
  }
  if (import.meta.env.DEV || 'prova' in radice.dataset) Object.assign(window, { scrivania: { officina, premiLampada, casa, avanza(s: number) { for (let i = 0; i < s * 60; i++) { salto += 1 / 60; muovi(1 / 60, adesso()); } sveglia(); }, palco, voci, pronte, schermi, camera8, vai, immagine, chiama: (id: string) => chiama(voce(id)!), cerca(s: number) { cercaFino = adesso() + s; }, calma() { coda = []; quiete = -1e9; for (const v of voci) if (v.c >= 0) v.c = v.gesto; }, get attiva() { return attiva?.id ?? null; }, get tappa() { return tappa; }, get qualita() { return qualita; } } });
}

if (radice.classList.contains('viva')) avvia().catch((e) => { console.warn('La scrivania 3D non è partita:', e); cedi((e as Error).message === 'scheda' ? 'scheda' : 'file', true); });
