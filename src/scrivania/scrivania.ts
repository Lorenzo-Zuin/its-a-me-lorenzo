/** La scrivania: camera, tocchi, pannelli e ciclo di disegno. Gli oggetti e le loro animazioni stanno in voci.ts. */
import { Palco, Vec3, giraX, type Ora } from './palco';
import { Ombre, PORTATILE, crea, luceCarta, type Raggio, type Vista, type Voce } from './voci';
import { Schermi, type Sito } from './schermi';
import colori from '@/marchio/colori.json';
import { Inseguitore, limita, liscia, misto } from './moto';
import * as fogli from './fogli';
import type { Terna } from './geometria';

const radice = document.documentElement, G = Math.PI / 180;
const $ = <T extends Element>(s: string, da: ParentNode = document) => da.querySelector<T>(s)!;
const tela = $<HTMLCanvasElement>('#scena'), cartello = $<HTMLElement>('.cartello'), tastoLuce = $<HTMLButtonElement>('[data-luce]');
const pannelli = new Map([...document.querySelectorAll<HTMLElement>('main > section')].map((p) => [p.id, p]));
const legami = [...document.querySelectorAll<HTMLAnchorElement>('.voci a')];

let ora: Ora = radice.dataset.ora === 'sera' ? 'sera' : 'giorno';
const TINTE: Record<Ora, Terna> = { giorno: [0.985, 0.965, 0.925], sera: [0.87, 0.82, 0.78] };

async function avvia() {
  const palco = new Palco(tela, matchMedia('(min-width: 1000px)').matches), ombre = new Ombre(palco), { camera } = palco;
  await Promise.all([palco.monta(ora), fogli.caratteri()]);

  let salto = 0; const adesso = () => performance.now() / 1000 + salto; // il salto serve solo alle prove
  let viva = true;
  let suono: typeof import('@/suoni/musica') | null = null; void import('@/suoni/musica').then((m) => { suono = m; });
  const brief = [...document.querySelectorAll('[data-brief] li')], schede = [...document.querySelectorAll<HTMLButtonElement>('[data-plugin] [role=tab]')];
  const leggiDati = JSON.parse($<HTMLScriptElement>('#dati').textContent!) as { righe: string[]; plugin: string[]; canali: { nome: string; testo: string }[]; siti: Record<'bucklet' | 'docs' | 'zenit', Sito> };
  const { insegna } = palco, schermi = new Schermi(palco, $('.schermi'), () => { contati = somma = 0; sveglia(); }), { siti } = leggiDati;
  const voci = crea(palco, ombre, schermi, { ...leggiDati, adesso, bande: () => suono?.bande() ?? [], segna: (n) => brief.forEach((b, i) => b.classList.toggle('fatto', i < n)), scegli: (i) => schede[i]?.click() });
  const voce = (id: string | null) => voci.find((v) => v.id === id) ?? null;
  const pronte = new Map<string, Promise<void>>();
  const LAMPADA: [Terna, Terna][] = [[[0.39, 0.42, -0.31], [0.63, 0.68, -0.05]], [[0.6, 0, -0.33], [0.7, 0.3, -0.2]]];
  schede.forEach((s, i) => s.addEventListener('click', () => { (voce('plugin') as Voce & { scelta: number }).scelta = i; }));

  await voce('docs')!.prepara!(); pronte.set('docs', Promise.resolve()); // il documento è già sulla cartellina

  // ---- Camera ------------------------------------------------------------------------------------------------------------
  let l = 1, a = 1, stretta = false, attiva: Voce | null = null, fascia = 0, pannelloL = 0, pannelloA = 0;
  let prova = false; // Docs Review: dal foglio al portatile, dove c'è l'app vera
  let pan = 0, panMeta = 0, panV = 0, girX = 0, girY = 0;
  const tang = Math.tan((36 * G) / 2);
  const casa = (): number[] => {
    const asp = l / a;
    if (stretta) { const d = limita(Math.max(0.335 / (tang * asp), (1.71 * a) / (a - fascia - 72)), 1.9, 2.8); return [panMeta, 0.13, -0.07, 0, 33 * G, d, 0, fascia / a - 0.05]; } // tra i pulsanti e la barra stanno il nome e il tappetino
    return [0, 0.15, -0.07, 0, 28 * G, limita(0.88 / (tang * asp), (1.5 / (1 - fascia / a)) * 1.01, 2.5), 0, fascia / a];
  };
  const inquadra = (v: Vista): number[] => {
    // La parte libera dello schermo: a sinistra del pannello, oppure sopra.
    const su = stretta ? 16 : 24, lib = stretta ? { x: 0, y: pannelloA, l, a: a - pannelloA - su } : { x: 0, y: fascia, l: l - pannelloL, a: a - fascia - su };
    const d = Math.max(v.alta / 2 / tang / (lib.a / a), v.largo / 2 / (tang * (l / a)) / (lib.l / l)) * 1.1;
    return [...v.mira, v.angolo, v.alto, d, (2 * (lib.x + lib.l / 2)) / l - 1, (2 * (lib.y + lib.a / 2)) / a - 1];
  };
  const vista = (v: Voce) => (prova && v.id === 'docs' ? PORTATILE : v.vista);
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
    l = tela.clientWidth || innerWidth; a = tela.clientHeight || innerHeight; stretta = l < 1000 && l / a < 1.25;
    palco.renderer.dpr = Math.min(devicePixelRatio, 2) * qualita; palco.renderer.setSize(l, a); tela.style.width = tela.style.height = '';
    fascia = $<HTMLElement>('.barra').offsetHeight;
    const p = attiva && pannelli.get(attiva.id); pannelloL = p ? p.offsetWidth + 24 : 0; pannelloA = p ? p.offsetHeight : 0;
    // L'insegna: centro del segno e metri per unità del disegno. Con il nome è larga 735 unità.
    if (stretta) insegna.metti(-0.199, 0.36, 0.00077); else insegna.metti(-0.7, 0.402, 0.00099);
    schermi.finestra(l, a);
    if (attiva) { const d = inquadra(vista(attiva))[5]!; for (const v of schermi.tutti) v.atteso = (v.l / (2 * tang * d)) * a; }
  };
  let qualita = 1;

  // ---- Aprire e chiudere ---------------------------------------------------------------------------------------------------
  let daFuoco: HTMLElement | null = null;
  const prepara = (v: Voce) => { if (!viva) return Promise.resolve(); if (!pronte.has(v.id)) pronte.set(v.id, v.prepara?.().catch((e) => { pronte.delete(v.id); console.warn(e); }) ?? Promise.resolve()); return pronte.get(v.id)!; };
  const mostra = (id: string | null, gesto = false) => {
    if (!viva) return;
    const nuova = voce(id); if (nuova === attiva) return;
    const prima = attiva; attiva = nuova; indica(null);
    if (schermi.grande) schermi.riduci();
    if (prima) { provaDocs(false); schermi.portatile.chiudi(); schermi.telefono.chiudi(); const p = pannelli.get(prima.id)!; p.classList.remove('aperto'); p.inert = true; }
    radice.classList.toggle('aperta', !!attiva);
    legami.forEach((x) => { if (x.hash === `#${attiva?.id}`) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    if (attiva) {
      const v = attiva, p = pannelli.get(v.id)!; p.inert = false; p.classList.add('aperto'); p.scrollTop = 0; if (v.q <= 0) v.t = 0;
      if (v.id === 'zenit') schermi.portatile.apri(siti.zenit); if (v.id === 'bucklet') schermi.telefono.apri(siti.bucklet);
      void prepara(v); if (gesto) { daFuoco ??= document.activeElement as HTMLElement; $<HTMLElement>('h2', p).focus({ preventScroll: true }); }
      if (stretta) panMeta = pan = limita(v.vista.mira[0], -0.6, 0.6);
      if (v.id === 'musica' && gesto) void import('@/suoni/musica').then((m) => { if (!m.suona()) void m.accendi(); });
    } else { daFuoco?.focus({ preventScroll: true }); daFuoco = null; }
    void import('@/suoni/musica').then((m) => { m.colora(({ docs: 'docs', zenit: 'zenit', bucklet: 'bucklet', plugin: 'plugin' } as Record<string, string>)[id ?? ''] ?? ''); m.tac(attiva ? 1 : 0.75); });
    misura(); sveglia();
  };
  // Docs Review: il foglio è l'assaggio, sul portatile si apre l'app vera con lo stesso documento.
  const tastoDocs = $<HTMLButtonElement>('[data-sul-portatile]'), tuttoDocs = $<HTMLButtonElement>('#docs [data-tutto]');
  const provaDocs = (si: boolean) => {
    if (si === prova) return; prova = si; tastoDocs.textContent = si ? 'Torna al foglio' : 'Provalo sul portatile'; tastoDocs.classList.toggle('sobrio', si); tuttoDocs.hidden = !si;
    if (si) schermi.portatile.apri(siti.docs); else schermi.portatile.chiudi(); misura(); sveglia();
  };
  tastoDocs.addEventListener('click', () => { if (attiva?.id === 'docs') provaDocs(!prova); });
  // «Riduci» torna indietro anche nella cronologia, tranne quando nel sito si è cambiata pagina: allora il passo indietro è del sito.
  let passi = 0; const riduci = () => { if (!schermi.grande) return; const pulita = history.state?.grande && history.length === passi; schermi.riduci(); if (pulita) history.back(); };
  $('.cornice button').addEventListener('click', riduci);
  document.querySelectorAll<HTMLButtonElement>('[data-tutto]').forEach((b) => b.addEventListener('click', () => {
    history.pushState({ grande: 1 }, '', location.href); passi = history.length; schermi.ingrandisci(b.closest('section')!.id === 'bucklet' ? schermi.telefono : schermi.portatile);
  }));
  const vai = (id: string | null) => { if ((attiva?.id ?? null) === id) return; history.pushState(null, '', id ? `#${id}` : location.pathname + location.search); mostra(id, true); };
  addEventListener('popstate', () => {
    schermi.riduci(); mostra(location.hash.slice(1) || null, true);
    const t = schermi.torna; schermi.torna = null; if (t && !history.state?.grande) window.setTimeout(() => t.focus({ preventScroll: true })); // il passo indietro toglie il fuoco
  });
  addEventListener('hashchange', () => mostra(location.hash.slice(1) || null, true));
  document.addEventListener('click', (e) => {
    const x = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!viva || !x || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); const id = x.hash.slice(1); if (id) daFuoco = x; vai(voce(id) ? id : null);
  });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !attiva) return; if (schermi.grande) riduci(); else vai(null); });

  // ---- Giorno e sera ---------------------------------------------------------------------------------------------------------
  let sera = ora === 'sera' ? 1 : 0, cambio = -9, inCambio = false;
  const scriviOra = () => { radice.dataset.ora = ora; tastoLuce.setAttribute('aria-pressed', String(ora === 'sera')); $<HTMLElement>('span', tastoLuce).textContent = ora === 'sera' ? 'Giorno' : 'Sera'; $<HTMLMetaElement>('meta[name=theme-color]').content = ora === 'sera' ? colori.notte : colori.muro; };
  const cambiaOra = async () => {
    if (inCambio) return; const nuova: Ora = ora === 'sera' ? 'giorno' : 'sera'; inCambio = true;
    try { await palco.accendi(nuova); ora = nuova; cambio = adesso(); scriviOra(); void import('@/suoni/musica').then((m) => m.tac(0.6)); } catch (e) { console.warn(e); } finally { inCambio = false; }
    sveglia();
  };
  tastoLuce.addEventListener('click', () => void cambiaOra()); scriviOra();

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
  const sotto = (g: Raggio, largo: number): Voce | 'luce' | null => {
    let chi: Voce | 'luce' | null = null, t = Infinity;
    for (const v of voci) if (v !== attiva) for (const s of v.scatole) { const d = colpisce(g, s, largo); if (d < t) { t = d; chi = v; } }
    for (const s of LAMPADA) { const d = colpisce(g, s, 0); if (d < t) { t = d; chi = 'luce'; } }
    return chi;
  };
  /** Il logo sul muro, se niente gli sta davanti. */
  const suLogo = (g: Raggio) => { const t = (-0.47 - g.o.z) / g.d.z; return t > 0 && insegna.tocca(g.o.x + g.d.x * t, g.o.y + g.d.y * t); };
  let sopra: Voce | 'luce' | null = null, brilla = 0;
  const indica = (v: Voce | 'luce' | null) => {
    if (v === sopra) return; sopra = v; sveglia();
    tela.style.cursor = v ? 'pointer' : ''; cartello.classList.toggle('su', !!v && !attiva);
    if (!v) return;
    const s = v === 'luce' ? LAMPADA : v.scatole; illumina(s);
    cartello.textContent = v === 'luce' ? (ora === 'sera' ? 'Spegni la lampada' : 'Accendi la lampada') : legami.find((x) => x.hash === `#${v.id}`)!.textContent!.trim();
  };
  const illumina = (s: [Terna, Terna][]) => { const k = palco.scatola; k.da.value = [0, 1, 2].map((i) => Math.min(...s.map((x) => x[0][i]!)) - 0.006); k.a.value = [0, 1, 2].map((i) => Math.max(...s.map((x) => x[1][i]!)) + 0.006); };
  legami.forEach((x) => { const v = voce(x.hash.slice(1)); for (const t of ['pointerenter', 'focus']) x.addEventListener(t, () => { if (!attiva) indica(v); if (v) void prepara(v); }); for (const t of ['pointerleave', 'blur']) x.addEventListener(t, () => indica(null)); });

  let premuto: { id: number; x: number; y: number; ux: number; uy: number; t: number; mosso: boolean } | null = null, mx = 0, my = 0;
  tela.addEventListener('pointerdown', (e) => { if (premuto) return; premuto = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY, t: e.timeStamp, mosso: false }; tela.setPointerCapture(e.pointerId); panV = 0; const g = raggio(e); insegna.premuta = !sotto(g, 0) && suLogo(g); sveglia(); });
  tela.addEventListener('pointermove', (e) => {
    sveglia();
    if (e.pointerType === 'mouse') { mx = (e.clientX / l) * 2 - 1; my = (e.clientY / a) * 2 - 1; if (!premuto) { const g = raggio(e); indica(attiva ? (attiva.punta?.(g) ? attiva : null) : sotto(g, 0.004)); insegna.sopra = !sopra && suLogo(g); if (insegna.sopra) tela.style.cursor = 'pointer'; else if (!sopra) tela.style.cursor = ''; } }
    if (!premuto || e.pointerId !== premuto.id) return;
    const dx = e.clientX - premuto.ux, dy = e.clientY - premuto.uy, dt = Math.max(1, e.timeStamp - premuto.t); premuto.ux = e.clientX; premuto.uy = e.clientY; premuto.t = e.timeStamp;
    if (Math.hypot(e.clientX - premuto.x, e.clientY - premuto.y) > 9) premuto.mosso = true;
    if (!premuto.mosso) return;
    if (attiva?.trascina) attiva.trascina(-dy / a);
    else if (attiva) { mx = limita(mx - (dx / l) * 2.4, -1.4, 1.4); my = limita(my - (dy / a) * 2.4, -1.2, 1.2); }
    else if (stretta) { const m = (-dx / a) * 2 * tang * camera8.x[5]!; panMeta = limita(panMeta + m * (Math.abs(panMeta) > 0.6 && m * panMeta > 0 ? 0.3 : 1), -0.72, 0.72); panV = misto(panV, m / (dt / 1000), 0.4); }
  });
  const lascia = (e: PointerEvent, annulla = false) => {
    if (!premuto || e.pointerId !== premuto.id) return; const p = premuto; premuto = null; insegna.premuta = false; sveglia();
    if (e.pointerType !== 'mouse') { if (attiva) mx = my = 0; }
    if (e.timeStamp - p.t > 60) panV = 0;
    if (p.mosso || annulla) return;
    const g = raggio(e); if (attiva?.tocca?.(g)) return;
    const v = sotto(g, e.pointerType === 'mouse' ? 0.004 : 0.014); if (prova && v !== 'luce' && v?.id === 'zenit') return;
    if (!v && suLogo(g)) { insegna.gira(); void import('@/suoni/musica').then((m) => m.tac(0.9)); if (attiva) vai(null); return; } // il logo riporta alla scrivania
    if (v === 'luce') void cambiaOra(); else if (v) { daFuoco = legami.find((x) => x.hash === `#${v.id}`) ?? null; vai(v.id); } else if (attiva && !attiva.scatole.some((s) => colpisce(g, s, 0.05) < 9)) vai(null);
  };
  tela.addEventListener('pointerup', (e) => lascia(e)); tela.addEventListener('pointercancel', (e) => lascia(e, true));
  tela.addEventListener('pointerleave', () => { indica(null); insegna.sopra = false; if (!premuto) mx = my = 0; });
  tela.addEventListener('wheel', (e) => { if (attiva?.trascina) { attiva.trascina(limita(e.deltaY, -160, 160) / 2600); sveglia(); } }, { passive: true });

  // ---- Vapore --------------------------------------------------------------------------------------------------------------------
  const { vapore } = await import('./ombreggiatori'), fumo = palco.programma(vapore, { uT: { value: 0 }, uForza: { value: 0 } }, { trasparente: true }), nube = palco.piano(fumo, 0.075, 0.17, palco.scena, 5);
  nube.position.set(0.315, 0.163, -0.105); nube.rotation.x = Math.PI / 2;

  // La lampadina accesa: un alone dentro il paralume, solo di sera.
  const { alone } = await import('./ombreggiatori'), brillio = palco.programma(alone, { uForza: { value: 1 } }, { trasparente: true }), luceAccesa = palco.piano(brillio, 0.3, 0.3, palco.scena, 6);
  luceAccesa.position.set(0.5, 0.5, -0.17);

  // ---- Ciclo -----------------------------------------------------------------------------------------------------------------------
  let ultimo = 0, giro = 0, sveglioFino = 0, nata = adesso(), lente = 0, contati = 0, somma = 0;
  const sveglia = () => { sveglioFino = adesso() + 40; if (viva && !giro && !document.hidden && !schermi.coperto) { ultimo = 0; giro = requestAnimationFrame(disegna); } };
  const dritto = giraX(Math.PI / 2);
  const FILA = ['musica', 'batteria', 'docs', 'zenit', 'plugin', 'bucklet', 'chi-sono', 'contatti'];

  /** Un passo di tutta la scena: luce, camera, oggetti. Dice quanto manca alla camera per arrivare. */
  function muovi(dt: number, o: number) {
    // Luce: la lampada sfarfalla due volte prima di restare accesa, il giorno se ne va con calma.
    const m = ora === 'sera' ? 1 : 0; sera += limita(m - sera, -dt / 0.9, dt / 0.9);
    const da = o - cambio, sfarfalla = ora === 'sera' && da < 0.42 ? (da < 0.07 ? 0.5 : da < 0.16 ? 0.08 : da < 0.24 ? 0.8 : da < 0.32 ? 0.3 : 1) : 1;
    const nasce = liscia(limita((o - nata) / 0.9)), e = liscia(sera);
    palco.ora.value = [(1 - e) * nasce, (ora === 'sera' ? Math.max(e, da < 0.42 ? 0.55 : 0) * sfarfalla : e) * nasce];
    palco.tinta.value = TINTE.giorno.map((x, i) => (x * (1 - e) + TINTE.sera[i]! * e) * nasce); luceCarta.value = palco.tinta.value[1]!;
    insegna.passo(dt, o - nata, m);

    // Camera
    if (stretta && !attiva) { if (!premuto) { panMeta += panV * dt; panV *= Math.exp(-3.2 * dt); if (Math.abs(panMeta) > 0.6) { panV = 0; panMeta += (Math.sign(panMeta) * 0.6 - panMeta) * (1 - Math.exp(-10 * dt)); } } pan = panMeta; }
    const resta = camera8.passo(attiva ? inquadra(vista(attiva)) : casa(), premuto && stretta && !attiva ? 16 : attiva ? 5.2 : 5.6, dt);
    const ampio = schermi.vivo || prova ? 0 : attiva ? 0.07 : 0.045, k = 1 - Math.exp(-5 * dt); girX += (mx * ampio - girX) * k; girY += (my * ampio * 0.7 - girY) * k;
    punta(camera8.x);

    // Oggetti
    ombre.inizia();
    for (const v of voci) {
      const su = v === attiva, prima = v.q; v.q = limita(v.q + (su ? dt / 0.95 : -dt / 0.7)); if (su) v.t += dt; else if (v.q <= 0) v.t = 0;
      v.sempre?.(dt); if (v.q > 0 || prima > 0) v.posa(v.q, v.t, o);
    }
    schermi.passo(dt, resta + Math.abs(girX) + Math.abs(girY), e);
    ombre.finisci(); const forte = suono?.livello() ?? 0; palco.spinta.value += (forte * (0.008 + 0.005 * Math.sin(o * 61)) - palco.spinta.value) * (1 - Math.exp(-36 * dt));

    // All'arrivo gli oggetti da toccare si accendono uno dopo l'altro: è il modo di dire quali sono.
    const onda = (o - nata - 1.5) / 0.2, n = Math.floor(onda);
    if (!attiva && !sopra && n >= 0 && n < FILA.length) { illumina(voce(FILA[n]!)!.scatole); brilla = Math.sin((onda - n) * Math.PI) * 0.75; } else brilla += ((sopra && !attiva ? 0.42 : 0) - brilla) * (1 - Math.exp(-12 * dt));
    palco.scatola.forza.value = brilla;
    fumo.uniforms.uT!.value = o; fumo.uniforms.uForza!.value = 0.32 * nasce;
    luceAccesa.quaternion.copy(camera.quaternion).multiply(dritto); luceAccesa.visible = palco.ora.value[1]! > 0.01;
    return resta;
  }

  function disegna(ms: number) {
    const t = ms / 1000, passato = ultimo ? t - ultimo : 0, dt = ultimo ? Math.min(0.05, passato) : 1 / 60; giro = 0; ultimo = t;
    // Se la scheda grafica non tiene il passo si abbassa la definizione, mai la fluidità.
    if (passato && passato < 0.4 && !schermi.tutti.some((v) => v.sito?.dentro)) { somma += passato; if (++contati === 45) { lente = somma / 45 > 0.024 ? lente + 1 : 0; if (lente >= 2 && qualita > 0.5) { qualita *= 0.8; lente = 0; misura(); } contati = somma = 0; } }
    const o = adesso(), resta = muovi(dt, o);
    if (sopra && !attiva) { const s = sopra === 'luce' ? LAMPADA[0]! : sopra.scatole[0]!, p = new Vec3((s[0][0] + s[1][0]) / 2, s[1][1] + 0.012, (s[0][2] + s[1][2]) / 2); camera.project(p); cartello.style.transform = `translate(${limita(((p.x + 1) / 2) * l, 80, l - 80)}px, ${Math.max(64, ((1 - p.y) / 2) * a)}px) translate(-50%, -100%)`; }
    if (schermi.coperto) return; // sotto un sito a tutto schermo non c'è niente da disegnare
    palco.renderer.render({ scene: palco.scena, camera, frustumCull: false });
    // Dopo quaranta secondi senza gesti la scena si ferma, se niente si muove.
    if (!document.hidden && (o < sveglioFino || resta > 0.0005 || suono?.suona())) giro = requestAnimationFrame(disegna);
  }

  new ResizeObserver(() => { misura(); sveglia(); }).observe(tela); addEventListener('resize', () => { misura(); sveglia(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sveglia(); });
  // Scheda grafica persa: resta la pagina ferma, con tutti i testi.
  tela.addEventListener('webglcontextlost', () => { viva = false; cancelAnimationFrame(giro); radice.classList.remove('viva', 'aperta'); for (const p of pannelli.values()) p.inert = false; });
  addEventListener('musica', sveglia); addEventListener('colpo', sveglia);
  for (const p of pannelli.values()) p.inert = true;
  misura();
  // Arrivo: la camera scende verso il piano. Sul telefono parte da sinistra, così si capisce che la scrivania continua.
  const c = casa(); camera8.metti(stretta ? [-0.5, c[1]!, c[2]!, 0, c[4]! + 6 * G, c[5]! * 1.12, 0, c[7]!] : [c[0]!, c[1]!, c[2]!, -7 * G, c[4]! + 9 * G, c[5]! * 1.22, 0, c[7]!]);
  if (location.hash.length > 1) { mostra(location.hash.slice(1)); camera8.metti(attiva ? inquadra(vista(attiva as Voce)) : casa()); }
  nata = adesso(); sveglia(); radice.classList.add('pronta'); window.clearTimeout((radice as HTMLElement & { riserva?: number }).riserva);
  // Il resto si carica con calma, un'immagine alla volta.
  const poi = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 400));
  const fila = voci.filter((v) => v.prepara && !pronte.has(v.id)); const prossima = () => { const v = fila.shift(); if (v) void prepara(v).then(() => poi(prossima)); else if (viva) void palco.accendi(ora === 'sera' ? 'giorno' : 'sera'); };
  window.setTimeout(() => poi(prossima), 2600);
  if (import.meta.env.DEV || 'prova' in radice.dataset) Object.assign(window, { scrivania: { avanza(s: number) { for (let i = 0; i < s * 60; i++) { salto += 1 / 60; muovi(1 / 60, adesso()); } sveglia(); }, palco, voci, schermi, camera8, vai, get attiva() { return attiva?.id ?? null; }, get pan() { return pan; }, get qualita() { return qualita; } } });
}

if (radice.classList.contains('viva')) avvia().catch((e) => { console.warn('La scrivania 3D non è partita:', e); radice.classList.remove('viva'); });
