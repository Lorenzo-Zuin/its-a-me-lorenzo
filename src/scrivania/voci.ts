import type { Terna } from './geometria';
import * as glsl from './ombreggiatori';
import { Geometry, LAMPADINA, Mat4, Mesh, Quat, Transform, Vec3, giraX, giraY, giraZ, lungoX, per, verso, type Palco, type Program, type Texture } from './palco';
import { esce, limita, liscia, misto, morbida, rimbalza, tratto } from './moto';
import * as fogli from './fogli';
import type { Schermi, Sito } from './schermi';

export interface Vista { mira: Terna; angolo: number; alto: number; largo: number; alta: number }
export interface Raggio { o: Vec3; d: Vec3 }
/** Un oggetto che si apre. `q` è quanto è aperto (0-1), `t` i secondi da quando si è aperto. */
export interface Voce {
  id: string; vista: Vista; scatole: [Terna, Terna][];
  prepara?(): Promise<void>;
  posa(q: number, t: number, ora: number): void;
  sempre?(dt: number): void; tocca?(r: Raggio): boolean; trascina?(dy: number): void; punta?(r: Raggio): boolean;
  q: number; t: number;
}
const v3 = (a: ArrayLike<number>) => new Vec3(a[0], a[1], a[2]);
const G = Math.PI / 180;

/** La camera davanti allo schermo del portatile, quasi dritta: è inclinato di 20 gradi e girato di 4. */
export const PORTATILE: Vista = { mira: [-0.0294, 0.1146, -0.32], angolo: 4 * G, alto: 18.5 * G, largo: 0.318, alta: 0.222 };

/** Le ombre morbide degli oggetti in movimento: cadono dalla parte opposta alla luce che c'è. */
export class Ombre {
  private libere: { m: Mesh; p: Program }[] = []; private usate = 0;
  constructor(private palco: Palco) {}
  inizia() { this.usate = 0; }
  sotto(x: number, z: number, alto: number, l: number, a: number, giro: number, forza: number) {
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
    o.p.uniforms.uMezzo!.value = [l / 2, a / 2]; o.p.uniforms.uSfuma!.value = sfuma; o.p.uniforms.uForza!.value = forza * 0.62 * Math.exp(-k * 3.2);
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

export function crea(palco: Palco, ombre: Ombre, schermi: Schermi, dati: { siti: Record<'bucklet' | 'docs' | 'zenit', Sito>; plugin: string[]; persona: { nome: string; mestiere: string; luogo: string }; canali: { nome: string; testo: string }[]; adesso(): number; bande(): number[]; scegli(i: number): void }): Voce[] {
  const { pezzi, modello, zona } = palco, B = modello.scatole;
  const scatola = (...n: string[]): [Terna, Terna][] => n.map((x) => B[x]!);
  const base = { q: 0, t: 0 }, INTERO = [0, 0, 1, 1];

  // ---- Telefono: si alza, si accende, e le monete ci saltano dentro -----------------------------------------------
  const bucklet = ((): Voce => {
    const tel = pezzi.telefono!, casa = riposo(tel), onda = { value: [0.5, 0.2, 1, 0] }, vetro = schermi.telefono, blocco = palco.tessuto(fogli.blocco(null)); let app: Texture | null = null, minuto = -1;
    const monete = [0, 1, 2, 3].map((i) => { const m = pezzi[`moneta_${i + 1}`]!; return { m, casa: riposo(m), s: 0 }; }), su = new Vec3(0.205, 0.172, 0.12), arrivi = [[-0.012, -0.03], [0.014, -0.036], [-0.004, -0.026], [0.008, -0.04]];
    let presi = 0, ultimo = -9;
    return {
      ...base, id: 'bucklet', vista: { mira: [0.215, 0.168, 0.12], angolo: 0, alto: 30 * G, largo: 0.14, alta: 0.19 }, scatole: scatola('telefono', 'moneta_1', 'moneta_3', 'moneta_4'),
      async prepara() {
        app = await palco.immagine(dati.siti.bucklet.immagine);
      },
      sempre() {
        // A riposo il telefono mostra l'ora vera.
        const m = new Date().getMinutes(); if (m !== minuto) { minuto = m; fogli.blocco(blocco.image as HTMLCanvasElement); blocco.needsUpdate = true; }
        if (this.q <= 0) vetro.metti(blocco, INTERO, 1);
      },
      posa(q, t, ora) {
        const k = morbida(q), fermo = 1 - k, oscilla = k * (vetro.sito?.dentro ? 1 - tratto(t, 1.8, 2.6) : 1), gira = verso(Math.sin(ora * 0.7) * 0.07 * oscilla, 30 * G + Math.sin(ora * 0.9) * 0.035 * oscilla);
        porta(tel, casa.p, casa.g, v3([su.x, su.y + Math.sin(ora * 1.1) * 0.0022 * oscilla, su.z]), gira, k);
        zona.value[0] = 1 - tratto(k, 0, 0.12);
        ombre.sotto(tel.position.x, tel.position.z, tel.position.y - 0.003, 0.0715, misto(0.1495, 0.09, k), casa.g.y * 2 * fermo, 1 - zona.value[0]!);
        // Il blocco schermo si apre sul logo, poi arriva l'app: il sito vero se si può, altrimenti la sua immagine.
        const via = tratto(t, 0.25, 0.6) * tratto(q, 0, 0.4), dopo = liscia(tratto(t, 0.75, 1.25)) * tratto(q, 0.35, 0.9);
        if (app && dopo > 0) vetro.metti(app, INTERO, dopo, onda.value); else vetro.metti(blocco, INTERO, 1 - via); vetro.via = t > 2.7;
        let volano = 0; tel.updateMatrixWorld();
        monete.forEach((c, i) => {
          const s = limita(liscia(tratto(t, 1.0 + i * 0.17, 1.62 + i * 0.17)) * tratto(q, 0, 0.8)), [ax, az] = arrivi[i]!;
          if (s >= 1 && c.s < 1) { onda.value = [ax! / 0.0672 + 0.5, az! / 0.1452 + 0.5, 0, 1]; ultimo = ora; presi++; }
          c.s = s; volano = Math.max(volano, s);
          const fine = v3([ax!, 0.012, az!]).applyMatrix4(tel.worldMatrix), dir = per(tel.quaternion, giraX(s * Math.PI * 2 * (i % 2 ? 1 : -1)));
          porta(c.m, c.casa.p, c.casa.g, fine, dir, s, 0.075); const z = 1 - tratto(s, 0.86, 1) * 0.55; c.m.scale.set(z, z, z); c.m.visible = s < 1;
          if (s > 0 && s < 1) ombre.sotto(c.m.position.x, c.m.position.z, c.m.position.y, 0.022, 0.022, 0, tratto(s, 0, 0.1));
        });
        zona.value[1] = 1 - tratto(volano, 0, 0.08);
        const d = ora - ultimo; onda.value = [onda.value[0]!, onda.value[1]!, d * 0.16, presi && d < 0.9 ? Math.exp(-d * 4.5) : 0];
      },
    };
  })();

  // ---- Tablet: a riposo mostra già Docs Review. Si alza davanti a chi guarda e l'app diventa quella vera -------------
  const docs = ((): Voce => {
    const tab = pezzi.tavoletta!, casa = riposo(tab), vetro = schermi.tavoletta, alto = 36 * G, su = v3([-0.262, 0.205, 0.12]); let sdraiata: Texture | null = null, dritta: Texture | null = null;
    return {
      ...base, id: 'docs', scatole: scatola('tavoletta', 'stilo'),
      get vista(): Vista { return { mira: [su.x, su.y, su.z], angolo: 0, alto: alto + 3 * G, ...(palco.stretta ? { largo: 0.186, alta: 0.255 } : { largo: 0.262, alta: 0.19 }) }; },
      async prepara() { sdraiata = await palco.immagine(dati.siti.docs.immagine).catch(() => null); void palco.immagine(dati.siti.docs.alta!).then((x) => { dritta = x; }, () => {}); },
      sempre() { if (this.q <= 0) { vetro.girato = false; if (sdraiata) vetro.metti(sdraiata, INTERO, 1, undefined, luceSchermo.value); } },
      posa(q) {
        const k = morbida(q), piedi = palco.stretta && !!dritta, giro = piedi ? 90 * G * morbida(tratto(q, 0.15, 0.95)) : 0, girata = giro > 45 * G;
        porta(tab, casa.p, per(casa.g, giraY(giro)), su, per(verso(0, alto), giraY(giro)), k, 0.02); vetro.girato = girata; vetro.via = q >= 1;
        // Mentre passa in verticale lo schermo si spegne un istante e l'app si ridispone, come su un tablet vero.
        const buio = piedi ? Math.exp(-(((giro / G - 45) / 13) ** 2)) : 0;
        if (sdraiata) vetro.metti(girata ? dritta! : sdraiata, INTERO, 1, undefined, misto(luceSchermo.value, 1, k) * (1 - 0.92 * buio), girata);
        zona.value[2] = 1 - tratto(k, 0, 0.12);
        ombre.sotto(tab.position.x, tab.position.z, tab.position.y - 0.003, misto(0.2476, palco.stretta ? 0.1785 : 0.2476, k), misto(0.1785, 0.13, k), casa.g.y * 2 * (1 - k), 1 - zona.value[2]!);
      },
    };
  })();

  // ---- Portatile: sullo schermo c'è il sito vero. Se non si carica, la sua immagine scorre da sola -------------------
  const zenit = ((): Voce => {
    const lid = pezzi.portatile_schermo!, casa = riposo(lid), vetro = schermi.portatile, alta = 0.2574, tutto = 1 - alta;
    let riserva: Texture | null = null, chiesta = false, giu = 0, meta = 0, mano = false;
    return {
      ...base, id: 'zenit', vista: PORTATILE, scatole: scatola('portatile', 'portatile_schermo'),
      posa(q, t) {
        lid.quaternion.copy(per(casa.g, giraX((1 - rimbalza(tratto(t, 0, 1.1))) * 5 * G * tratto(q, 0, 0.1) * (t < 1.1 ? 1 : 0))));
        if (q <= 0) { giu = meta = 0; mano = false; vetro.togli(); }
        const manca = vetro.sito?.id === 'zenit' && !vetro.mostra && (!vetro.sito.dentro || vetro.guasto || vetro.da > 12);
        if (manca && !chiesta) { chiesta = true; void palco.immagine(dati.siti.zenit.immagine).then((x) => { riserva = x; }, () => { chiesta = false; }); }
        if (!manca || !riserva) { vetro.togli(); return; }
        // Tre soste mentre scorre da solo; al primo gesto decide chi guarda.
        if (!mano) meta = tutto * (0.3 * morbida(tratto(t, 2, 3.6)) + 0.35 * morbida(tratto(t, 5, 6.8)) + 0.35 * morbida(tratto(t, 8.2, 10.2)));
        giu += (meta - giu) * (mano ? 0.2 : 1); vetro.metti(riserva, [0, giu, 1, alta], 1);
      },
      trascina(dy) { if (!mano) meta = giu; mano = true; meta = limita(meta + dy, 0, tutto); },
    };
  })();

  // ---- Mazzo: sei carte, una per plugin -------------------------------------------------------------------------------
  const plugin = ((): Voce => {
    const da = new Vec3(0.045, 0.0162, 0.2), dg = per(giraY(9 * G), giraZ(Math.PI)), carte: { m: Mesh; su: number }[] = []; let scelta = 0;
    const r = { fronte: { value: null as unknown as Texture }, retro: { value: null as unknown as Texture } }, alto = 34 * G;
    return {
      ...base, id: 'plugin', vista: { mira: [0.045, 0.165, 0.13], angolo: 0, alto, largo: 0.4, alta: 0.2 }, scatole: scatola('mazzo'),
      async prepara() {
        r.fronte.value = palco.tessuto(fogli.facce(dati.plugin)); r.retro.value = await palco.immagine('dorso.webp');
        for (let i = 0; i < 6; i++) {
          const p = palco.programma(glsl.carta, { uFronte: r.fronte, uRetro: r.retro, uCampo: { value: [(i % 3) / 3, Math.floor(i / 3) / 2, 1 / 3, 1 / 2] }, uTinta: palco.tinta, uAlfa: { value: 1 } }, { trasparente: true, scrivi: true });
          const m = palco.piano(p, 0.063, 0.088, palco.scena, 3); m.visible = false; carte.push({ m, su: 0 });
        }
      },
      posa(q, t, ora) {
        carte.forEach((c, i) => {
          const k = rimbalza(tratto(t, 0.12 + i * 0.09, 1.25 + i * 0.09)) * liscia(tratto(q, 0, 0.9)), a = (i - 2.5) * 8.5 * G, R = 0.44, z = 1.16;
          c.su += ((i === scelta ? 1 : 0) - c.su) * 0.16;
          // Il ventaglio sta su un piano rivolto alla camera: x a destra, y in alto lungo il piano, n verso chi guarda.
          const x = Math.sin(a) * R, y = Math.cos(a) * R - R + c.su * 0.03 + Math.sin(ora * 0.9 + i * 0.7) * 0.0012, n = i * 0.0011;
          const p = v3([0.045 + x, 0.165 + y * Math.cos(alto) + n * Math.sin(alto), 0.13 - y * Math.sin(alto) + n * Math.cos(alto)]);
          porta(c.m, v3([da.x, da.y + i * 0.0003, da.z]), dg, p, per(verso(0, alto), giraY(-a)), k, 0.03); c.m.scale.set(0.063 * misto(1, z, k), 1, 0.088 * misto(1, z, k)); c.m.visible = k > 0.001;
          ombre.sotto(c.m.position.x, c.m.position.z, c.m.position.y - 0.01, 0.06, misto(0.085, 0.05, limita(k)), 0, limita(k) * 0.42);
        });
      },
      punta(g) { return carte.some((c) => { const p = sulPiano(g, c.m); return !!p && Math.abs(p[0]) < 0.5 && Math.abs(p[1]) < 0.5; }); },
      tocca(g) {
        for (let i = 5; i >= 0; i--) { const p = sulPiano(g, carte[i]!.m); if (p && Math.abs(p[0]) < 0.5 && Math.abs(p[1]) < 0.5) { scelta = i; dati.scegli(i); return true; } }
        return false;
      },
      set scelta(i: number) { scelta = i; },
    } as Voce;
  })();

  // ---- Cassa ----------------------------------------------------------------------------------------------------------
  const musica = ((): Voce => {
    const fronte = 15 * G, bande = { value: new Array<number>(8).fill(0) }, acceso = { value: 0 }, avanti = 0.0773;
    const luci = palco.piano(palco.programma(glsl.spie, { uBande: bande, uAcceso: acceso }, { trasparente: true }), 0.056, 0.042, palco.scena, 2);
    luci.position.set(-0.56 + Math.sin(fronte) * avanti, 0.081, -0.265 + Math.cos(fronte) * avanti); luci.quaternion.copy(verso(fronte, 0));
    return {
      ...base, id: 'musica', vista: { mira: [-0.55, 0.088, -0.23], angolo: fronte, alto: 14 * G, largo: 0.44, alta: 0.25 }, scatole: scatola('cassa'), posa() {},
      sempre(dt) {
        const b = dati.bande(), suona = b.some((x) => x > 0.02) ? 1 : 0;
        acceso.value += (suona - acceso.value) * (1 - Math.exp(-4 * dt)); luci.visible = acceso.value > 0.01;
        bande.value = bande.value.map((x, i) => Math.max(b[i] ?? 0, x - dt * 1.6));
      },
    };
  })();

  // ---- Bacchette: battono sul pad il ritmo scritto nel pannello ---------------------------------------------------------
  const batteria = ((): Voce => {
    const punti = [new Vec3(-0.655, 0.0262, 0.132), new Vec3(-0.712, 0.0262, 0.13)], manici = [new Vec3(0.41, 0.36, 0.84), new Vec3(-0.4, 0.36, 0.84)];
    const b = [pezzi.bacchetta_1!, pezzi.bacchetta_2!].map((m, i) => ({ m, casa: riposo(m), colpi: [] as number[], manico: manici[i]!.normalize().multiply(0.4046).add(punti[i]!) }));
    const anelli = [0, 1].map(() => { const p = palco.programma(glsl.anello, { uTempo: { value: 1 }, uForza: { value: 0 } }, { trasparente: true }), m = palco.piano(p, 0.15, 0.15, palco.scena, 2); m.position.set(-0.68, 0.0225, 0.115); return p; });
    let partita = false;
    const alza = (colpi: number[], ora: number) => {
      let h = 0.5 + Math.sin(ora * 1.7) * 0.03;
      for (const c of colpi) { const d = ora - c; if (d < 0) h = Math.min(h, misto(0, 1, esce(limita(-d / 0.13)))); else h = Math.min(h, 0.62 * esce(limita(d / 0.2)) + 0.001); if (d < 0 && d > -0.34 && d < -0.13) h = Math.max(h, 0.9); }
      return h;
    };
    const voce: Voce = {
      ...base, id: 'batteria', vista: { mira: [-0.68, 0.07, 0.17], angolo: -8 * G, alto: 34 * G, largo: 0.42, alta: 0.33 }, scatole: scatola('pad', 'bacchetta_1', 'bacchetta_2'),
      posa(q, t, ora) {
        const k = morbida(limita(q));
        if (q <= 0) partita = false; else if (!partita && t > 0.8) { partita = true; [0.25, 0.45, 0.65, 0.75, 0.85, 1.05].forEach((s, i) => b[i % 2]!.colpi.push(ora + s)); }
        b.forEach((s, i) => {
          s.colpi = s.colpi.filter((c) => ora - c < 0.4);
          const h = alza(s.colpi, ora), tocco = new Vec3().copy(punti[i]!).add(v3([0, 0.135 * h, 0.02 * h])), manico = new Vec3().copy(s.manico).add(v3([0, 0.02 * h, 0]));
          const d = new Vec3().copy(tocco).sub(manico);
          porta(s.m, s.casa.p, s.casa.g, manico, lungoX(d), k, 0.02);
          const cx = s.m.position.x + d.x * 0.5 * k, cz = s.m.position.z + d.z * 0.5 * k;
          ombre.sotto(misto(s.casa.p.x + 0.19, cx, k), misto(s.casa.p.z - 0.03, cz, k), s.m.position.y * 0.6, misto(0.39, 0.012, k), misto(0.014, 0.34, k), misto(s.casa.g.y * 2, (i ? 1 : -1) * 0.42, k), tratto(k, 0, 0.12) * 0.7);
          const ultimo = s.colpi.filter((c) => c <= ora).at(-1), a = anelli[i]!.uniforms; a.uTempo!.value = ultimo === undefined ? 1 : limita((ora - ultimo) / 0.38); a.uForza!.value = ultimo === undefined ? 0 : 0.5 * k;
        });
        zona.value[3] = 1 - tratto(k, 0, 0.1);
      },
    };
    window.addEventListener('colpo', (e) => {
      const { voci, fra } = (e as CustomEvent<{ voci: string[]; fra: number }>).detail, quando = dati.adesso() + fra;
      if (voce.q < 0.5 || !voci.length) return;
      if (voci.some((v) => v !== 'rullante')) b[0]!.colpi.push(quando);
      if (voci.includes('rullante') || (voci.includes('tom') && voci.length > 1)) b[1]!.colpi.push(quando);
    });
    return voce;
  })();

  // ---- Quaderno: si apre, gira una pagina e i disegni si fanno da soli -----------------------------------------------
  const chi = ((): Voce => {
    const parti = [pezzi.quaderno_copertina!, pezzi.quaderno_interno!].map((m) => ({ m, casa: riposo(m) })), dorso = new Transform();
    dorso.position.copy(parti[0]!.casa.p); dorso.quaternion.copy(parti[0]!.casa.g); dorso.setParent(palco.scena);
    const N = 18, L = 0.137, A = 0.203, pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx: number[] = [];
    for (let i = 0; i <= N; i++) { uv.set([i / N, 0, i / N, 1], i * 4); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    const sinistra = { value: 0 }, destra = { value: 0 }, vis = { value: 0 }; let pagina: Mesh | null = null, geo: Geometry;
    const matita = { value: [0.05, 0.22, 0.42] };
    return {
      ...base, id: 'chi-sono', vista: { mira: [0.533, 0.02, 0.088], angolo: -14 * G, alto: 68 * G, largo: 0.33, alta: 0.25 }, scatole: scatola('quaderno'),
      async prepara() {
        const cielo = { value: palco.tessuto(fogli.paginaCielo().c) }, carte = { value: palco.tessuto(fogli.paginaCarte().c) };
        const comune = { uPenna: matita, uTinta: palco.tinta, uInchiostro: vis, uCampo: { value: [0, 0, 1, 1] } };
        const dx = palco.programma(glsl.foglio, { ...comune, uSegni: carte, uTempo: destra, uCarta: { value: 1 }, uPiega: { value: [0.34, 1] } }, { trasparente: true });
        const d = palco.piano(dx, L, A, dorso, 2); d.position.set(L / 2 + 0.002, 0.0004, 0); fermaPagina = d;
        geo = new Geometry(palco.gl, { position: { size: 3, data: pos, usage: palco.gl.DYNAMIC_DRAW }, uv: { size: 2, data: uv }, index: { data: new Uint16Array(idx) } });
        const sx = palco.programma(glsl.foglio, { ...comune, uSegni: cielo, uTempo: sinistra, uCarta: { value: 1 }, uPiega: { value: [0.34, 0] }, uCampo: { value: [1, 0, -1, 1] } }, { trasparente: true, scrivi: true });
        pagina = new Mesh(palco.gl, { geometry: geo, program: sx, frustumCulled: false, renderOrder: 3 }); pagina.setParent(dorso);
      },
      posa(q, t) {
        const apre = morbida(tratto(t, 0.05, 1.05)) * morbida(limita(q)), gira = morbida(tratto(t, 0.55, 1.75)) * tratto(q, 0.3, 1);
        for (const p of parti) p.m.quaternion.copy(per(p.casa.g, giraZ(apre * 177.5 * G)));
        const aperto = apre > 0.02; if (pagina) pagina.visible = aperto; if (fermaPagina) fermaPagina.visible = aperto;
        vis.value = tratto(q, 0.4, 1); sinistra.value = tratto(t, 1.8, 5.4); destra.value = tratto(t, 2.1, 7);
        if (pagina && aperto) {
          const th = Math.min(gira * Math.PI, apre * 177.5 * G), curva = Math.sin(th) * 1.15; let x = 0.001, y = 0.0009 + Math.sin(th) * 0.001;
          for (let i = 0; i <= N; i++) {
            pos.set([x, y, -A / 2, x, y, A / 2], i * 6);
            const f = limita(th - curva * (i / N) * (1 - (i / N) * 0.35), 0, Math.PI * 0.992); x += (Math.cos(f) * L) / N; y += (Math.sin(f) * L) / N;
          }
          geo.attributes.position!.needsUpdate = true;
        }
        if (apre > 0.5) ombre.sotto(0.531 - 0.071 * Math.cos(14 * G), 0.066, 0.002, 0.142, 0.21, -14 * G, tratto(apre, 0.7, 1) * 0.9);
      },
    };
  })();
  let fermaPagina: Mesh | null = null;

  // ---- Biglietto da visita: si alza e mostra il lato con i contatti ------------------------------------------------------
  const contatti = ((): Voce => {
    const m = pezzi.biglietto!, casa = riposo(m), alto = 34 * G, su = new Vec3(0.605, 0.165, 0.29), L = 0.088, A = 0.056, grande = 1.75; let retro: Mesh | null = null;
    // Sotto il biglietto ce n'è un altro uguale: stessa forma e stessa luce, più in basso di uno spessore.
    const sotto = new Mesh(palco.gl, { geometry: m.geometry, program: m.program, frustumCulled: false }); sotto.position.copy(m.position); sotto.position.y -= 0.0005; sotto.quaternion.copy(m.quaternion); sotto.setParent(palco.scena); sotto.visible = false;
    return {
      ...base, id: 'contatti', vista: { mira: [0.605, 0.165, 0.29], angolo: 0, alto, largo: 0.2, alta: 0.145 }, scatole: scatola('biglietto', 'biglietti'),
      async prepara() {
        const p = palco.programma(glsl.schermo, { uImmagine: { value: palco.tessuto(fogli.biglietto(dati.persona, dati.canali)) }, uCampo: { value: [0, 0, 1, 1] }, uMisura: { value: [L, A] }, uRaggio: { value: 0.0022 }, uAcceso: { value: 1 }, uLuce: luceCarta, uGirato: { value: 0 }, uOnda: { value: [0, 0, 0, 0] } }, { trasparente: true, scrivi: true });
        retro = palco.piano(p, L, A, m, 2); retro.position.y = -0.0002; retro.rotation.x = Math.PI;
      },
      posa(q, t, ora) {
        const k = morbida(limita(q)), volta = morbida(tratto(t, 0.55, 1.45)) * tratto(q, 0, 0.7), g = per(verso(Math.sin(ora * 0.6) * 0.05 * k, alto + Math.sin(ora * 0.8) * 0.03 * k), giraX(volta * Math.PI)), z = misto(1, grande, k);
        porta(m, casa.p, casa.g, v3([su.x, su.y + Math.sin(ora) * 0.002, su.z]), g, k); m.scale.set(z);
        if (retro) retro.visible = k > 0.02; sotto.visible = k > 0;
        zona.value[4] = 1 - tratto(k, 0, 0.08); ombre.sotto(m.position.x, m.position.z, m.position.y, L * z, A * z * misto(1, 0.6, k), casa.g.y * 2 * (1 - k), 1 - zona.value[4]!);
      },
    };
  })();

  return [bucklet, docs, zenit, plugin, musica, batteria, chi, contatti];
}
/** Quanto sono luminosi gli schermi a riposo: di sera meno. */
export const luceSchermo = { value: 1 };
/** Quanta luce prende la carta bianca del biglietto: la aggiorna il ciclo insieme all'ora. */
export const luceCarta = { value: 1 };
