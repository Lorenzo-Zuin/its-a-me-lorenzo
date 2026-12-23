/**
 * Tutto ciò che sulla scrivania si tocca senza aprire un pannello: dadi, tazza, vaso, lampada, razzo. Qui nascono, si aggiornano e
 * dicono a scrivania.ts che cosa c'è sotto il puntatore.
 */
import { Vec3, type Mesh, type Palco } from '@/scrivania/palco';
import type { Lego, Ombre, Raggio, Voce } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita, liscia } from '@/scrivania/moto';
import { dice } from '@/testi/lingua';
import type { Cielo } from './cielo';
import { Caffe } from './caffe';
import { Dadi } from './dadi';
import { Epoche, codice } from './epoche';
import { Globo } from './lampada';
import { Grani } from './grani';
import { Linee } from './linee';
import { Orto, POSTO } from './orto';
import { Raggi, type Reperto } from './raggi';
import { Razzo } from './razzo';
import { dì, trova } from './segreti';
import * as luci from './luci';

const t = dice(document.documentElement.lang), VELOCE = 9;
/** Una cosa che risponde al tocco. `sotto`: a che distanza il raggio la incontra. */
export interface Cosa { id: string; readonly nome: string; readonly dove: Terna; sagoma: Mesh[]; lume: number; sotto(g: Raggio): number; tocca(g: Raggio | null): void; punta(si: boolean): void }

export class Officina {
  readonly cose: Cosa[]; readonly razzo: Razzo; readonly globo: Globo; readonly raggi: Raggi; readonly epoche: Epoche; readonly orto: Orto; readonly dadi: Dadi; readonly caffe: Caffe; private grani: Grani; private cielo: Cielo | null = null; private chiamato = false; private linee: Linee;
  private svelto = 0; private coccio = -1; private bagliori: { m: Mesh; u: { value: number }; forte: number }[]; private uscita: { testo: string; fino: number } | null = null; private ora = 0;
  /** Quanto è buio, da 0 a 1. */
  notte = 0;

  constructor(private palco: Palco, ombre: Ombre, voci: Voce[], suona: (nome: string, alto?: number, forte?: number) => void, private sveglia: () => void, private riparata: () => void) {
    const giochi = voci.filter((v) => v.id === 'seasick' || v.id === 'laguna'), B = palco.modello.scatole, fermi: [Terna, Terna][] = [...['tazza', 'portatile', 'portatile_schermo', 'tavoletta', 'telefono', 'mazzo', 'ciotola', 'tovagliolo', 'quaderno', 'biglietti', 'stereo', 'rullante', 'sciolti', 'torii_1', 'torii_2', 'torii_5'].map((n) => B[n]!), [[0.029, 0.326, -0.47], [0.311, 0.35, -0.378]], [[0.74, 0, -0.215], [0.9, 0.15, -0.035]], [[0.53, 0, -0.355], [0.705, 0.02, -0.18]], [[0.575, 0, -0.265], [0.595, 0.37, -0.245]], ...giochi.flatMap((v) => v.scatole), [[POSTO[0] - 0.034, 0, POSTO[2] - 0.034], [POSTO[0] + 0.034, 0.058, POSTO[2] + 0.034]]];
    const { pezzi } = palco, G = (this.grani = new Grani(palco)), lego = voci.find((v) => v.id === 'lego') as Lego;
    this.globo = new Globo(palco, ombre, G, fermi, suona, () => this.aggiustata());
    this.dadi = new Dadi(palco, ombre, fermi, suona, (a, b) => { this.uscita = { testo: a === b ? t(`Doppio ${a}`, `Double ${a}`) : `${a} + ${b} = ${a + b}`, fino: this.ora + 3.2 }; if (a === b) trova('doppio', t(`${a} e ${a}: capita una volta su sei.`, `${a} and ${a}: it happens one time in six.`)); });
    this.caffe = new Caffe(palco, G, suona, () => { this.svelto = VELOCE; trova('caffe', t('Per nove secondi va tutto al doppio della velocità.', 'For nine seconds everything runs at double speed.')); });
    this.orto = new Orto(palco, ombre, G, fermi, suona, () => trova('raccolto', t('La pianta resta: con altra acqua rifiorisce.', 'The plant stays: with more water it flowers again.')));
    this.razzo = new Razzo(palco, ombre, G, lego.razzo, fermi, suona, () => lego.intero()); lego.volo = this.razzo; this.razzo.via = () => { lego.rimonta(); sveglia(); };
    const cosa = (c: Omit<Cosa, 'lume'>): Cosa => Object.assign(Object.create(null, Object.getOwnPropertyDescriptors(c)), { lume: 0 }) as Cosa, scatola = (g: Raggio, [m, n]: [Terna, Terna]) => { let da = 0, al = 99; for (let i = 0; i < 3; i++) { const x = 1 / g.d[i]!, p = (m[i]! - g.o[i]!) * x, q = (n[i]! - g.o[i]!) * x; da = Math.max(da, Math.min(p, q)); al = Math.min(al, Math.max(p, q)); } return al >= da ? da : Infinity; };
    const { dadi, caffe, orto, globo } = this, io = this;
    this.cose = [
      cosa({ id: 'dadi', get nome() { return t('Lancia i dadi', 'Roll the dice'); }, get dove() { return dadi.centro; }, sagoma: dadi.dadi.map((d) => d.m), sotto: (g) => dadi.sotto(g), tocca: () => dadi.lancia(), punta: (si) => dadi.punta(si) }),
      cosa({ id: 'tazza', get nome() { return caffe.vuota ? t('Riempi la tazza', 'Refill the mug') : t('Bevi un sorso di caffè', 'Take a sip of coffee'); }, dove: [0.245, 0.106, -0.135], sagoma: [pezzi.tazza!], sotto: (g) => scatola(g, B.tazza!), tocca: () => caffe.bevi(), punta: () => {} }),
      cosa({ id: 'orto', get nome() { return orto.nome; }, get dove() { return orto.cima; }, sagoma: orto.pezzi.filter((m) => !m.geometry.attributes.ancora), sotto: (g) => orto.sotto(g), tocca: (g) => orto.tocca(g, io.ora), punta: (si) => orto.punta(si) }),
      cosa({ id: 'coccio', get nome() { return t('Rimetti il coccio al suo posto', 'Put the shard back'); }, get dove(): Terna { const p = globo.posto(io.coccio); return p ? [p.x, p.y + 0.03, p.z] : [0, 0, 0]; }, sagoma: [], sotto: (g) => { io.coccio = globo.sotto(g); const p = globo.posto(io.coccio); return p ? new Vec3().copy(p).sub(g.o).dot(g.d) - 0.02 : Infinity; }, tocca: (g) => { const i = g ? globo.sotto(g) : -1; if (i >= 0) globo.metti(i); else globo.ripara(); }, punta: (si) => globo.punta(si ? 0 : -1) }),
    ];
    // Con la lampada rotta la luce viene dagli schermi: un riflesso azzurro attorno al tablet, al telefono e al portatile.
    this.bagliori = ([[-0.262, 0.158, 0.62, 0.5, 0.30], [0.205, 0.165, 0.34, 0.4, 0.2], [-0.02, -0.12, 0.7, 0.5, 0.17]] as const).map(([x, z, largo, alto, forte]) => { const u = { value: 0 }, m = palco.piano(palco.programma(luci.bagliore, { uTinta: { value: [0.42, 0.68, 1] }, uForza: u }, { trasparente: true }), largo, alto, palco.scena, 1); m.position.set(x, 0.0046, z); m.visible = false; return { m, u, forte }; });

    this.linee = new Linee(palco); this.raggi = new Raggi(palco, this.linee, this.reperti(giochi[0]!, giochi[1]!), sveglia);
    this.epoche = new Epoche(palco, this.linee, (anno, testo) => { if (testo) dì(`${anno}. ${testo}`, 4.6); else trova('epoche', t('La scrivania è sempre la stessa.', 'The desk is still the same one.')) || dì(`${anno}.`, 2); });
    const barra = document.querySelector<HTMLElement>('.barra'); if (barra) codice(barra, () => { this.epoche.parti(); sveglia(); });
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cosa]:not([data-cosa=lampada])')) b.addEventListener('click', () => { this.cose.find((c) => c.id === b.dataset.cosa)?.tocca(null); sveglia(); });
  }

  /** Che cosa mostra la lente: un oggetto alla volta, con i suoi pezzi. */
  private reperti(papera: Voce, bottiglia: Voce): Reperto[] {
    const { pezzi: P, modello: { scatole: B } } = this.palco, viva = t('Costruito dal codice della pagina, luce calcolata adesso', 'Built by the page’s own code, lit in real time'), uno = (nome: string, ...n: string[]): Reperto => ({ nome, pezzi: Object.entries(P).filter(([k]) => n.some((x) => k === x || k.startsWith(`${x}_`))).map(([, m]) => m), scatole: Object.entries(B).filter(([k]) => n.some((x) => k === x || k.startsWith(`${x}_`))).map(([, s]) => s) });
    const { orto, dadi } = this;
    return [
      uno(t('Portatile', 'Laptop'), 'portatile'), uno(t('Telefono', 'Phone'), 'telefono'), uno('Tablet', 'tavoletta', 'stilo'), uno(t('Tovagliolo', 'Napkin'), 'tovagliolo'), uno(t('Monete', 'Coins'), 'moneta'), uno(t('Mazzo di carte', 'Deck of cards'), 'mazzo'), uno(t('Stereo', 'Stereo'), 'stereo', 'coni'), uno(t('Rullante', 'Snare drum'), 'rullante'), uno(t('Bacchette', 'Drumsticks'), 'bacchetta'),
      uno(t('Taccuino', 'Notebook'), 'quaderno'), uno(t('Penna', 'Pen'), 'penna'), uno('Ramen', 'ciotola', 'brodo', 'uovo', 'chashu', 'naruto', 'nori', 'negi', 'hashi'), uno(t('Biglietti da visita', 'Business cards'), 'biglietti', 'biglietto'), uno(t('Mensola', 'Shelf'), 'mensola'), uno(t('Razzo', 'Rocket'), 'razzo'), uno('Torii', 'torii'), uno(t('Tazza', 'Mug'), 'tazza'), uno(t('Lampada', 'Lamp'), 'lampada', 'globo'), uno(t('Pianta', 'Plant'), 'pianta'), uno(t('Tappetino', 'Desk mat'), 'tappeto'),
      { nome: t('Il mio logo', 'My logo'), pezzi: ['dietro', 'centro', 'davanti', 'nome'].map((n) => P[`segno_${n}`]!), scatole: [], get viva() { return t('Estruso dal disegno vettoriale, ombre calcolate adesso', 'Extruded from the vector drawing, shadows computed live'); } },
      { nome: t('Dadi', 'Dice'), pezzi: dadi.dadi.map((d) => d.m), get scatole() { return dadi.dadi.map(({ c }) => [[c.p.x - 0.01, c.p.y - 0.01, c.p.z - 0.01], [c.p.x + 0.01, c.p.y + 0.01, c.p.z + 0.01]] as [Terna, Terna]); }, viva },
      { nome: t('Papera di Ammiragli allo sbaraglio', 'Duck from Ammiragli allo sbaraglio'), pezzi: papera.sagoma, scatole: papera.scatole, viva },
      { nome: t('Bottiglia di Laguna di notte', 'Bottle from Laguna di notte'), pezzi: bottiglia.sagoma, scatole: bottiglia.scatole, viva },
      { nome: t('Pomodori', 'Tomatoes'), pezzi: orto.pezzi, get scatole() { return [[[POSTO[0] - 0.04, 0, POSTO[2] - 0.04], [POSTO[0] + 0.04, orto.cima[1], POSTO[2] + 0.04]]] as [Terna, Terna][]; }, viva },
      { nome: t('Tavolo', 'Desk'), pezzi: [P.piano!], scatole: [B.piano!] },
    ];
  }

  /** La cosa sotto il raggio, se è più vicina di `limite`. */
  sotto(g: Raggio, limite: number): Cosa | null { let chi: Cosa | null = null, vicino = limite; for (const c of this.cose) { const d = c.sotto(g); if (d < vicino) { vicino = d; chi = c; } } return chi; }
  /** Un tocco alla lampada. Vero se il vetro si è rotto. */
  batti(da: Vec3): boolean {
    if (this.globo.rotta) { this.globo.ripara(); return false; }
    const rotto = this.globo.colpisci(da); if (this.globo.crepata || rotto) this.chiama(); if (!rotto) return false;
    // Il testo dice di quando è il cielo: se le stelle non sono ancora arrivate si aspetta, ma non per sempre.
    const racconta = (prove: number) => { if (!this.globo.rotta) return; const testo = this.cielo?.descrizione ?? ''; if (!testo && prove) window.setTimeout(() => racconta(prove - 1), 400); else if (!trova('lampada', testo) && testo) dì(testo, 7); };
    window.setTimeout(() => racconta(20), 2600); return true;
  }
  /** Il cielo arriva alle prime crepe: quando il vetro si rompe è già pronto. */
  private chiama() { if (this.chiamato) return; this.chiamato = true; void import('./cielo').then(async ({ Cielo }) => { const c = new Cielo(this.palco, (testo) => dì(testo, 8)); await c.carica(); this.cielo = c; this.sveglia(); }).catch((e) => { this.chiamato = false; console.warn(e); }); }
  private aggiustata() { this.riparata(); window.setTimeout(() => trova('oro', t('In Giappone le crepe si riparano con l’oro, senza nasconderle.', 'In Japan cracks are mended with gold, not hidden.')), 900); }
  get rotta() { return this.globo.rotta; }
  /** Quanto corre il tempo: di solito 1, con troppo caffè 2. */
  get corsa() { return 1 + Math.min(1, this.svelto, (VELOCE - this.svelto) * 2); }
  /** Il tremito della vista quando corre. */
  tremito(o: number): [number, number] { const k = (this.corsa - 1) * 0.0022; return [Math.sin(o * 47) * k, Math.sin(o * 53 + 1) * k]; }
  /** Una riga da mostrare sopra una cosa, se c'è: il punteggio dei dadi. */
  get parla(): { testo: string; dove: Terna } | null { return this.uscita && this.ora < this.uscita.fino ? { testo: this.uscita.testo, dove: this.dadi.centro } : null; }
  /** Qualcosa si muove ancora: la scena non si deve fermare. */
  get vive() { return this.dadi.inMano || this.globo.rotta || this.razzo.attivo || this.epoche.attiva || this.svelto > 0 || !this.grani.quieti; }

  passo(dt: number, ora: number, schiarita: number, punta: [number, number] | null, visto: (x: number, y: number) => [number, number] | null, l: number, a: number) {
    this.ora = ora; this.svelto = Math.max(0, this.svelto - dt / this.corsa); this.palco.vento.value = ora;
    this.notte += limita((this.globo.rotta ? 1 : 0) - this.notte, -dt / 0.7, dt / 0.35); this.palco.buio.value = liscia(this.notte);
    this.globo.passo(dt, schiarita); this.dadi.passo(dt); this.caffe.passo(dt); this.orto.passo(dt, ora); this.razzo.passo(dt, ora); this.epoche.passo(dt);
    for (const b of this.bagliori) { b.u.value = b.forte * this.palco.buio.value; b.m.visible = b.u.value > 0.004; }
    this.cielo?.passo(dt, this.globo.rotta ? 1 : 0, this.globo.rotta ? punta : null, visto, l, a); this.grani.passo(dt);
  }
}
