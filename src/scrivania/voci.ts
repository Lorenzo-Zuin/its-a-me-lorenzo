import type { Terna } from './geometria';
import * as glsl from './ombreggiatori';
import { Geometry, LAMPADINA, Mat3, Mat4, Mesh, Quat, Transform, Vec3, giraX, giraY, giraZ, lungoX, per, verso, type Palco, type Program, type Texture } from './palco';
import { Inseguitore, esce, limita, liscia, misto, morbida, rimbalza, tratto } from './moto';
import * as fogli from './fogli';
import type { Schermi, Sito } from './schermi';
import { video } from './insegna';
import { Tracciato } from './tracciato';
import { dì, trova, trovato } from '@/officina/segreti';
import { memoria } from '@/officina/memoria';
import { bottiglia } from '@/officina/bottiglia';
import { papera } from '@/officina/papera';
import type { Razzo } from '@/officina/razzo';
import { dice } from '@/testi/lingua';
import colori from '@/marchio/colori.json';

export interface Vista { mira: Terna; angolo: number; alto: number; largo: number; alta: number }
export interface Raggio { o: Vec3; d: Vec3 }
/** Un corpo in movimento: la scatola, nelle sue misure, segue il pezzo dovunque vada. */
export interface Corpo { m: Transform; da: Terna; a: Terna }
/**
 * Un oggetto che si apre. `q` è quanto è aperto (0-1), `t` i secondi da quando si è aperto. `scatole` è dove sta a riposo;
 * `corpi` dove sta adesso, se si è alzato: finché è aperto, ciò che gli sta dietro non risponde ai tocchi.
 */
export interface Voce {
  id: string; vista: Vista; scatole: [Terna, Terna][]; corpi?: Corpo[];
  prepara?(): Promise<void>;
  posa(q: number, t: number, ora: number): void;
  sempre?(dt: number): void; tocca?(r: Raggio): boolean; /** Alla pressione, prima ancora di sapere se è un tocco o un gesto. */ premi?(r: Raggio, quando: number): void; trascina?(dy: number): void; punta?(r: Raggio | null): boolean;
  /** Il dito che tiene un foglio: lo prende, lo muove, lo lascia. */
  prende?(r: Raggio): boolean; muove?(r: Raggio, dt: number): void; lascia?(annulla: boolean): void;
  q: number; t: number;
  /** Di quanto alzare il nome, se il gesto porta l'oggetto fin lì. */
  spazio?: number;
  /** I pezzi che danno la forma all'alone. */
  sagoma: Mesh[];
  /**
   * Il gesto con cui l'oggetto, chiuso, si fa notare: `s` sono i secondi dall'inizio, `gesto` quanto dura, `f` quanto conta (scende
   * a zero se nel frattempo qualcosa si apre). Parte dalla posa di riposo o da quella dell'apertura e ci aggiunge il suo movimento.
   */
  gesto: number; cenno(s: number, f: number, ora: number): void; comincia?(ora: number): void;
  /** Quanto l'oggetto è già aperto per via del gesto: se si apre in quel momento, parte da lì. */
  gia?(): number;
  /** Secondi dall'inizio del gesto, -1 se non c'è; quanto conta; quanto è acceso l'alone; quando il gesto è finito. */
  c: number; f: number; lume: number; fine: number;
}
/** Sale fra `a` e `b`, resta, scende fra `c` e `d`. */
const sale = (s: number, a: number, b: number, c: number, d: number) => morbida(tratto(s, a, b)) * (1 - morbida(tratto(s, c, d)));
const v3 = (a: ArrayLike<number>) => new Vec3(a[0], a[1], a[2]);
const G = Math.PI / 180, t_ = dice(document.documentElement.lang);

/** La camera davanti allo schermo del portatile, quasi dritta: è inclinato di 20 gradi e girato di 4. */
export const PORTATILE: Vista = { mira: [-0.0294, 0.1146, -0.32], angolo: 4 * G, alto: 18.5 * G, largo: 0.318, alta: 0.222 };

/** Le ombre morbide degli oggetti in movimento: cadono dalla parte opposta alla luce che c'è. */
export class Ombre {
  private libere: { m: Mesh; p: Program }[] = []; private usate = 0;
  constructor(private palco: Palco) {}
  inizia() { this.usate = 0; }
  /** `tondo`: il raggio degli angoli, metà del lato per un disco. */
  sotto(x: number, z: number, alto: number, l: number, a: number, giro: number, forza: number, tondo = 0.003) {
    if (forza < 0.01) return;
    let o = this.libere[this.usate];
    if (!o) {
      const p = this.palco.programma(glsl.ombra, { uMezzo: { value: [0, 0] }, uSfuma: { value: 0 }, uForza: { value: 0 }, uRaggio: { value: 0.003 } }, { trasparente: true });
      o = { m: this.palco.piano(p, 1, 1, this.palco.scena, 1), p }; this.libere.push(o);
    }
    this.usate++;
    const [g, s] = this.palco.ora.value as [number, number], peso = s / (g + s + 1e-6), k = Math.max(alto, 0);
    const [bx, by, bz] = LAMPADINA, lx = (x - bx) / (by - Math.min(k, 0.34)), lz = (z - bz) / (by - Math.min(k, 0.34));
    const sfuma = 0.0035 + k * 0.3, m = o.m;
    m.visible = true; m.position.set(x + k * misto(0.96, lx, peso), 0.0042, z + k * misto(-0.39, lz, peso)); m.rotation.y = giro; m.scale.set(l + 2 * sfuma, 1, a + 2 * sfuma);
    o.p.uniforms.uMezzo!.value = [l / 2, a / 2]; o.p.uniforms.uRaggio!.value = tondo; o.p.uniforms.uSfuma!.value = sfuma; o.p.uniforms.uForza!.value = forza * 0.62 * Math.exp(-k * 3.2);
  }
  finisci() { this.libere.forEach((o, i) => { if (i >= this.usate) o.m.visible = false; }); }
}

/** Porta un pezzo dal suo posto a una posa, con un arco verso l'alto. */
function porta(m: Mesh, da: Vec3, dg: Quat, a: Vec3, ag: Quat, k: number, arco = 0) {
  m.position.copy(da).lerp(a, k); m.position.y += Math.sin(k * Math.PI) * arco;
  m.quaternion.copy(dg).slerp(ag, limita(k)).normalize();
}
const riposo = (m: Mesh) => ({ p: new Vec3().copy(m.position), g: new Quat().copy(m.quaternion) });
/** Il punto in cui un raggio attraversa il piano di un rettangolo, in coordinate da -0,5 a 0,5. */
function sulPiano(r: Raggio, m: Mesh): [number, number, number] | null {
  const inv = new Mat4().inverse(m.worldMatrix), a = new Vec3().copy(r.o), b = new Vec3().copy(r.o).add(r.d);
  a.applyMatrix4(inv); b.applyMatrix4(inv);
  const t = a.y / (a.y - b.y); if (!(t > 0)) return null;
  return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, t];
}

/** Le misure di un pezzo, dai suoi vertici. */
function corpo(m: Mesh): Corpo {
  const v = m.geometry.attributes.position!.data as Float32Array, da: Terna = [9, 9, 9], a: Terna = [-9, -9, -9];
  for (let i = 0; i < v.length; i++) { const k = i % 3; da[k] = Math.min(da[k]!, v[i]!); a[k] = Math.max(a[k]!, v[i]!); }
  return { m, da, a };
}

/** La mensola: `cambia` smonta o rimonta uno dei due modelli, `smontati` dice come sono. */
export type Lego = Voce & { cambia(i: number): void; smontati(): boolean[]; colpita(g: Raggio): number; razzo: { m: Mesh; casa: { p: Vec3; g: Quat } }[]; rimonta(): void; intero(): boolean; volo: Razzo | null };
export type IdSito = 'bucklet' | 'docs' | 'zenit' | 'napkin';
export function crea(palco: Palco, ombre: Ombre, schermi: Schermi, dati: { siti: Record<IdSito, Sito>; legami: HTMLElement; plugin: string[]; persona: { nome: string; mestiere: string; luogo: string }; canali: { nome: string; testo: string }[]; adesso(): number; scegli(i: number): void; sfoglia(i: number): void; assaggia(i: number): void; smonta(i: number): void; suona(nome: string, alto?: number, forte?: number): void }): Voce[] {
  const { pezzi, modello, zona } = palco, B = modello.scatole;
  const scatola = (...n: string[]): [Terna, Terna][] => n.map((x) => B[x]!);
  const base = { q: 0, t: 0, c: -1, f: 1, lume: 0, fine: -9 }, INTERO = [0, 0, 1, 1];
  const sagoma = (...n: string[]) => n.map((x) => pezzi[x]!);
  /**
   * La fotografia di un sito, più alta dello schermo. Se il sito vero non può comparire scorre da sola in tre soste; al primo gesto
   * decide chi guarda. `da`: secondi prima di partire. `visto`: quanta altezza della finestra occupa lo schermo, così il dito e la pagina
   * vanno insieme.
   */
  const scorre = (vetro: { l: number; a: number; guasto: boolean; sito: Sito | null }, da: number, visto: number) => {
    let giu = 0, meta = 0, mano = false, sola = 0, prima = 0, parte = 1;
    const ferma = () => vetro.guasto || vetro.sito?.dentro === false;
    return {
      azzera() { giu = meta = sola = prima = 0; mano = false; },
      campo(foto: Texture, t: number) {
        const { width: l, height: a } = foto.image as unknown as ImageBitmap, dt = limita(t - prima, 0, 0.1); prima = t; parte = ((l * vetro.a) / vetro.l) / a;
        if (ferma()) { sola += dt; if (!mano) meta = (1 - parte) * (0.3 * morbida(tratto(sola, da, da + 1.6)) + 0.35 * morbida(tratto(sola, da + 3, da + 4.8)) + 0.35 * morbida(tratto(sola, da + 6.2, da + 8.2))); giu += (meta - giu) * (mano ? 1 - Math.exp(-16 * dt) : 1); }
        return [0, giu, 1, parte];
      },
      trascina(dy: number) { if (!ferma()) return; if (!mano) meta = giu; mano = true; meta = limita(meta + (dy * parte) / visto, 0, 1 - parte); },
    };
  };

  // ---- Telefono: si alza, si accende, e le monete ci saltano dentro -----------------------------------------------
  const bucklet = ((): Voce => {
    const tel = pezzi.telefono!, casa = riposo(tel), onda = { value: [0.5, 0.2, 1, 0] }, vetro = schermi.telefono, blocco = palco.tessuto(fogli.blocco(null)); let app: Texture | null = null, minuto = -1; const foglia = scorre(vetro, 3.2, 0.62);
    const monete = [0, 1, 2].map((i) => { const m = pezzi[`moneta_${i + 1}`]!; return { m, casa: riposo(m), s: 0 }; }), su = new Vec3(0.205, 0.172, 0.12), arrivi = [[-0.012, -0.03], [0.014, -0.036], [-0.002, -0.025]];
    let presi = 0, ultimo = -9;
    return {
      ...base, id: 'bucklet', vista: { mira: [0.215, 0.168, 0.12], angolo: 0, alto: 30 * G, largo: 0.14, alta: 0.19 }, scatole: scatola('telefono', 'moneta_1', 'moneta_2', 'moneta_3'), corpi: [corpo(tel)],
      sagoma: sagoma('telefono', 'moneta_1', 'moneta_2', 'moneta_3'), gesto: 2.1,
      async prepara() { app = await palco.immagine(dati.siti.bucklet.immagine!); },
      sempre() {
        // A riposo il telefono mostra l'ora vera.
        const m = new Date().getMinutes(); if (m !== minuto) { minuto = m; fogli.blocco(blocco.image as HTMLCanvasElement); blocco.needsUpdate = true; }
        if (this.q <= 0) vetro.metti(blocco, INTERO, 1);
      },
      posa(q, t, ora) {
        if (q <= 0) foglia.azzera();
        const k = morbida(q), fermo = 1 - k, oscilla = k * (vetro.sito?.dentro ? 1 - tratto(t, 1, 1.6) : 1), gira = verso(Math.sin(ora * 0.7) * 0.07 * oscilla, 30 * G + Math.sin(ora * 0.9) * 0.035 * oscilla);
        porta(tel, casa.p, casa.g, v3([su.x, su.y + Math.sin(ora * 1.1) * 0.0022 * oscilla, su.z]), gira, k);
        zona.value[0] = 1 - tratto(k, 0, 0.12);
        ombre.sotto(tel.position.x, tel.position.z, tel.position.y - 0.003, 0.0715, misto(0.1495, 0.09, k), casa.g.y * 2 * fermo, 1 - zona.value[0]!);
        // Il blocco schermo si apre sul logo, poi arriva il sito: quello vero se si può, altrimenti la sua fotografia, che scorre.
        const via = tratto(t, 0.15, 0.45) * tratto(q, 0, 0.4), dopo = liscia(tratto(t, 0.4, 0.8)) * tratto(q, 0.3, 0.8);
        if (app && dopo > 0) vetro.metti(app, foglia.campo(app, t), dopo, onda.value); else vetro.metti(blocco, INTERO, 1 - via); vetro.via = t > 1.6;
        let volano = 0; tel.updateMatrixWorld();
        monete.forEach((c, i) => {
          const s = limita(liscia(tratto(t, 0.6 + i * 0.13, 1.18 + i * 0.13)) * tratto(q, 0, 0.8)), [ax, az] = arrivi[i]!;
          if (s >= 1 && c.s < 1) { onda.value = [ax! / 0.0672 + 0.5, az! / 0.1452 + 0.5, 0, 1]; ultimo = ora; presi++; }
          c.s = s; volano = Math.max(volano, s);
          const fine = v3([ax!, 0.012, az!]).applyMatrix4(tel.worldMatrix), dir = per(tel.quaternion, giraX(s * Math.PI * 2 * (i % 2 ? 1 : -1)));
          porta(c.m, c.casa.p, c.casa.g, fine, dir, s, 0.075); const z = 1 - tratto(s, 0.86, 1) * 0.55; c.m.scale.set(z, z, z); c.m.visible = s < 1;
          if (s > 0 && s < 1) ombre.sotto(c.m.position.x, c.m.position.z, c.m.position.y, 0.03, 0.03, 0, tratto(s, 0, 0.1));
        });
        zona.value[1] = 1 - tratto(volano, 0, 0.08);
        const d = ora - ultimo; onda.value = [onda.value[0]!, onda.value[1]!, d * 0.16, presi && d < 0.9 ? Math.exp(-d * 4.5) : 0];
      },
      trascina: foglia.trascina,
      /** Il telefono vibra due volte e lo schermo si accende di più; poi le monete saltano, una dopo l'altra. */
      cenno(s, f) {
        const vibra = (sale(s, 0, 0.05, 0.26, 0.38) + sale(s, 0.5, 0.55, 0.76, 0.9)) * f, trema = Math.sin(s * 92);
        tel.position.x += trema * 0.0008 * vibra; tel.quaternion.multiply(giraY(trema * 1.5 * G * vibra));
        if (this.q <= 0) vetro.metti(blocco, INTERO, 1, undefined, 1 + 0.45 * sale(s, 0, 0.15, 1.5, 2) * f);
        const salti = monete.map((_, i) => tratto(s, 0.62 + i * 0.17, 1.2 + i * 0.17)); if (!salti.some((k) => k > 0 && k < 1)) return;
        zona.value[1] = 0;
        monete.forEach(({ m }, i) => {
          const k = salti[i]!; m.position.y += 4 * k * (1 - k) * 0.05 * f; m.quaternion.copy(per(giraX(k * Math.PI * 2 * (i % 2 ? 1 : -1)), m.quaternion));
          ombre.sotto(m.position.x, m.position.z, m.position.y - 0.002, 0.031, 0.031, 0, 0.8);
        });
      },
    };
  })();

  // ---- Tablet: a riposo mostra già Docs Review. Si alza davanti a chi guarda e l'app diventa quella vera -------------
  const docs = ((): Voce => {
    const stilo = pezzi.stilo!, posto = riposo(stilo), LUNGO = 0.165; let segno: { t: Tracciato; m: Mesh; u: Program['uniforms'] } | null = null;
    const tab = pezzi.tavoletta!, casa = riposo(tab), vetro = schermi.tavoletta, alto = 36 * G, su = v3([-0.262, 0.205, 0.12]); let sdraiata: Texture | null = null, dritta: Texture | null = null;
    return {
      ...base, id: 'docs', scatole: scatola('tavoletta', 'stilo'), corpi: [corpo(tab)], sagoma: sagoma('tavoletta', 'stilo'), gesto: 3.1,
      get vista(): Vista { return { mira: [su.x, su.y, su.z], angolo: 0, alto: alto + 3 * G, ...(palco.stretta ? { largo: 0.186, alta: 0.255 } : { largo: 0.262, alta: 0.19 }) }; },
      async prepara() { sdraiata = await palco.immagine(dati.siti.docs.immagine!).catch(() => null); void palco.immagine(dati.siti.docs.alta!).then((x) => { dritta = x; }, () => {}); },
      sempre() { if (this.q <= 0) { vetro.girato = false; if (sdraiata) vetro.metti(sdraiata, INTERO, 1, undefined, luceSchermo.value); } },
      posa(q) {
        const k = morbida(q), piedi = palco.stretta && !!dritta, giro = piedi ? 90 * G * morbida(tratto(q, 0.15, 0.95)) : 0, girata = giro > 45 * G;
        porta(tab, casa.p, per(casa.g, giraY(giro)), su, per(verso(0, alto), giraY(giro)), k, 0.02); vetro.girato = girata; vetro.via = q >= 0.9;
        // Mentre passa in verticale lo schermo si spegne un istante e l'app si ridispone, come su un tablet vero.
        const buio = piedi ? Math.exp(-(((giro / G - 45) / 13) ** 2)) : 0;
        if (sdraiata) vetro.metti(girata ? dritta! : sdraiata, INTERO, 1, undefined, misto(luceSchermo.value, 1, k) * (1 - 0.92 * buio), girata);
        zona.value[2] = 1 - tratto(k, 0, 0.12);
        stilo.position.copy(posto.p); stilo.quaternion.copy(posto.g); palco.stilo.value[2] = 0; if (segno) segno.m.visible = false;
        ombre.sotto(tab.position.x, tab.position.z, tab.position.y - 0.003, misto(0.2476, palco.stretta ? 0.1785 : 0.2476, k), misto(0.1785, 0.13, k), casa.g.y * 2 * (1 - k), 1 - zona.value[2]!);
      },
      /** Lo stilo passa sul tablet, cerchia il titolo della pagina e torna al suo posto. Il cerchio dopo un po' sparisce. */
      cenno(s, f) {
        const { l, a } = vetro, U = 4000; // unità del disegno per metro
        if (!segno) {
          const t = new Tracciato(l * U, a * U, 11); t.giro(l * U * 0.505, a * U * 0.176, l * U * 0.385, a * U * 0.068, -0.36, 1.09, -0.012);
          const p = palco.programma(glsl.segnato, { uSegno: { value: palco.tessuto(t.immagine(1.2)) }, uTinta: { value: video(colori.accento) }, uTempo: { value: 0 }, uForza: { value: 0 } }, { trasparente: true }), m = palco.piano(p, l, a, tab, 6); m.position.y = 0.0064;
          segno = { t, m, u: p.uniforms };
        }
        const scrive = tratto(s, 0.66, 1.72), k = sale(s, 0, 0.66, 1.76, 2.5) * f, q = segno.t.punta(scrive); segno.u.uTempo!.value = scrive * 1.04; segno.u.uForza!.value = (1 - morbida(tratto(s, 2.45, 3.05))) * f; segno.m.visible = scrive > 0 && this.q < 0.5;
        palco.stilo.value[2] = tratto(k, 0.01, 0.12);
        const punta = v3([q.x / U - l / 2, 0.0074, q.y / U - a / 2]).applyQuaternion(tab.quaternion).add(tab.position), d = v3([0.62, 0.66, 0.42]).normalize();
        stilo.position.copy(posto.p).lerp(punta, k); stilo.position.y += Math.sin(k * Math.PI) * 0.035; stilo.quaternion.copy(posto.g).slerp(lungoX(d), k).normalize();
        const v = new Vec3(1, 0, 0).applyQuaternion(stilo.quaternion).multiply(LUNGO / 2).add(stilo.position); ombre.sotto(v.x, v.z, v.y, LUNGO * misto(1, 0.7, k), 0.008, Math.atan2(-(v.z - stilo.position.z), v.x - stilo.position.x), tratto(k, 0.02, 0.2) * 0.6);
      },
    };
  })();

  // ---- Portatile: la fotografia del sito compare subito, poi il sito vero prende il suo posto. Se non risponde, scorre da sola ---
  const zenit = ((): Voce => {
    const lid = pezzi.portatile_schermo!, casa = riposo(lid), vetro = schermi.portatile, { immagine, alta } = dati.siti.zenit;
    const foglia = scorre(vetro, 2, 0.45); let larga: Texture | null = null, stretta: Texture | null = null; vetro.riposa = true;
    return {
      ...base, id: 'zenit', vista: PORTATILE, scatole: scatola('portatile', 'portatile_schermo'), corpi: [corpo(lid)], sagoma: sagoma('portatile', 'portatile_schermo'), gesto: 3.6,
      async prepara() { const x = await palco.immagine(palco.stretta && alta ? alta : immagine!); if (palco.stretta && alta) stretta = x; else larga = x; },
      posa(q, t) {
        lid.quaternion.copy(per(casa.g, giraX((1 - rimbalza(tratto(t, 0, 1.1))) * 5 * G * tratto(q, 0, 0.1) * (t < 1.1 ? 1 : 0))));
        if (q <= 0) { foglia.azzera(); vetro.togli(); return; }
        const foto = (palco.stretta ? stretta : larga) ?? larga ?? stretta; if (!foto) { vetro.togli(); return; }
        vetro.metti(foto, foglia.campo(foto, t), liscia(tratto(t, 0.2, 0.6)) * liscia(tratto(q, 0, 0.35)));
      },
      trascina: foglia.trascina,
      comincia() { vetro.scatta(); },
      /** Lo schermo si sveglia, la luce corre sotto i tasti e per un momento si vede il sito. */
      cenno(s, f) {
        vetro.sveglio = s < 3.1 && f > 0; palco.tasti.value = [tratto(s, 0.1, 0.95), sale(s, 0.05, 0.3, 2.7, 3.5) * f];
        const foto = (palco.stretta ? stretta : larga) ?? larga ?? stretta; if (foto && this.q <= 0) vetro.metti(foto, foglia.campo(foto, 0), sale(s, 0.95, 1.35, 2.75, 3.2) * f);
      },
    };
  })();

  // ---- Tovagliolo: si alza, si apre verso il basso e dentro c'è Napkin. Finché il sito non arriva, la penna fa il segno ------------
  const napkin = ((): Voce => {
    const tov = pezzi.tovagliolo!, casa = riposo(tov), mano = new Transform(), { foglio, tovagliolo: vetro } = schermi, alto = 36 * G, su = v3([0.39, 0.205, 0.15]), piega = 1.5 * G;
    foglio.position.set(0, 0.0043, 0.06); foglio.rotation.x = piega; mano.setParent(palco.scena); foglio.setParent(mano); foglio.visible = false;
    const meta = per(verso(0, alto), giraX(-piega)), dove = new Vec3().copy(foglio.position).applyQuaternion(meta).multiply(-1).add(su);
    // Metà di sopra ferma, metà di sotto a strisce: gira attorno alla piega e si incurva.
    const N = 16, L = 0.0854, A = 0.1214, pos = new Float32Array((N + 2) * 6), uv = new Float32Array((N + 2) * 4), idx: number[] = [];
    for (let i = 0; i <= N + 1; i++) { const v = i ? 0.5 + (i - 1) / N / 2 : 0; uv.set([0, v, 1, v], i * 4); if (i <= N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const geo = new Geometry(palco.gl, { position: { size: 3, data: pos, usage: palco.gl.DYNAMIC_DRAW }, uv: { size: 2, data: uv }, index: { data: new Uint16Array(idx) } });
    const tempo = { value: 0 }, alfa = { value: 0 }, tinta = (h: string) => ({ value: video(h) as number[] });
    const p = palco.programma(glsl.velina, { uPenna: palco.penna, uCarta: tinta(fogli.NAPKIN.carta), uBlu: tinta(fogli.NAPKIN.penna), uVerso: { value: [0, Math.sin(alto), Math.cos(alto)] }, uTempo: tempo, uAlfa: alfa }, { trasparente: true, scrivi: true });
    const m = new Mesh(palco.gl, { geometry: geo, program: p, frustumCulled: false, renderOrder: 3 }); m.setParent(foglio);
    const stendi = (apre: number) => {
      const th = Math.PI * (1 - apre); let y = 0.0007 * (1 - apre), z = 0; pos.set([-L, 0, -A, L, 0, -A], 0);
      for (let i = 0; i <= N; i++) { pos.set([-L, y, z, L, y, z], (i + 1) * 6); const f = limita(th + Math.sin(th) * 0.9 * (i / N), 0, Math.PI); y += (Math.sin(f) * A) / N; z += (Math.cos(f) * A) / N; }
      geo.attributes.position!.needsUpdate = true;
    };
    stendi(0);
    return {
      ...base, id: 'napkin', vista: { mira: [su.x, su.y, su.z], angolo: 0, alto, largo: 0.192, alta: 0.266 }, scatole: scatola('tovagliolo'), sagoma: sagoma('tovagliolo'), gesto: 2.3, corpi: [{ m: foglio, da: [-L, -0.004, -A], a: [L, 0.02, A] }],
      posa(q, t, ora) {
        const k = morbida(q), apre = morbida(tratto(t, 0.3, 1.1)) * liscia(tratto(q, 0.25, 0.9)), oscilla = vetro.mostra ? 0 : k;
        porta(tov, casa.p, casa.g, v3([dove.x, dove.y + Math.sin(ora * 1.1) * 0.0016 * oscilla, dove.z]), meta, k, 0.02);
        alfa.value = liscia(tratto(k, 0.02, 0.2)); foglio.visible = alfa.value > 0; tov.visible = alfa.value < 1; mano.position.copy(tov.position); mano.quaternion.copy(tov.quaternion); stendi(apre);
        tempo.value = 1.03 * tratto(t, 0.95, 2.1) * tratto(q, 0.3, 0.9); vetro.via = apre >= 1;
        zona.value[5] = 1 - tratto(k, 0, 0.12);
        ombre.sotto(tov.position.x, tov.position.z, tov.position.y - 0.003, 0.168, misto(0.12, 0.156, k), casa.g.y * 2 * (1 - k), 1 - zona.value[5]!);
      },
      /** Il bordo davanti si solleva come per un soffio d'aria, mentre la penna rifà il segno. */
      cenno(s, f) {
        palco.tempoPenna.value = s >= 0.25 && s < 1.7 && f > 0 ? 0.02 + 1.02 * tratto(s, 0.35, 1.6) : 1.05;
        const alza = (sale(s, 0, 0.42, 0.5, 1.05) + 0.42 * sale(s, 0.85, 1.2, 1.3, 1.9)) * f; if (alza <= 0) return;
        const perno = v3([0, 0, -0.068]), giro = giraX(-15 * G * alza), via = new Vec3().copy(perno).sub(new Vec3().copy(perno).applyQuaternion(giro)).applyQuaternion(tov.quaternion);
        tov.position.add(via); tov.quaternion.multiply(giro); zona.value[5] = Math.min(zona.value[5]!, 1 - tratto(alza, 0, 0.15));
        ombre.sotto(casa.p.x, casa.p.z + 0.01 * alza, 0.012 * alza, 0.168, 0.13, casa.g.y * 2, 1 - tratto(this.q, 0, 0.1));
      },
    };
  })();

  // ---- Mazzo: sei carte, una per plugin -------------------------------------------------------------------------------
  const plugin = ((): Voce => {
    const da = new Vec3(0.045, 0.0162, 0.2), dg = per(giraY(9 * G), giraZ(Math.PI)), carte: { m: Mesh; su: number }[] = []; let scelta = 0;
    const r = { fronte: { value: null as unknown as Texture }, retro: { value: null as unknown as Texture } }, alto = 34 * G;
    // Una volta ogni tanto una carta è olografica: una apertura su dieci, e di sicuro alla quarta senza trovarla.
    let rara = -1, aperto = false, senza = memoria.leggi<number>('mazzo', 0); const viste = Array.from({ length: 6 }, () => [0, 0] as number[]), rare = Array.from({ length: 6 }, () => ({ value: 0 }));
    const mescola = () => { rara = Math.random() < 0.1 || senza >= 3 ? 1 + Math.floor(Math.random() * 5) : -1; senza = rara < 0 ? senza + 1 : 0; memoria.scrivi('mazzo', senza); rare.forEach((x, i) => { x.value = i === rara ? 1 : 0; }); };
    const guarda = (i: number) => { if (i === rara && aperto) trova('rara', t_('È una carta olografica. Ne esce una ogni tanto.', 'It is a holographic card. One turns up now and then.')); };
    return {
      ...base, id: 'plugin', vista: { mira: [0.045, 0.165, 0.13], angolo: 0, alto, largo: 0.4, alta: 0.2 }, scatole: scatola('mazzo'), corpi: [], sagoma: sagoma('mazzo'), gesto: 2.2,
      async prepara() {
        r.fronte.value = palco.tessuto(fogli.facce(dati.plugin)); r.retro.value = await palco.immagine('dorso.webp');
        for (let i = 0; i < 6; i++) {
          const p = palco.programma(glsl.carta, { uFronte: r.fronte, uRetro: r.retro, uCampo: { value: [(i % 3) / 3, Math.floor(i / 3) / 2, 1 / 3, 1 / 2] }, uTinta: palco.tinta, uAlfa: { value: 1 }, uRara: rare[i], uVista: { value: viste[i] } }, { trasparente: true, scrivi: true });
          const m = palco.piano(p, 0.063, 0.088, palco.scena, 3 + i * 0.01); m.visible = false; carte.push({ m, su: 0 }); this.sagoma.push(m); this.corpi!.push({ m, da: [-0.5, 0, -0.5], a: [0.5, 0, 0.5] });
        }
      },
      posa(q, t, ora) {
        if (q > 0 && !aperto && this.t > 0) { aperto = true; mescola(); } else if (q <= 0) aperto = false;
        carte.forEach((c, i) => {
          const k = rimbalza(tratto(t, 0.12 + i * 0.09, 1.25 + i * 0.09)) * liscia(tratto(q, 0, 0.9)), a = (i - 2.5) * 8.5 * G, R = 0.44, z = 1.16;
          c.su += ((i === scelta ? 1 : 0) - c.su) * 0.16;
          // Il ventaglio sta su un piano rivolto alla camera: x a destra, y in alto lungo il piano, n verso chi guarda.
          const x = Math.sin(a) * R, y = Math.cos(a) * R - R + c.su * 0.03 + Math.sin(ora * 0.9 + i * 0.7) * 0.0012, n = i * 0.0011;
          const p = v3([0.045 + x, 0.165 + y * Math.cos(alto) + n * Math.sin(alto), 0.13 - y * Math.sin(alto) + n * Math.cos(alto)]);
          porta(c.m, v3([da.x, da.y + i * 0.0003, da.z]), dg, p, per(verso(0, alto), giraY(-a)), k, 0.03); c.m.scale.set(0.063 * misto(1, z, k), 1, 0.088 * misto(1, z, k)); c.m.visible = k > 0.001;
          if (i === rara) { const o = new Vec3().copy(palco.camera.position).sub(c.m.position).normalize().applyQuaternion(new Quat().copy(c.m.quaternion).inverse()); viste[i]![0] = o.x; viste[i]![1] = o.z + Math.sin(ora * 0.5) * 0.02; }
          ombre.sotto(c.m.position.x, c.m.position.z, c.m.position.y - 0.01, 0.06, misto(0.085, 0.05, limita(k)), 0, limita(k) * 0.42);
        });
      },
      punta(g) { return !!g && carte.some((c) => { const p = sulPiano(g, c.m); return !!p && Math.abs(p[0]) < 0.5 && Math.abs(p[1]) < 0.5; }); },
      tocca(g) {
        for (let i = 5; i >= 0; i--) { const p = sulPiano(g, carte[i]!.m); if (p && Math.abs(p[0]) < 0.5 && Math.abs(p[1]) < 0.5) { scelta = i; dati.scegli(i); guarda(i); return true; } }
        return false;
      },
      set scelta(i: number) { scelta = i; guarda(i); },
      /** Quattro carte escono dal mazzo a ventaglio; quella di sopra gira la faccia un istante. */
      cenno(s, f) {
        const perno = new Vec3(-0.012, 0, 0.05).applyQuaternion(giraY(9 * G)).add(da);
        carte.slice(0, 4).forEach((c, i) => {
          const e = sale(s, i * 0.05, 0.55 + i * 0.05, 1.45 - i * 0.04, 1.95 - i * 0.04) * f; if (e <= 0) return;
          const gira = giraY(-(i + 1) * 13 * G * e), volta = i === 3 ? sale(s, 0.6, 0.95, 1.15, 1.5) * f : 0, p = new Vec3().copy(da).sub(perno).applyQuaternion(gira).add(perno); p.y += 0.0004 * (4 - i) + e * (0.004 + i * 0.0035) + Math.sin(volta * Math.PI) * 0.02 + volta * 0.004;
          c.m.visible = true; const g = per(gira, dg, giraZ(volta * Math.PI));
          if (this.q > 0) { c.m.position.lerp(p, f); c.m.quaternion.slerp(g, f).normalize(); return; } // il mazzo si sta aprendo: da qui passa alla sua posa
          c.m.position.copy(p); c.m.quaternion.copy(g); c.m.scale.set(0.063, 1, 0.088);
          ombre.sotto(p.x, p.z, p.y - 0.014, 0.062, 0.086, (9 - (i + 1) * 13 * e) * G, e * 0.5);
        });
      },
    } as Voce;
  })();

  // ---- Stereo: con la musica i coni si muovono (vedi `spinta` in palco.ts) -----------------------------------------------
  let onde: { m: Mesh; n: number; u: Program['uniforms'] }[] | null = null;
  const musica: Voce = { ...base, id: 'musica', vista: { mira: [-0.545, 0.086, -0.21], angolo: 15 * G, alto: 14 * G, largo: 0.46, alta: 0.25 }, scatole: scatola('stereo'), posa() {}, sagoma: sagoma('stereo'), gesto: 2.5,
    /** Quattro colpi di cassa: i coni spingono e il suono esce ad anelli. */
    cenno(s, f) {
      const COLPO = 0.46, vivo = f > 0 && s < COLPO * 5;
      onde ??= palco.cono.value.flatMap(([x, y, z, r]) => [0, 1].map((n) => { const p = palco.programma(glsl.anello, { uTempo: { value: 1 }, uForza: { value: 0 }, uSpesso: { value: 0.05 } }, { trasparente: true }), m = palco.piano(p, r! * 5.2, r! * 5.2, palco.scena, 2); m.position.set(x! + 0.026 * Math.sin(15 * G), y!, z! + 0.026 * Math.cos(15 * G)); m.quaternion.copy(verso(15 * G, 0)); return { m, n, u: p.uniforms }; }));
      palco.spinta.value = Math.max(palco.spinta.value, s < COLPO * 4 && f > 0 ? 0.021 * Math.exp((-(s % COLPO) / COLPO) * 5) * f : 0);
      // Ogni colpo manda un'onda, che vive due colpi: se ne vedono due alla volta.
      for (const { m, n, u } of onde) { const giro = s - n * COLPO, k = (giro % (COLPO * 2)) / (COLPO * 2); m.visible = vivo && giro >= 0 && giro - (giro % (COLPO * 2)) + n * COLPO < COLPO * 4; u.uTempo!.value = misto(0.34, 1, k); u.uForza!.value = 1.25 * f; }
    } };

  // ---- Bacchette: battono sul rullante il ritmo scritto nel pannello ---------------------------------------------------------
  const batteria = ((): Voce => {
    const punti = [new Vec3(-0.659, 0.0905, 0.108), new Vec3(-0.711, 0.0905, 0.106)], manici = [new Vec3(0.41, 0.4, 0.84), new Vec3(-0.4, 0.4, 0.84)];
    const b = [pezzi.bacchetta_1!, pezzi.bacchetta_2!].map((m, i) => ({ m, casa: riposo(m), colpi: [] as number[], manico: manici[i]!.normalize().multiply(0.4046).add(punti[i]!) }));
    const anelli = [0, 1].map(() => { const p = palco.programma(glsl.anello, { uTempo: { value: 1 }, uForza: { value: 0 }, uSpesso: { value: 0.09 } }, { trasparente: true }), m = palco.piano(p, 0.2, 0.2, palco.scena, 2); m.position.set(-0.685, 0.0874, 0.095); return p; });
    let partita = false, colpi: number[] = [], prova = 0, provata = -99, griglia = -99;
    const suPelle = (g: Raggio | null) => { if (!g || g.d.y >= 0) return null; const t = (0.0874 - g.o.y) / g.d.y, x = g.o.x + g.d.x * t, z = g.o.z + g.d.z * t; return Math.hypot(x + 0.685, z - 0.095) < 0.128 ? x : null; };
    const batti = (i: number, fra: number) => { b[i]!.colpi.push(dati.adesso() + fra); window.dispatchEvent(new CustomEvent('rullante', { detail: { fra } })); };
    const rispondi = (fra: number, battito: number) => { batti(0, fra); batti(1, fra + battito); window.setTimeout(() => trova('toc', t_('Le bacchette conoscono la risposta.', 'The sticks know the reply.')), (fra + battito) * 1000 + 250); };
    /** Cinque colpi col ritmo di «ammazza la vecchia»: gli intervalli stanno come 1, ½, ½, 1. Le bacchette rispondono con gli ultimi due. */
    const bussa = () => {
      const n = colpi.slice(-5); if (n.length < 5) return; const lungo = n[4]! - n[0]!, battito = lungo / 3, [a, b, c, d] = n.slice(1).map((x, i) => x - n[i]!) as [number, number, number, number]; if (lungo < 0.5 || lungo > 7) return;
      // Conta la forma, non il metronomo: due intervalli lunghi ai lati, due corti in mezzo.
      if (Math.min(a, d) < Math.max(b, c) * 1.15 || Math.max(a, d) > Math.min(a, d) * 2.2 || Math.max(b, c) > Math.min(b, c) * 2.2) return;
      window.clearTimeout(prova); colpi = []; rispondi(battito * 2, battito);
    };
    /** Chi batte a caso e poi si ferma sente il ritmo dalle bacchette, finché il segreto non è trovato. */
    const suggerisci = () => { const o = dati.adesso(); if (voce.q < 0.8 || trovato('toc') || o - provata < 9 || o - griglia < 1.5) return; provata = o; colpi = []; dì(t_('Toc, toc-toc, toc, toc.', 'Knock, knock-knock, knock, knock.'), 5); [0.1, 0.6, 0.85, 1.1, 1.6].forEach((s, i) => batti(i % 2, s)); };
    const alza = (colpi: number[], ora: number) => {
      let h = 0.5 + Math.sin(ora * 1.7) * 0.03;
      for (const c of colpi) { const d = ora - c; if (d < 0) h = Math.min(h, misto(0, 1, esce(limita(-d / 0.13)))); else h = Math.min(h, 0.62 * esce(limita(d / 0.2)) + 0.001); if (d < 0 && d > -0.34 && d < -0.13) h = Math.max(h, 0.9); }
      return h;
    };
    const voce: Voce = {
      ...base, id: 'batteria', vista: { mira: [-0.685, 0.13, 0.16], angolo: -8 * G, alto: 33 * G, largo: 0.43, alta: 0.36 }, scatole: scatola('rullante', 'bacchetta_1', 'bacchetta_2'), corpi: b.map((s) => corpo(s.m)), sagoma: sagoma('rullante', 'bacchetta_1', 'bacchetta_2'), gesto: 2.8,
      /** Le bacchette salgono sul rullante, battono quattro colpi e tornano giù: è l'inizio di ciò che fanno quando si apre. */
      comincia(ora) { [1.05, 1.22, 1.39, 1.56].forEach((s, i) => b[i % 2]!.colpi.push(ora + s)); },
      punta: (g) => voce.q > 0.8 && suPelle(g) !== null,
      tocca: (g) => voce.q > 0.8 && suPelle(g) !== null,
      /** Una pressione sulla pelle è un colpo, con la bacchetta più vicina. Il ritmo si misura sull'ora della pressione, non su quando la pagina la legge. */
      premi(g, quando) { const x = suPelle(g); if (voce.q < 0.8 || x === null) return; batti(x > -0.685 ? 0 : 1, 0); colpi = [...colpi.slice(-7), quando]; window.clearTimeout(prova); if (colpi.length > 4) prova = window.setTimeout(suggerisci, 1700); bussa(); },
      gia() { return this.c < 0 ? 0 : tratto(this.c, 0, 0.95) * (1 - tratto(this.c, 1.78, 2.68)); },
      cenno(_, f, ora) { const k = this.gia!() * f; if (k > this.q) this.posa(k, 0, ora); },
      posa(q, t, ora) {
        const k = morbida(limita(q));
        if (q <= 0) partita = false; else if (!partita && t > 0.8) { partita = true; [0.25, 0.45, 0.65, 0.75, 0.85, 1.05].forEach((s, i) => b[i % 2]!.colpi.push(ora + s)); }
        b.forEach((s, i) => {
          s.colpi = s.colpi.filter((c) => ora - c < 0.4);
          const h = alza(s.colpi, ora), tocco = new Vec3().copy(punti[i]!).add(v3([0, 0.135 * h, 0.02 * h])), manico = new Vec3().copy(s.manico).add(v3([0, 0.02 * h, 0]));
          const d = new Vec3().copy(tocco).sub(manico);
          porta(s.m, s.casa.p, s.casa.g, manico, lungoX(d), k, 0.02);
          const v = new Vec3(1, 0, 0).applyQuaternion(s.m.quaternion);
          ombre.sotto(s.m.position.x + v.x * 0.195, s.m.position.z + v.z * 0.195, (s.m.position.y + v.y * 0.195) * 0.6, 0.39 * Math.hypot(v.x, v.z), 0.013, Math.atan2(-v.z, v.x), tratto(k, 0, 0.12) * 0.7);
          const ultimo = s.colpi.filter((c) => c <= ora).at(-1), a = anelli[i]!.uniforms; a.uTempo!.value = ultimo === undefined ? 1 : limita((ora - ultimo) / 0.38); a.uForza!.value = ultimo === undefined ? 0 : 0.5 * k;
        });
        zona.value[3] = 1 - tratto(k, 0, 0.1);
      },
    };
    // Lo stesso ritmo scritto nella griglia: vedi giochi/batteria.ts.
    window.addEventListener('ritmo', (e) => { const { fra, battito } = (e as CustomEvent<{ fra: number; battito: number }>).detail; rispondi(fra + battito, battito); });
    window.addEventListener('colpo', (e) => {
      const { voci, fra } = (e as CustomEvent<{ voci: string[]; fra: number }>).detail, quando = dati.adesso() + fra;
      if (voce.q < 0.5 || !voci.length) return; griglia = quando;
      if (voci.some((v) => v !== 'rullante')) b[0]!.colpi.push(quando);
      if (voci.includes('rullante') || (voci.includes('tom') && voci.length > 1)) b[1]!.colpi.push(quando);
    });
    return voce;
  })();

  // ---- Taccuino: si apre, i fogli si sfogliano, la penna si alza e disegna --------------------------------------------
  const chi = ((): Voce & { apertura: number } => {
    const parti = [pezzi.quaderno_copertina!, pezzi.quaderno_interno!].map((m) => ({ m, casa: riposo(m) })), dorso = new Transform();
    dorso.position.copy(parti[0]!.casa.p); dorso.quaternion.copy(parti[0]!.casa.g); dorso.setParent(palco.scena);
    const N = 20, L = 0.137, A = 0.203, ULTIMA = 2, PIENA = 177.5 * G, SPESSO = 0.0003;
    // Quattro fogli: tre si girano, l'ultimo resta fermo. Il dietro di uno e il davanti del successivo fanno un'apertura.
    const uv = new Float32Array((N + 1) * 4), idx: number[] = [], comune = { uMisura: { value: [L, A] }, uVele: { value: [[1, 0], [1, 0], [1, 0]] }, uTinta: palco.tinta, uPenna: { value: [0.055, 0.215, 0.46] }, uCorallo: { value: [0.88, 0.3, 0.21] }, uOmbra: { value: [0, 0, 1, 0] }, uPeso: { value: [0, 0] } };
    for (let i = 0; i <= N; i++) { uv.set([i / N, 0, i / N, 1], i * 4); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    const risma = [0, 1, 2, 3].map(() => {
      const pos = new Float32Array((N + 1) * 6), ang = new Float32Array((N + 1) * 2), u = { ...comune, uDavanti: { value: palco.vuota }, uDietro: { value: palco.vuota }, uTempo: { value: [0, 0] } };
      const geo = new Geometry(palco.gl, { position: { size: 3, data: pos, usage: palco.gl.DYNAMIC_DRAW }, uv: { size: 2, data: uv }, angolo: { size: 1, data: ang, usage: palco.gl.DYNAMIC_DRAW }, index: { data: new Uint16Array(idx) } });
      const m = new Mesh(palco.gl, { geometry: geo, program: palco.programma(glsl.foglio, u, { vertex: glsl.verticeFoglio, trasparente: true, scrivi: true }), frustumCulled: false, renderOrder: 3 }); m.setParent(dorso); m.visible = false;
      return { m, pos, ang, geo, u };
    });
    const giri = new Inseguitore([0, 0, 0]); let dove = 0, lato = 0, quieto = true, presa: { k: number; x0: number; x: number; v: number } | null = null;
    // Di quanto il foglio sotto il puntatore si solleva, foglio per foglio.
    const lembo = [0, 0, 0], inclina = (k: number) => limita(giri.x[k]! + lembo[k]!);
    /** Il foglio che si sta per girare parte da dov'è, già sollevato: da qui in poi conta solo il giro. */
    const stacca = (k: number) => { giri.sposta(k, inclina(k)); lembo[k] = 0; };
    // Quanto è disegnata ogni apertura, e quanta parte tocca alla pagina di sinistra. Un disegno lasciato a metà resta così finché non si torna.
    const fatto = [0, 0, 0], parte = [0.5, 0.5, 0.5], lungo = [1, 1, 1]; const tratti: { punta(k: number): { x: number; y: number; su: number }; lunghezza: number }[] = []; let passo = 0; const pronta = () => tratti.length > dove * 2 + 1;
    const penna = pezzi.penna!, posto = riposo(penna), mano = new Inseguitore([0, 0, 0]); let lavoro = 0, arrivata = false;

    /** Dove il raggio incontra le pagine aperte: x dalla cucitura, z dal centro. */
    const sullaPagina = (r: Raggio) => { const inv = new Mat4().inverse(dorso.worldMatrix), o = new Vec3().copy(r.o).applyMatrix4(inv), d = new Vec3().copy(r.o).add(r.d).applyMatrix4(inv).sub(o), t = (0.002 - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t] as const; };
    const dentro = ([x, z]: readonly [number, number]) => Math.abs(x) < L * 1.03 && Math.abs(z) < A * 0.52;
    const vai = (i: number) => { if (i < 0 || i > ULTIMA || i === dove) return; stacca(i > dove ? dove + 1 : dove); dove = i; dati.suona('chi-sono'); dati.sfoglia(i); };
    const gira = (verso: number) => verso !== 0 && dove + verso >= 0 && dove + verso <= ULTIMA;
    /** Il bordo del foglio segue il dito: da lì si ricava di quanto è girato. */
    const tenuto = () => { const p = presa!, orlo = p.x0 > 0 ? L + (p.x - p.x0) * 1.3 : -L + (p.x - p.x0) * 1.3; return Math.acos(limita(orlo / L, -1, 1)) / Math.PI; };

    /** Mette un foglio all'angolo `th`, un po' curvo mentre passa da una parte all'altra. */
    const piega = (k: number, th: number) => {
      const { pos, ang, geo } = risma[k]!, curva = Math.sin(th) * 1.15; let x = 0.001, y = misto((3 - k) * SPESSO, k * SPESSO, th / Math.PI) + 0.0006 + Math.sin(th) * 0.001;
      for (let i = 0; i <= N; i++) {
        pos.set([x, y, -A / 2, x, y, A / 2], i * 6);
        const f = limita(th - curva * (i / N) * (1 - (i / N) * 0.35), 0, Math.PI); ang.set([f, f], i * 2); x += (Math.cos(f) * L) / N; y += (Math.sin(f) * L) / N;
      }
      geo.attributes.position!.needsUpdate = geo.attributes.angolo!.needsUpdate = true;
    };

    /**
     * La penna: ferma al suo posto, in attesa sopra il taccuino mentre i fogli girano, oppure con la punta sulla pagina.
     * Sa in anticipo dove andrà, così il filtro la rende fluida senza farla restare indietro.
     */
    const muoviPenna = (dt: number, serve: boolean, ferma: boolean) => {
      const FORZA = 58, lavora = serve && fatto[dove]! < 1 && pronta(); lavoro = limita(lavoro + (lavora ? dt / 0.7 : -dt / 0.85));
      const k = morbida(lavoro); zona.value[6] = 1 - tratto(k, 0, 0.08); if (!ferma || !lavora) arrivata = false;
      if (k <= 0 || !pronta()) { penna.position.copy(posto.p); penna.quaternion.copy(posto.g); comune.uPeso.value[0] = 0; mano.metti([0.03, -0.2, 0.03]); return; }
      let meta: Terna = [0.03, -0.2, 0.034];
      if (ferma || !lavora) {
        const f = limita(fatto[dove]! + (passo * 4) / FORZA), q = parte[dove]!, sx = f < q, p = tratti[dove * 2 + (sx ? 0 : 1)]!.punta(sx ? f / q : (f - q) / (1 - q)), x = sx ? -L * (1 - p.x / 640) : (L * p.x) / 640;
        // La pagina di sinistra sta sulla copertina, che resta un po' inclinata.
        meta = [x, (p.y / 948 - 0.5) * A, 0.0012 + (sx ? -x * Math.tan(Math.PI - PIENA) : 0) + p.su * 0.013];
      }
      mano.passo(meta, arrivata ? FORZA : 15, dt); const [x, z, h] = mano.x as unknown as Terna; if (ferma && lavora && lavoro > 0.96 && Math.hypot(x - meta[0], z - meta[1], h - meta[2]) < 0.003) arrivata = true;
      const l = 0.139, d = new Vec3(0.44 - x * 0.8, 0.74, 0.6).normalize().applyQuaternion(dorso.quaternion), punta = new Vec3(x, h, z).applyQuaternion(dorso.quaternion).add(dorso.position);
      penna.position.copy(posto.p).lerp(punta, k); penna.position.y += Math.sin(k * Math.PI) * 0.04; penna.quaternion.copy(posto.g).slerp(lungoX(d), k).normalize();
      // L'ombra parte dalla punta e si allunga dalla parte opposta alla luce che c'è.
      const [g, s] = palco.ora.value as [number, number], peso = s / (g + s + 1e-6), alta = Math.max(0, h - (x < 0 ? -x * 0.0437 : 0) - 0.0012), su = d.y * l + alta, cx = punta.x + d.x * l, cz = punta.z + d.z * l, indietro = new Quat().copy(dorso.quaternion).inverse();
      const cade = (px: number, pz: number, py: number) => new Vec3(px + py * misto(0.96, (px - LAMPADINA[0]) / (LAMPADINA[1] - py), peso) - dorso.position.x, 0, pz + py * misto(-0.39, (pz - LAMPADINA[2]) / (LAMPADINA[1] - py), peso) - dorso.position.z).applyQuaternion(indietro);
      const a = cade(punta.x, punta.z, alta), b = cade(cx, cz, su); comune.uOmbra.value = [a.x, a.z, b.x, b.z]; comune.uPeso.value = [0.42 * tratto(k, 0.7, 1) * Math.exp(-alta * 22), alta];
      if (k < 0.98) ombre.sotto(penna.position.x + d.x * 0.06, penna.position.z + d.z * 0.06, penna.position.y, misto(l, 0.09, k), 0.01, misto(79 * G, Math.atan2(-d.z, d.x), k), (1 - zona.value[6]!) * (1 - tratto(k, 0.7, 0.98)));
    };

    let copertina = 0; const stesi = [0, 0, 0, 0]; // gli angoli dell'ultima posa: il gesto che si spegne non li abbassa
    const voce: Voce & { apertura: number } = {
      ...base, id: 'chi-sono', get vista(): Vista { return { mira: [0.533, 0.02, 0.088], angolo: -14 * G, alto: 68 * G, largo: palco.stretta ? 0.302 : 0.33, alta: 0.25 }; }, scatole: scatola('quaderno'), corpi: parti.map((x) => corpo(x.m)), sagoma: [...sagoma('quaderno'), ...parti.map((x) => x.m)], gesto: 2.1,
      /** La copertina si solleva con le prime pagine dietro, e si richiude. */
      cenno(s, f) {
        const alza = (s: number) => (sale(s, 0, 0.55, 0.75, 1.3) + 0.24 * sale(s, 1.15, 1.4, 1.45, 1.8)) * f, k = alza(s), apre = voce.q > 0; if (k <= 0) return;
        for (const p of parti) p.m.quaternion.copy(per(p.casa.g, giraZ(Math.max(k * 34 * G, apre ? copertina : 0))));
        [0.62, 0.3, 0].forEach((quanto, i) => { const r = risma[i]!, th = alza(s - 0.05 * (i + 1)) * 34 * G * quanto; if (apre && th <= stesi[i]!) return; r.m.visible = true; r.m.renderOrder = 3 + (3 - i) * 0.01; piega(i, th); });
      },
      get apertura() { return dove; }, set apertura(i) { vai(i); },
      async prepara() {
        const { pagine } = await import('./taccuino'), k = palco.fine ? 1.6 : 1.15;
        for (const [i, f] of pagine(dati.persona.nome, dati.persona.mestiere.toLowerCase(), new Date()).entries()) {
          const t = f(), im = palco.tessuto(t.immagine(k)); im.update(0); tratti.push(t);
          if (i % 2) { const d = i >> 1; risma[d + 1]!.u.uDavanti.value = im; lungo[d] = tratti[i - 1]!.lunghezza + t.lunghezza; parte[d] = tratti[i - 1]!.lunghezza / lungo[d]!; } else risma[i >> 1]!.u.uDietro.value = im;
          await new Promise((r) => window.setTimeout(r)); // una pagina alla volta, per non fermare le animazioni
        }
      },
      punta(r) { const p = r && voce.q > 0.9 ? sullaPagina(r) : null; lato = !p || !dentro(p) ? 0 : Math.sign(p[0]); return gira(lato); },
      tocca(r) { const p = sullaPagina(r); if (voce.q < 0.6 || !dentro(p)) return false; vai(dove + (p[0] > 0 ? 1 : -1)); return true; },
      prende(r) { const p = sullaPagina(r); if (voce.q < 0.9 || !dentro(p) || !gira(Math.sign(p[0]))) return false; presa = { k: p[0] > 0 ? dove + 1 : dove, x0: p[0], x: p[0], v: 0 }; stacca(presa.k); return true; },
      muove(r, dt) { if (!presa) return; const x = limita(sullaPagina(r)[0], -2 * L, 2 * L); presa.v = misto(presa.v, (x - presa.x) / dt, 0.5); presa.x = x; },
      lascia(annulla) { if (!presa) return; const p = presa, g = tenuto(); presa = null; if (annulla) return; if (p.x0 > 0 ? g > 0.5 || (p.v < -0.25 && g > 0.08) : g < 0.5 || (p.v > 0.25 && g < 0.92)) vai(p.x0 > 0 ? p.k : p.k - 1); },
      sempre(dt) {
        const { q, t } = voce; if (q <= 0 && lavoro <= 0) { if (giri.x[0]) { giri.metti([0, 0, 0]); lembo.fill(0); presa = null; lato = 0; } return; }
        // I fogli partono uno dopo l'altro, anche quando se ne girano due.
        const g = giri.x, meta = [t > 0.55 ? 1 : 0, dove >= 1 && g[0]! > 0.35 ? 1 : dove < 1 && g[2]! > 0.65 ? 1 : 0, dove >= 2 && g[1]! > 0.35 ? 1 : 0]; if (presa) meta[presa.k] = tenuto();
        giri.passo(meta, presa ? 22 : 6.4, dt);
        // Il lembo si solleva solo a fogli fermi, altrimenti il foglio di sotto passerebbe attraverso quello che gira.
        quieto = !presa && meta.every((m, i) => Math.abs(m - g[i]!) < 0.004);
        for (let i = 0; i <= ULTIMA; i++) lembo[i] = lembo[i]! + ((quieto && gira(lato) && i === (lato > 0 ? dove + 1 : dove) ? lato * 0.035 : 0) - lembo[i]!) * (1 - Math.exp(-9 * dt));
        // Si disegna quando i fogli sono arrivati.
        const ferma = q > 0.9 && t > 1.5 && !presa && pronta() && meta.every((m, i) => Math.abs(m - g[i]!) < 0.03) && meta[dove] === 1;
        passo += ((ferma && arrivata && fatto[dove]! < 1 ? 4300 / lungo[dove]! : 0) - passo) * (1 - Math.exp(-5 * dt)); if (!ferma) passo = 0;
        fatto[dove] = limita(fatto[dove]! + passo * dt);
        for (let i = 0; i <= ULTIMA; i++) { risma[i]!.u.uTempo.value[1] = tratto(fatto[i]!, 0, parte[i]!); risma[i + 1]!.u.uTempo.value[0] = tratto(fatto[i]!, parte[i]!, 1); }
        muoviPenna(dt, q > 0.7 && t > 0.9, ferma);
      },
      posa(q, t) {
        const apre = morbida(tratto(t, 0.05, 1.05)) * morbida(limita(q)), aperto = apre > 0.02, g = [inclina(0), inclina(1), inclina(2), 0]; copertina = apre * PIENA;
        for (const p of parti) p.m.quaternion.copy(per(p.casa.g, giraZ(apre * PIENA)));
        // Un foglio non supera mai quello che ha davanti, anche quando ne girano due insieme.
        for (let i = ULTIMA - 1; i >= 0; i--) g[i] = limita(Math.max(g[i]!, g[i + 1]! + 0.03 * Math.sin(g[i + 1]! * Math.PI)));
        // Si disegnano solo i fogli che si vedono: quelli in movimento e il primo di ogni parte. Dal basso verso l'alto, così i bordi sfumano su ciò che hanno sotto.
        const via = g.map((x) => x > 0.002 && x < 0.998), sx = g.findLastIndex((x) => x >= 0.998), dx = g.findIndex((x) => x <= 0.002);
        risma.forEach((r, i) => {
          const th = (stesi[i] = Math.min(g[i]! * Math.PI, copertina)); if (i <= ULTIMA) comune.uVele.value[i] = [Math.cos(th), aperto ? Math.max(0, Math.sin(th) - 0.05) / 0.95 : 0];
          r.m.visible = aperto && (via[i]! || i === sx || i === dx); if (!r.m.visible) return;
          r.m.renderOrder = 3 + (g[i]! > 0.5 ? i : 3 - i) * 0.01; piega(i, th);
        });
        if (apre > 0.5) ombre.sotto(0.531 - 0.071 * Math.cos(14 * G), 0.066, 0.002, 0.142, 0.21, -14 * G, tratto(apre, 0.7, 1) * 0.9);
      },
    };
    return voce;
  })();

  // ---- Biglietto da visita: si alza e mostra il lato con i contatti, che si toccano ---------------------------------------
  const contatti = ((): Voce => {
    const m = pezzi.biglietto!, casa = riposo(m), alto = 34 * G, su = new Vec3(0.605, 0.165, 0.29), L = 0.088, A = 0.056, grande = 1.75, { legami } = dati; let retro: Mesh | null = null, sopra = false, mossa = 1, prima = 0;
    // Sotto il biglietto ce n'è un altro uguale: stessa forma e stessa luce, più in basso di uno spessore.
    const sotto = new Mesh(palco.gl, { geometry: m.geometry, program: m.program, frustumCulled: false }); sotto.position.copy(m.position); sotto.position.y -= 0.0005; sotto.quaternion.copy(m.quaternion); sotto.setParent(palco.scena); sotto.visible = false;
    // I collegamenti veri stanno in un riquadro della pagina disteso sul biglietto. Sotto il puntatore il biglietto sta fermo.
    legami.addEventListener('pointerover', () => { sopra = true; }); legami.addEventListener('pointerout', () => { sopra = false; });
    return {
      ...base, id: 'contatti', get vista(): Vista { return { mira: [su.x, su.y, su.z], angolo: 0, alto, largo: palco.stretta ? 0.156 : 0.18, alta: 0.125 }; }, scatole: scatola('biglietto', 'biglietti'), corpi: [corpo(m)], sagoma: sagoma('biglietto', 'biglietti'), gesto: 2, spazio: 0.05,
      async prepara() {
        const { c, riquadri } = fogli.biglietto(dati.persona, dati.canali); [...legami.children].forEach((x, i) => { const [a, b, l, h] = riquadri[i]!; (x as HTMLElement).style.cssText = `left:${a}px;top:${b}px;width:${l}px;height:${h}px`; });
        const p = palco.programma(glsl.schermo, { uImmagine: { value: palco.tessuto(c) }, uCampo: { value: [0, 0, 1, 1] }, uMisura: { value: [L, A] }, uRaggio: { value: 0.0022 }, uAcceso: { value: 1 }, uLuce: luceCarta, uGirato: { value: 0 }, uOnda: { value: [0, 0, 0, 0] } }, { trasparente: true, scrivi: true });
        retro = palco.piano(p, L, A, m, 2); retro.position.y = -0.0002; retro.rotation.x = Math.PI;
      },
      posa(q, t, ora) {
        mossa += ((sopra ? 0 : 1) - mossa) * (1 - Math.exp(-9 * Math.min(0.05, Math.abs(ora - prima)))); prima = ora;
        const k = morbida(limita(q)), volta = morbida(tratto(t, 0.4, 1.2)) * tratto(q, 0, 0.7), g = per(verso(Math.sin(ora * 0.6) * 0.05 * k * mossa, alto + Math.sin(ora * 0.8) * 0.03 * k * mossa), giraX(volta * Math.PI)), z = misto(1, grande, k);
        porta(m, casa.p, casa.g, v3([su.x, su.y + Math.sin(ora) * 0.002 * mossa, su.z]), g, k); m.scale.set(z);
        if (retro) retro.visible = k > 0.02; sotto.visible = k > 0;
        const pronto = !!retro && volta > 0.9 && q > 0.9; legami.classList.toggle('su', pronto); if (pronto) schermi.appoggia(legami, retro!, ...fogli.BIGLIETTO); else sopra = false;
        zona.value[4] = 1 - tratto(k, 0, 0.08); ombre.sotto(m.position.x, m.position.z, m.position.y, L * z, A * z * misto(1, 0.6, k), casa.g.y * 2 * (1 - k), 1 - zona.value[4]!);
      },
      /** Il biglietto di sopra si alza verso chi guarda, come quando qualcuno lo porge. */
      cenno(s, f) {
        const k = sale(s, 0, 0.55, 1.15, 1.8) * f; if (k <= 0) return; sotto.visible = true;
        m.position.y += 0.042 * k; m.position.z -= 0.006 * k; m.quaternion.copy(per(giraX(38 * G * k), giraY(Math.sin(s * 5.2) * 0.12 * k), m.quaternion));
        if (this.q <= 0) ombre.sotto(m.position.x, m.position.z, m.position.y - 0.006, L, A * misto(1, 0.8, k), casa.g.y * 2, tratto(k, 0.02, 0.2) * 0.8);
      },
    };
  })();

  // ---- Ramen: le bacchette prendono ciò che è scelto nel pannello, un pezzo alla volta, e lo tengono sollevato -------------------
  const giappone = ((): Voce & { scelta: number } => {
    const { ciotola } = B, C = new Vec3((ciotola![0][0] + ciotola![1][0]) / 2, 0, (ciotola![0][2] + ciotola![1][2]) / 2), PIANO = 0.0505, alto = 42 * G, SU = new Vec3(0, 1, 0), OCCHIO = new Vec3(0, Math.sin(alto), Math.cos(alto));
    const somma = (a: Vec3, b: Vec3, k = 1) => new Vec3().copy(b).multiply(k).add(a), via = (a: Vec3, b: Vec3, k: number) => new Vec3().copy(a).lerp(b, k);
    /** La parte di `a` perpendicolare a `d`; il giro che porta una coppia di direzioni perpendicolari su un'altra. */
    const retto = (a: Vec3, d: Vec3) => somma(a, d, -a.dot(d)).normalize(), base3 = (x: Vec3, y: Vec3) => new Quat().fromMatrix3(new Mat3(...x, ...y, ...new Vec3().cross(x, y)));
    const gira = (x: Vec3, y: Vec3, a: Vec3, b: Vec3) => per(base3(a, b), base3(x, y).inverse());

    // I pezzi di ogni scheda, dopo gli spaghetti. Le bacchette prendono il secondo di ogni coppia, che sta davanti o sopra; l'altro resta lì.
    const parti = [['uovo_1', 1], ['uovo_2', 1], ['chashu_1', 2], ['chashu_2', 2], ['naruto_1', 3], ['naruto_2', 3], ['nori_1', 4], ['nori_2', 4], ['negi', 5]].map(([n, di]) => {
      const m = pezzi[n as string]!, c = corpo(m);
      return { m, di: di as number, casa: riposo(m), r: Math.max(c.a[0] - c.da[0], c.a[2] - c.da[2]) / 2, raggio: Math.hypot(...c.a.map((x, j) => x - c.da[j]!)) / 2 };
    });
    const aste = [pezzi.hashi_1!, pezzi.hashi_2!].map((m) => ({ m, casa: riposo(m) })), LUNGA = 0.206;

    /**
     * Una presa. `p` è il punto fra le due bacchette, `d` va dalla punta all'impugnatura, `n` è la faccia di ciò che tengono; i valori con
     * la k sono quelli in aria. Le fette stanno fra una bacchetta sopra e una sotto (`piatta`), il resto fra due bacchette affiancate.
     * `stretta`: metà della distanza fra le bacchette chiuse; `oltre`: quanto le punte superano la presa.
     */
    interface Presa { p: Vec3; d: Vec3; n: Vec3; pk: Vec3; dk: Vec3; nk: Vec3; piatta: boolean; stretta: number; oltre: number; pezzo?: { m: Mesh; casa: ReturnType<typeof riposo>; e: Vec3; n: Vec3; p: Vec3 } }
    const prese: Presa[] = [];
    const ferri = (x: number, y: number, z: number) => new Vec3(x, y, z).normalize(), D = ferri(0.66, 0.4, 0.6), DK = ferri(0.85, 0.40, 0.30);
    prese[0] = { p: v3([C.x - 0.020, PIANO + 0.004, C.z + 0.041]), d: D, n: retto(SU, D), pk: v3([C.x - 0.010, PIANO + 0.077, C.z + 0.032]), dk: ferri(0.72, 0.38, 0.56), nk: SU, piatta: false, stretta: 0.0036, oltre: 0.027 };
    for (const [nome, di, d, dentro, piatta, mezzo] of [['uovo_2', 1, ferri(0.88, 0.44, 0.19), 0.12, false, 0], ['chashu_2', 2, D, 0.70, true, 0], ['naruto_2', 3, ferri(0.6, 0.52, 0.55), 0.62, true, 0], ['nori_2', 4, ferri(0.92, 0.34, 0.18), 0.68, true, 0.0006]] as const) {
      const m = pezzi[nome]!, casa = riposo(m), c = corpo(m), v = m.geometry.attributes.position!.data as Float32Array, indietro = new Quat().copy(casa.g).inverse(), centro = v3(c.a.map((x, i) => (x + c.da[i]!) / 2)), asse = di === 4 ? 2 : 1; // il lato sottile: il nori è modellato in piedi
      const nl = new Vec3(0, 0, 0); nl[asse] = 1; if (new Vec3().copy(nl).applyQuaternion(casa.g).dot(OCCHIO) < 0) nl[asse] = -1; const n = new Vec3().copy(nl).applyQuaternion(casa.g), e = retto(new Vec3().copy(d).applyQuaternion(indietro), nl), l = new Vec3().cross(e, nl);
      // Quanto è largo il pezzo da quella parte, e lì quanto è alto e quanto è spesso.
      let bordo = 0; const punti = Array.from({ length: v.length / 3 }, (_, i) => somma(v3(v.subarray(i * 3, i * 3 + 3)), centro, -1)); for (const q of punti) if (Math.abs(q.dot(l)) < 0.004) bordo = Math.max(bordo, q.dot(e));
      const p = new Vec3().copy(e).multiply(bordo * dentro); let fianco = 0, qui = 0, quanti = 0; for (const q of punti) { if (Math.abs(q.dot(e) - bordo * dentro) < 0.004) fianco = Math.max(fianco, Math.abs(q.dot(l))); const via = somma(q, p, -1); via[asse] = 0; if (mezzo && via.len() < 0.005) { qui += q[asse]; quanti++; } }
      p[asse] = quanti ? qui / quanti : 0; p.add(centro); if (di === 1) p.y = c.a[1] - 0.0052;
      const spesso = mezzo || (c.a[asse]! - c.da[asse]!) / 2, dk = DK, nk = retto(OCCHIO, dk), pw = new Vec3().copy(p).applyQuaternion(casa.g).add(casa.p);
      prese[di] = { p: pw, d, n: retto(n, d), pk: somma(v3([C.x - 0.004, 0.139, C.z + 0.026]), dk, bordo * dentro), dk, nk, piatta, stretta: piatta ? spesso + 0.0015 : fianco * 0.93 + 0.0016, oltre: piatta ? 0.011 : 0.022, pezzo: { m, casa, e, n: nl, p } };
    }

    // Gli anelli del cipollotto sono un pezzo solo: qui ognuno torna da sé. Quelli più vicini alla presa salgono, chi sta su una fetta la segue.
    const anelli = (() => {
      const m = pezzi.negi!, g = m.geometry, x = g.attributes.position!.data as Float32Array, idx = g.attributes.index!.data as Uint16Array, casa = Float32Array.from(x), capo = Array.from({ length: x.length / 3 }, (_, i) => i), stessi = new Map<string, number>();
      const radice = (i: number): number => { while (capo[i] !== i) i = capo[i] = capo[capo[i]!]!; return i; }, unisci = (a: number, b: number) => { capo[radice(a)] = radice(b); };
      for (let i = 0; i < capo.length; i++) { const k = [0, 1, 2].map((j) => Math.round(casa[i * 3 + j]! * 2e5)).join(); const y = stessi.get(k); if (y === undefined) stessi.set(k, i); else unisci(i, y); }
      for (let i = 0; i < idx.length; i += 3) { unisci(idx[i]!, idx[i + 1]!); unisci(idx[i]!, idx[i + 2]!); }
      const gruppi = new Map<number, number[]>(); capo.forEach((_, i) => { const r = radice(i); if (!gruppi.has(r)) gruppi.set(r, []); gruppi.get(r)!.push(i); });
      const tutti = [...gruppi.values()].map((v) => { const c = new Vec3(); for (const i of v) c.add(v3(casa.subarray(i * 3, i * 3 + 3))); c.multiply(1 / v.length).applyQuaternion(m.quaternion).add(m.position); return { v, c, con: 0, posto: new Vec3() }; });
      for (const a of tutti) for (const di of [1, 2, 3]) { const { m: p, casa: k } = prese[di]!.pezzo!, q = somma(a.c, k.p, -1).applyQuaternion(new Quat().copy(k.g).inverse()), b = corpo(p); if (Math.hypot((2 * q.x - b.a[0] - b.da[0]) / (b.a[0] - b.da[0]), (2 * q.z - b.a[2] - b.da[2]) / (b.a[2] - b.da[2])) < 0.94 && q.y > b.a[1] - 0.002 && q.y < b.a[1] + 0.006) { a.con = di; a.posto = q; } }
      const liberi = tutti.filter((a) => !a.con), folla = (a: (typeof tutti)[number]) => liberi.filter((b) => somma(a.c, b.c, -1).len() < 0.009).length, centro = liberi.reduce((x, y) => (folla(y) > folla(x) ? y : x)).c, lontano = (a: (typeof tutti)[number]) => somma(a.c, centro, -1).len() - 1.6 * a.c.y, presi = [...liberi].sort((a, b) => lontano(a) - lontano(b)).slice(0, 14);
      presi.forEach((a, i) => { a.con = 5; const t = i * 2.4, r = 0.0082 * Math.sqrt((i + 0.5) / presi.length); a.posto = new Vec3(Math.cos(t) * r * 1.35, Math.sin(t) * r + 0.001, ((i % 3) - 1) * 0.0019); });
      const p = new Vec3(); let mosso = false;
      /** `quanto` (0-1): quanto gli anelli di quella presa seguono le bacchette, o la fetta. */
      const segui = (di: number, quanto: number, dove: (posto: Vec3) => Vec3, giro: Quat) => {
        if (quanto <= 0 && !mosso) return; mosso = quanto > 0; const nudo = new Quat(), g_ = nudo.slerp(giro, quanto), dentro = new Quat().copy(m.quaternion).inverse();
        for (const a of tutti) { const mio = a.con === di, c = mio ? via(a.c, dove(a.posto), quanto) : a.c; for (const i of a.v) { if (!mio || quanto <= 0) { x[i * 3] = casa[i * 3]!; x[i * 3 + 1] = casa[i * 3 + 1]!; x[i * 3 + 2] = casa[i * 3 + 2]!; continue; } p.copy(v3(casa.subarray(i * 3, i * 3 + 3))).applyQuaternion(m.quaternion).add(m.position).sub(a.c).applyQuaternion(g_).add(c).sub(m.position).applyQuaternion(dentro); x[i * 3] = p.x; x[i * 3 + 1] = p.y; x[i * 3 + 2] = p.z; } }
        g.attributes.position!.needsUpdate = true;
      };
      return { centro, segui };
    })();
    prese[5] = { p: somma(anelli.centro, SU, 0.001), d: ferri(0.6, 0.62, 0.5), n: retto(SU, ferri(0.6, 0.62, 0.5)), pk: v3([C.x + 0.002, 0.132, C.z + 0.030]), dk: ferri(0.74, 0.44, 0.5), nk: retto(SU, ferri(0.74, 0.44, 0.5)), piatta: false, stretta: 0.0052, oltre: 0.011 };

    const N = glsl.FILI, M = 52, K = 8, pos = new Float32Array(N * (M + 1) * (K + 1) * 3), idx: number[] = [];
    for (let n = 0, v = 0; n < N; n++) for (let i = 0; i <= M; i++) for (let k = 0; k <= K; k++, v++) { pos.set([lungoFilo(i / M), (k / K) * Math.PI * 2, n], v * 3); if (i && k) { const q = v, p = v - K - 1; idx.push(p - 1, q - 1, q, p - 1, q, p); } }
    const u = { uPresa: { value: [0, 0, 0] as number[] }, uAsta: { value: [1, 0, 0] as number[] }, uPiede: { value: [prese[0].p.x, PIANO, prese[0].p.z] }, uTempo: { value: 0 }, uTeso: { value: 0 }, uLampada: { value: LAMPADINA }, uOcchio: { value: [0, 0, 0] as number[] } };
    const fili = new Mesh(palco.gl, { geometry: new Geometry(palco.gl, { position: { size: 3, data: pos }, index: { data: new Uint16Array(idx) } }), program: palco.programma(glsl.spaghetti, u, { vertex: glsl.verticeSpaghetti }), frustumCulled: false });
    fili.setParent(palco.scena); fili.visible = false;
    /** `chi` è ciò che le bacchette stanno prendendo; cambia solo quando sono di nuovo ferme sopra la ciotola. */
    let scelta = 0, chi = 0, fase = 0; const PRONTE = 0.85, SOPRA = v3([C.x + 0.006, PIANO + 0.072, C.z + 0.026]);
    /** Le bacchette in funzione del tempo: si alzano, scendono, stringono e risalgono con ciò che hanno preso. */
    const pose = (ora: number) => {
      const x = prese[chi]!, giu = morbida(tratto(fase, PRONTE, 1.24)), entra = morbida(tratto(fase, 1.12, 1.44)), stringe = morbida(tratto(fase, 1.4, 1.62)), tira = morbida(tratto(fase, 1.62, 2.7)), mossa = tira * Math.sin(ora * 1.3);
      // Le fette si prendono di lato, infilando una bacchetta sotto; il resto dall'alto.
      const arrivo = x.piatta ? somma(x.p, x.d, 0.034) : somma(x.p, SU, 0.028), p = via(via(via(SOPRA, arrivo, giu), x.p, entra), x.pk, tira); p.y += mossa * 0.0022;
      const d = via(via(D, x.d, giu), x.dk, tira); d.y += Math.sin(ora * 1.3 + 0.6) * 0.010 * tira; d.normalize(); const n = retto(via(via(SU, x.n, giu), x.nk, tira), d), fianco = new Vec3().cross(d, n);
      const torce = x.piatta ? giu * Math.PI / 2 : 0, lato = somma(new Vec3().copy(fianco).multiply(Math.cos(torce)), n, Math.sin(torce)), apre = misto(misto(0.0105, x.stretta + 0.0055, giu), x.stretta, stringe), mano = misto(0.0115, Math.max(0.0095, x.stretta * 0.72), stringe);
      return { tira, stringe, p, d, n, bacchette: [-1, 1].map((l) => { const presa = somma(p, lato, l * apre), dir = somma(somma(p, d, LUNGA - x.oltre), lato, l * mano).sub(presa).normalize(); return { da: somma(presa, dir, -x.oltre), d: dir }; }) };
    };
    const ombreggia = () => {
      // Ogni ingrediente fa ombra sul brodo: netta quando è appoggiato, larga e leggera quando è in alto.
      parti.forEach((p, i) => { const su = Math.max(0, p.m.position.y - p.casa.p.y), q = palco.macchie.value[i]!; q[0] = p.m.position.x; q[1] = p.m.position.z; q[2] = p.r * (1.02 + su * 4); q[3] = 0.42 * Math.exp(-su * 16); });
      aste.forEach((s, i) => { const d = new Vec3(LUNGA, 0, 0).applyQuaternion(s.m.quaternion), p = s.m.position; palco.aste.value[i] = [p.x, p.z, p.x + d.x, p.z + d.z]; palco.alte.value[i] = 0.34 * Math.exp(-Math.max(0, p.y - s.casa.p.y) * 26); });
    };
    ombreggia();
    return {
      ...base, id: 'giappone', vista: { mira: [C.x - 0.004, 0.092, C.z + 0.012], angolo: 0, alto, largo: 0.232, alta: 0.205 }, scatole: scatola('ciotola', 'hashi_1', 'hashi_2'), sagoma: sagoma('ciotola', 'hashi_1', 'hashi_2', 'nori_1', 'nori_2'), gesto: 2.3,
      /** Le bacchette si alzano dalla ciotola e pizzicano due volte. Il vapore aumenta: vedi scrivania.ts. */
      cenno(s, f) {
        const k = sale(s, 0, 0.5, 1.5, 2.1) * f, pizzica = (sale(s, 0.5, 0.64, 0.68, 0.82) + sale(s, 0.86, 1, 1.04, 1.18)) * f; if (k <= 0) return; zona.value[7] = Math.min(zona.value[7]!, 1 - tratto(k, 0, 0.1));
        aste.forEach(({ m }, i) => {
          const lato = i ? 1 : -1; m.quaternion.copy(per(giraY(lato * 3.4 * G * (k - 1.5 * pizzica)), m.quaternion, giraZ(9 * G * k))); m.position.y += 0.03 * k; m.position.x += lato * 0.004 * k;
          if (this.q <= 0) { const d = new Vec3(LUNGA, 0, 0).applyQuaternion(m.quaternion); ombre.sotto(m.position.x + d.x * 0.78, m.position.z + d.z * 0.78, m.position.y + d.y * 0.7, 0.07, 0.007, Math.atan2(-d.z, d.x), 0.7 * tratto(k, 0, 0.1)); }
        });
        ombreggia();
      },
      get scelta() { return scelta; }, set scelta(i) { scelta = i; },
      punta(g) { return !!g && this.q > 0.8 && this.colpita(g) >= 0; },
      tocca(g) { const i = this.colpita(g); if (this.q < 0.6 || i < 0) return false; dati.assaggia(i); return true; },
      /** La scheda dell'ingrediente sotto il raggio, 0 per gli spaghetti e le bacchette, -1 se non c'è niente. */
      colpita(g: Raggio) {
        let chi = -1, vicino = 9; const prova = (c: Vec3, r: number, i: number) => { const v = new Vec3().copy(c).sub(g.o), t = v.dot(g.d), d = v.sub(new Vec3().copy(g.d).multiply(t)).len(); if (d < r && t < vicino) { vicino = t; chi = i; } };
        for (const p of parti) prova(p.m.position, p.raggio * 0.8, p.di);
        if (chi < 0) { prova(v3([C.x, PIANO, C.z]), 0.066, 0); }
        return chi;
      },
      posa(q, _t, ora) {
        if (q <= 0) { fase = 0; chi = scelta; } const k = morbida(limita(q)), { tira, stringe, bacchette, p, d, n } = pose(ora), prende = morbida(tratto(fase, 0.15, PRONTE)) * k, tiene = stringe * k;
        aste.forEach((s, i) => {
          const b = bacchette[i]!, da = new Vec3().copy(s.casa.p).lerp(b.da, prende); da.y += Math.sin(prende * Math.PI) * 0.03;
          s.m.position.copy(da); s.m.quaternion.copy(s.casa.g).slerp(lungoX(b.d), prende).normalize();
          const dir = new Vec3(LUNGA, 0, 0).applyQuaternion(s.m.quaternion); ombre.sotto(da.x + dir.x * 0.78, da.z + dir.z * 0.78, da.y + dir.y * 0.7, 0.07, 0.007, Math.atan2(-dir.z, dir.x), (1 - zona.value[7]!) * 0.7);
        });
        zona.value[7] = 1 - tratto(prende, 0, 0.1);
        // Gli spaghetti passano sopra le bacchette; sotto il pelo del brodo non si vedono.
        fili.visible = chi === 0 && fase > 1.35 && prende > 0.02; u.uPresa.value = [p.x, misto(PIANO - 0.012, p.y, k), p.z]; u.uAsta.value = [d.x, d.y, d.z]; u.uTeso.value = tira; u.uTempo.value = ora; u.uOcchio.value = [...palco.camera.position];
        const piede = palco.macchie.value[9]!; piede[0] = prese[0]!.p.x; piede[1] = prese[0]!.p.z; piede[2] = 0.021; piede[3] = chi === 0 ? 0.3 * tira * k : 0;
        for (const x of parti) { x.m.position.copy(x.casa.p); x.m.quaternion.copy(x.casa.g); }
        // Il pezzo preso si gira quanto basta per stare di piatto fra le bacchette, e da lì le segue.
        const x = prese[chi]!.pezzo, giro = x ? gira(x.e, x.n, d, n) : new Quat();
        if (x) { x.m.quaternion.slerp(giro, tiene).normalize(); const fermo = new Vec3().copy(x.p).applyQuaternion(x.casa.g).add(x.casa.p); x.m.position.copy(via(fermo, p, tiene)).sub(new Vec3().copy(x.p).applyQuaternion(x.m.quaternion)); }
        const fianco = new Vec3().cross(d, n); anelli.segui(chi, chi ? tiene : 0, x ? (a) => new Vec3().copy(a).applyQuaternion(x.m.quaternion).add(x.m.position) : (a) => somma(somma(somma(p, d, a.x), n, a.y), fianco, a.z), x ? per(giro, new Quat().copy(x.casa.g).inverse()) : giro);
        ombreggia();
      },
      sempre(dt) {
        if (this.q <= 0) return;
        const via = this.t > 0.35 && chi === scelta; fase = limita(fase + (via ? dt * (chi ? 1.15 : 1) : -dt * 2.1), this.t > 0.35 ? Math.min(fase, PRONTE) : 0, 2.8);
        if (chi !== scelta && fase <= PRONTE) chi = scelta;
      },
    } as Voce & { scelta: number; colpita(g: Raggio): number };
  })();

  // ---- Mensola: il razzo e il torii vanno in pezzi e tornano interi, un mattone alla volta ---------------------------------------
  const lego = ((): Lego => {
    /** Di quanto si allontana ogni pezzo, dal basso in alto: a destra, in su, verso chi guarda, e il giro attorno all'asse verticale. */
    const gruppo = (nome: string, via: number[][]) => {
      const parti = via.map(([x, y, z, giro], i) => {
        const m = pezzi[`${nome}_${i + 1}`]!, c = corpo(m), casa = riposo(m);
        return { m, casa, via: v3([x!, y!, z!]), giro: giro!, x: 0, raggio: Math.min(0.03, Math.hypot(...c.a.map((v, j) => v - c.da[j]!)) / 2) };
      });
      return { parti, smontato: false, da: 9 };
    };
    const razzo = gruppo('razzo', Array.from({ length: 9 }, (_, i) => [Math.sin(i * 1.9) * 0.004, 0.012 + i * 0.0092, 0.006 + Math.cos(i * 1.9) * 0.004, (i % 2 ? -1 : 1) * (0.5 + i * 0.12)]));
    const torii = gruppo('torii', [[-0.010, 0.014, 0.008, -0.5], [0.010, 0.017, 0.008, 0.5], [0, 0.030, 0.012, 0.35], [0, 0.044, 0.006, -0.3], [0, 0.060, 0.010, 0.25]]);
    const gruppi = [razzo, torii]; let mano = false;
    const cambia = (g: (typeof gruppi)[number], smontato: boolean) => { if (g.smontato === smontato) return; g.smontato = smontato; g.da = 0; };
    const insieme = (n: string, quanti: number): [Terna, Terna] => { const s = scatola(...Array.from({ length: quanti }, (_, i) => `${n}_${i + 1}`)); return [[0, 1, 2].map((i) => Math.min(...s.map((x) => x[0][i]!))) as Terna, [0, 1, 2].map((i) => Math.max(...s.map((x) => x[1][i]!))) as Terna]; };
    return {
      ...base, id: 'lego', volo: null, get vista(): Vista { const v: Vista = { mira: [0.172, 0.428, -0.425], angolo: -9 * G, alto: 9 * G, largo: 0.31, alta: 0.252 }; return this.volo?.vista(v) ?? v; }, scatole: [...scatola('mensola', 'sciolti'), insieme('razzo', 9), insieme('torii', 5)], sagoma: [...sagoma('mensola'), ...gruppi.flatMap((g) => g.parti.map((p) => p.m))], gesto: 2.4,
      /** Il razzo trema, sale e torna sulla rampa; le travi del torii sobbalzano quando atterra. */
      cenno(s, f) {
        if (this.volo?.attivo) return; const trema = sale(s, 0, 0.12, 0.5, 0.8) * f, alto = sale(s, 0.3, 1.05, 1.2, 1.85) * f, colpo = tratto(s, 1.72, 2.2), botto = Math.sin(colpo * Math.PI) * (1 - colpo) * f;
        for (const { m } of razzo.parti.slice(1)) { m.position.x += Math.sin(s * 88) * 0.0007 * trema; m.position.y += 0.044 * alto; }
        torii.parti.slice(2).forEach(({ m }, i) => { m.position.y += 0.005 * (i + 1) * botto; });
      },
      smontati: () => gruppi.map((g) => g.smontato),
      cambia(i) { if (!i && this.volo?.attivo) return; mano = true; cambia(gruppi[i]!, !gruppi[i]!.smontato); },
      razzo: razzo.parti, rimonta() { mano = true; cambia(razzo, false); }, intero: () => razzo.parti.every((p) => p.x <= 0),
      /** Quale dei due sta sotto il raggio: 0 il razzo, 1 il torii, -1 niente. */
      colpita(g) {
        let chi = -1, vicino = 9;
        gruppi.forEach(({ parti }, i) => { for (const p of parti) { const v = new Vec3().copy(p.m.position).sub(g.o), t = v.dot(g.d); if (t < vicino && v.sub(new Vec3().copy(g.d).multiply(t)).len() < p.raggio * 0.85) { vicino = t; chi = i; } } });
        return chi;
      },
      punta(g) { return !!g && this.q > 0.8 && this.colpita(g) >= 0; },
      tocca(g) { const i = this.colpita(g); if (this.q < 0.6 || i < 0) return false; dati.smonta(i); return true; },
      posa(q, _t, ora) {
        const k = morbida(limita(q * 1.15));
        for (const { parti } of gruppi) if (parti !== razzo.parti || !this.volo?.muove) parti.forEach((p, i) => {
          // Parte veloce e rallenta; al ritorno parte piano e arriva con uno scatto.
          const s = (1 - (1 - p.x) ** 2.4) * k, su = new Vec3().copy(p.casa.p).add(p.via); su.y += Math.sin(ora * 1.5 + i * 0.9) * 0.0011;
          p.m.position.copy(p.casa.p).lerp(su, s); p.m.quaternion.copy(per(giraY((p.giro + Math.sin(ora * 0.6 + i) * 0.12) * s), p.casa.g));
        });
      },
      sempre(dt) {
        if (this.q <= 0) { mano = false; for (const g of gruppi) { g.smontato = false; g.da = 9; for (const p of g.parti) p.x = 0; } return; }
        // All'apertura vanno in pezzi e tornano interi da soli, il razzo e poi il torii; poi decide chi guarda.
        if (!mano && !this.volo?.attivo) { cambia(razzo, this.t > 0.25 && this.t < 2.1); cambia(torii, this.t > 0.45 && this.t < 3.5); }
        for (const g of gruppi) {
          g.da += dt; const n = g.parti.length;
          g.parti.forEach((p, i) => {
            if (g.da < (g.smontato ? (n - 1 - i) * 0.05 : i * 0.15)) return;
            const prima = p.x; p.x = limita(p.x + (g.smontato ? dt / 0.6 : -dt / 0.42)); if (prima > 0 && p.x === 0 && this.q >= 1) dati.suona('lego', 0.9 + (i / n) * 0.25, 0.6);
          });
        }
      },
    } as Lego;
  })();

  return [bucklet, docs, zenit, napkin, plugin, musica, batteria, chi, giappone, lego, contatti, papera(palco, ombre, base, dati.suona), bottiglia(palco, ombre, base, dati.suona)];
}
/** Dove cadono i giri di un filo: un terzo sta nella curva sopra le bacchette, che ne occupa solo un ottavo. */
const lungoFilo = (x: number) => { const a = x - 0.5, b = Math.abs(a); return 0.5 + Math.sign(a) * (b < 1 / 6 ? b * 0.36 : 0.06 + (b - 1 / 6) * 1.32); };
/** Quanto sono luminosi gli schermi a riposo: di sera meno. */
export const luceSchermo = { value: 1 };
/** Quanta luce prende la carta bianca del biglietto: la aggiorna il ciclo insieme all'ora. */
export const luceCarta = { value: 1 };
