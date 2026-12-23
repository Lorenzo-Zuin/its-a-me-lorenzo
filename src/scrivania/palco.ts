import { Camera, Geometry, Mat3, Mat4, Mesh, Program, Quat, Renderer, Texture, Transform, Vec3, type OGLRenderingContext } from 'ogl';
import { leggi, prendi, ritaglia, type Modello, type Pezzo, type Terna } from './geometria';
import * as glsl from './ombreggiatori';
import { Insegna, lineare, video } from './insegna';
import { NAPKIN, napkin } from './fogli';
import colori from '@/marchio/colori.json';

export const FILE = '/scrivania/';
export type Ora = 'giorno' | 'sera';
/** Il centro del globo: da lì vengono le ombre della sera. */
export const LAMPADINA: Terna = [0.585, 0.4385, -0.255];

/** Come si chiede la scheda grafica. Vale la prima richiesta: chi prova se risponde deve usare le stesse scelte. */
export const SCHEDA = { antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' } as const;

/** Tutto ciò che sta sulla scheda grafica: tela, immagini, programmi e pezzi della scrivania. */
export class Palco {
  renderer: Renderer; gl: OGLRenderingContext; scena = new Transform(); camera: Camera;
  modello!: Modello; pezzi: Record<string, Mesh> = {};
  /** Valori comuni a più programmi: cambiarli qui li cambia ovunque. */
  ora = { value: [1, 0] }; tinta = { value: [1, 1, 1] };
  /** Quanto è buio, con la lampada rotta (0-1); i secondi, per ciò che si muove da solo. */
  buio = { value: 0 }; vento = { value: 0 };
  /** Dove cade l'ombra di ciò che si muove: telefono, monete, tablet, bacchette, biglietto, tovagliolo, penna, bacchette del ramen. */
  zone = { value: [[0.145, 0.075, 0.277, 0.255], [0.292, 0.21, 0.386, 0.3], [-0.425, 0.03, -0.111, 0.285], [-0.9, 0.205, -0.4305, 0.42], [0.53, 0.27, 0.68, 0.4], [0.277, -0.09, 0.4995, 0.095], [0.4995, -0.125, 0.56, 0.03], [-0.44, -0.3, -0.15, 0.028]] };
  /** Finestra stretta e alta, come un telefono in verticale: il tablet si tiene in piedi. */
  stretta = false;
  zona = { value: [1, 1, 1, 1, 1, 1, 1, 1] };
  luce = { giorno: null as unknown as Record<string, { value: Texture }>, sera: null as unknown as Record<string, { value: Texture }> };
  carica: Record<Ora, Promise<void> | null> = { giorno: null, sera: null };
  insegna!: Insegna; fine: boolean; private piana: Geometry; readonly vuota: Texture;

  constructor(tela: HTMLCanvasElement, larga: boolean) {
    this.renderer = new Renderer({ canvas: tela, dpr: 1, ...SCHEDA, webgl: 2 });
    const gl = (this.gl = this.renderer.gl); gl.clearColor(...video(colori.notte), 1);
    this.fine = larga && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096;
    this.camera = new Camera(gl, { fov: 36, near: 0.05, far: 7 });
    this.vuota = new Texture(gl, { image: new Uint8Array([0, 0, 0, 255]), width: 1, height: 1, generateMipmaps: false, flipY: false });
    this.piana = new Geometry(gl, { position: { size: 3, data: new Float32Array([-0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5]) }, uv: { size: 2, data: new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]) }, index: { data: new Uint16Array([0, 1, 2, 0, 2, 3]) } });
    for (const o of ['giorno', 'sera'] as const) this.luce[o] = Object.fromEntries(['atlante', 'luce', 'muro', 'mensola', 'ramen'].map((n) => [n, { value: this.vuota }]));
  }

  /** Un nome da solo sta nella cartella della scrivania, un nome con la sua strada vale così com'è. */
  async immagine(nome: string, altro: Partial<ConstructorParameters<typeof Texture>[1]> = {}) {
    const r = await prendi(nome.includes('/') ? nome : FILE + nome);
    const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const t = this.tessuto(b as unknown as HTMLCanvasElement, altro); t.update(0); return t; // sulla scheda grafica subito, non al primo uso
  }
  tessuto(image: HTMLCanvasElement, altro: Partial<ConstructorParameters<typeof Texture>[1]> = {}) {
    const { gl } = this;
    return new Texture(gl, { image, flipY: false, generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, anisotropy: 8, ...altro });
  }

  programma(fragment: string, uniforms: Record<string, unknown>, o: { trasparente?: boolean; vertex?: string; cull?: number | false; scrivi?: boolean; prova?: boolean } = {}) {
    // Un foglio con gli angoli tondi segna la sua profondità solo dove c'è: gli angoli vuoti altrimenti cancellano il foglio dietro.
    if (o.trasparente && o.scrivi) fragment = fragment.replace(/\}\s*$/, 'if (colore.a < .004) discard; }');
    const p = new Program(this.gl, { vertex: o.vertex ?? glsl.vertice, fragment, uniforms: { uOra: this.ora, uBuio: this.buio, ...uniforms }, transparent: !!o.trasparente, cullFace: (o.cull ?? false) as never, depthWrite: o.scrivi ?? !o.trasparente, depthTest: o.prova ?? true });
    if (o.trasparente) p.setBlendFunc(this.gl.ONE, this.gl.ONE_MINUS_SRC_ALPHA);
    return p;
  }
  geometria(p: Pezzo) { return new Geometry(this.gl, { position: { size: 3, data: p.posizioni }, uv: { size: 2, data: p.uv }, index: { data: p.indici } }); }
  /** Un rettangolo che guarda in su, col bordo alto verso il muro. */
  piano(program: Program, l: number, a: number, padre: Transform = this.scena, ordine = 0) {
    const m = new Mesh(this.gl, { geometry: this.piana, program, frustumCulled: false, renderOrder: ordine }); m.scale.set(l, 1, a); m.setParent(padre);
    return m;
  }

  /**
   * Le parti della penna che nel modello mancano, perché a riposo nessuno le vede: la punta, il fondo del fusto e il pulsante.
   * Sono profili girati attorno all'asse, appena più stretti del modello, che resta sopra dove c'è.
   */
  private completaPenna() {
    const M = 24, blu = [0.12, 0.33, 0.8], metallo = [0.6, 0.615, 0.63];
    const parti: [number[], [number, number][]][] = [
      [metallo, [[0, 0.0002], [0.0004, 0.0004], [0.0032, 0.0011], [0.0125, 0.0031], [0.0138, 0.0034]]],
      [blu, [[0.0138, 0.0032], [0.015, 0.0042], [0.023, 0.0046], [0.1289, 0.0046], [0.1308, 0.0043], [0.1309, 0]]],
      [metallo, [[0.13, 0.0023], [0.1384, 0.0023], [0.1394, 0.0018], [0.1394, 0]]],
    ];
    for (const [tinta, profilo] of parti) {
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      profilo.forEach(([x, r], i) => { for (let k = 0; k <= M; k++) { const a = (k / M) * Math.PI * 2; pos.push(x, Math.cos(a) * r, Math.sin(a) * r); uv.push(k / M, i); if (i && k) { const q = i * (M + 1) + k; idx.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } } });
      const g = new Geometry(this.gl, { position: { size: 3, data: new Float32Array(pos) }, uv: { size: 2, data: new Float32Array(uv) }, index: { data: new Uint16Array(idx) } });
      new Mesh(this.gl, { geometry: g, program: this.programma(glsl.metallo, { uTinta: { value: tinta } }), frustumCulled: false }).setParent(this.pezzi.penna!);
    }
  }

  /**
   * Gli oggetti fermi che si aprono escono dal pezzo unico: ognuno si accende da solo. Lo stilo in più si alza: la sua origine va
   * sulla punta e il suo asse lungo x, come la penna.
   */
  private separa({ pezzi, scatole: B }: Modello) {
    for (const [nome, ...altre] of [['portatile'], ['stilo'], ['mazzo'], ['stereo'], ['rullante'], ['quaderno'], ['ciotola'], ['biglietti'], ['lampada', 'globo'], ['dado_1'], ['dado_2'], ['pianta']]) pezzi[nome!] = ritaglia(pezzi.fissi!, nome!, [nome!, ...altre].map((x) => B[x]!));
    pezzi.globo = ritaglia(pezzi.lampada!, 'globo', [B.globo!], { centro: LAMPADINA, raggio: 0.0621 });
    delete pezzi.dado_1; delete pezzi.dado_2; // al loro posto ci sono quelli di officina/dadi.ts, che rotolano
    // Il dorso è appoggiato sul mazzo a 0,06 mm: da lontano le due facce si confondono, quindi va mezzo millimetro più su.
    const carte = pezzi.mazzo!.posizioni; for (let i = 1; i < carte.length; i += 3) if (carte[i]! > 0.01553) carte[i] = 0.016;
    const s = pezzi.stilo!, v = Array.from({ length: s.posizioni.length / 3 }, (_, i) => new Vec3(...s.posizioni.subarray(i * 3, i * 3 + 3))), z = v.map((x) => x.z);
    const cima = (limite: number) => { const q = v.filter((x) => Math.abs(x.z - limite) < 0.0008), m = new Vec3(); for (const x of q) m.add(x); return m.multiply(1 / q.length); };
    const punta = cima(Math.max(...z)), giro = lungoX(cima(Math.min(...z)).sub(punta)), indietro = new Quat().copy(giro).inverse();
    v.forEach((x, i) => s.posizioni.set([...x.sub(punta).applyQuaternion(indietro)], i * 3)); s.posto = [punta.x, punta.y, punta.z]; s.giro = [giro.x, giro.y, giro.z, giro.w];
  }

  /** Quanto cambia la coordinata dell'immagine del tappetino andando di `d` metri verso destra. */
  private accanto({ posizioni: p, uv }: Pezzo, d: number) {
    const alto = Math.max(...p.filter((_, i) => i % 3 === 1)), su = Array.from({ length: p.length / 3 }, (_, i) => i).filter((i) => p[i * 3 + 1]! > alto - 1e-4), x = (i: number) => p[i * 3]!, z = (i: number) => p[i * 3 + 2]!;
    const scegli = (f: (i: number) => number) => su.reduce((m, i) => (f(i) > f(m) ? i : m)), a = scegli((i) => -x(i)), b = scegli(x), c = scegli((i) => z(i) - Math.abs(x(i) - x(a)));
    const [x1, z1, x2, z2] = [x(b) - x(a), z(b) - z(a), x(c) - x(a), z(c) - z(a)], det = x1 * z2 - x2 * z1;
    return [0, 1].map((k) => ((uv[b * 2 + k]! - uv[a * 2 + k]!) * z2 - (uv[c * 2 + k]! - uv[a * 2 + k]!) * z1) / det * d);
  }

  /** Le cinque immagini di una luce: oggetti, piano, muro, mensola e ramen. */
  accendi(o: Ora) {
    return (this.carica[o] ??= (async () => {
      const [a, l, m, s, r] = await Promise.all([this.immagine(`oggetti-${o}-${this.fine ? 4 : 2}.webp`), this.immagine(`luce-${o}.webp`), this.immagine(`muro-${o}.webp`), this.immagine(`mensola-${o}-${this.fine ? 2 : 1}.webp`), this.immagine(`ramen-${o}-${this.fine ? 2 : 1}.webp`)]);
      this.luce[o].atlante!.value = a; this.luce[o].luce!.value = l; this.luce[o].muro!.value = m; this.luce[o].mensola!.value = s; this.luce[o].ramen!.value = r;
    })().catch((e) => { this.carica[o] = null; throw e; }));
  }

  async monta(ora: Ora) {
    const { gl } = this;
    const [modello, legno, ombre, curva] = await Promise.all([
      leggi(FILE + 'geometria.bin'), this.immagine('legno.webp', { wrapS: gl.REPEAT, wrapT: gl.REPEAT }), this.immagine('ombre.webp'),
      this.immagine('curva.png', { generateMipmaps: false, minFilter: gl.LINEAR, anisotropy: 0 }), this.accendi(ora),
    ]);
    this.modello = modello; this.separa(modello); this.stilo.value = [...this.accanto(modello.pezzi.tappeto!, 0.042), 0];
    const { giorno: g, sera: s } = this.luce;
    const scatola = { uDa: this.scatola.da, uA: this.scatola.a, uScatola: this.scatola.forza, uGiorno: g.atlante, uSera: s.atlante };
    const oggetti = this.programma(glsl.oggetto, { ...scatola, uForza: { value: 1 } }, { vertex: glsl.verticeTimbro });
    const due = this.programma(glsl.oggetto, { ...scatola, uForza: { value: 1 } }, { vertex: glsl.verticeTimbro }); // monete e quaderno, visti dai due lati
    const lego = this.programma(glsl.oggetto, { ...scatola, uGiorno: g.mensola, uSera: s.mensola, uForza: { value: 1 } }, { vertex: glsl.verticeTimbro });
    const coni = this.programma(glsl.oggetto, { ...scatola, uForza: { value: 1 }, uCono: this.cono, uAvanti: { value: [Math.sin(0.2618), 0, Math.cos(0.2618)] }, uSpinta: this.spinta }, { vertex: glsl.verticeConi });
    const piano = (tappeto: number) => this.programma(glsl.banco, { uLegno: { value: legno }, uLuceGiorno: g.luce, uLuceSera: s.luce, uOmbre: { value: ombre }, uCurva: { value: curva }, uZone: this.zone, uZona: this.zona, uTappeto: { value: tappeto }, uStilo: this.stilo, uMassima: { value: 5 } });
    this.penna.value = this.tessuto(napkin());
    const insegna = (this.insegna = new Insegna(this)), logo = { uSegno: insegna.segno, uGiro: insegna.giro };
    const parete = { ...logo, uPosa: insegna.posa, uCurva: { value: curva }, uGiorno: g.muro, uSera: s.muro, uLampada: { value: LAMPADINA }, uVento: this.vento };
    const muro = this.programma(glsl.muro, { ...parete, uTinta: { value: lineare(colori.muro) } });
    // Il logo stampato sugli oggetti è fermo: i tre strati della tazza, uno solo impresso sul taccuino. Sul biglietto è a colori, su fondo blu.
    const fermo = { uSegno: insegna.segno, uGiro: { value: [-0.07, 0.07] }, uTinte: { value: [colori.chiaro.dietro, colori.chiaro.centro, colori.chiaro.davanti, colori.chiaro.davanti].map(lineare) } };
    const { tessera } = colori, stampato = { ...fermo, uTinte: { value: [tessera.dietro, tessera.centro, tessera.davanti, colori.muro].map(lineare) } };
    const rapporto = (a: string, b: string) => { const q = lineare(b); return lineare(a).map((x, i) => x / q[i]!); };
    // Gli ingredienti prendono solo l'ombra delle bacchette: quella che si fanno fra loro è già nell'immagine.
    const ramen = (macchie: { value: number[][] }) => this.programma(glsl.brodo, { ...scatola, uGiorno: g.ramen, uSera: s.ramen, uMacchie: macchie, uAste: this.aste, uAlte: this.alte }, { vertex: glsl.verticeTimbro }), ingredienti = ramen({ value: this.macchie.value.map(() => [0, 0, 1, 0]) });
    const speciali: Record<string, Program> = {
      muro, piano: piano(0), tappeto: piano(1), coni, portatile: this.programma(glsl.tastiera, { ...scatola, uTasti: this.tasti }, { vertex: glsl.verticeTimbro }), brodo: ramen(this.macchie),
      tazza: this.programma(glsl.tazza, { ...scatola, ...fermo, uCaffe: this.caffe }, { vertex: glsl.verticeTimbro }), quaderno_copertina: this.programma(glsl.copertina, { ...scatola, ...fermo }, { vertex: glsl.verticeTimbro }),
      biglietto: this.programma(glsl.biglietto, { ...scatola, ...stampato }, { vertex: glsl.verticeTimbro }),
      tovagliolo: this.programma(glsl.tovagliolo, { ...scatola, ...fermo, uPenna: this.penna, uTempo: this.tempoPenna, uInchiostro: { value: rapporto(NAPKIN.penna, NAPKIN.carta) } }, { vertex: glsl.verticeTimbro }),
      ...Object.fromEntries(['dietro', 'centro', 'davanti', 'nome'].map((n, i) => [`segno_${n}`, this.programma(glsl.rilievo, { ...parete, uTinta: insegna.tinte[i], uStrato: { value: i } })])),
    };
    for (const p of Object.values(modello.pezzi)) {
      const program = speciali[p.nome] ?? (/^(mensola|razzo|torii)/.test(p.nome) ? lego : /^(uovo|chashu|naruto|nori|negi)/.test(p.nome) ? ingredienti : p.posto ? due : oggetti);
      const m = (this.pezzi[p.nome] = new Mesh(gl, { geometry: this.geometria(p), program, frustumCulled: false }));
      // Il piano, il muro e poi il tappetino, che non scrive la profondità: il suo bordo sottile bucava le pagine del taccuino.
      // Sopra questi tre cade l'alone (alone.ts), sotto tutto il resto.
      if (p.nome === 'piano') m.renderOrder = -4; else if (p.nome === 'muro') m.renderOrder = -3; else if (p.nome === 'tappeto') { m.renderOrder = -2; program.depthWrite = false; }
      if (p.posto) { m.position.set(...p.posto); m.quaternion.set(...p.giro!); }
      m.setParent(this.scena);
    }
    insegna.pezzi = ['dietro', 'centro', 'davanti', 'nome'].map((n) => this.pezzi[`segno_${n}`]!);
    this.completaPenna();
    // I due coni: metà sinistra e metà destra dei vertici, misurate lungo il fronte dello stereo.
    const q = modello.pezzi.coni!.posizioni, lungo: Terna = [Math.cos(0.2618), 0, -Math.sin(0.2618)], lati = [[], []] as Terna[][];
    let medio = 0; for (let i = 0; i < q.length; i += 3) medio += q[i]! * lungo[0] + q[i + 2]! * lungo[2]; medio /= q.length / 3;
    for (let i = 0; i < q.length; i += 3) lati[q[i]! * lungo[0] + q[i + 2]! * lungo[2] < medio ? 0 : 1]!.push([q[i]!, q[i + 1]!, q[i + 2]!]);
    this.cono.value = lati.map((v) => { const c = [0, 1, 2].map((k) => (Math.min(...v.map((x) => x[k]!)) + Math.max(...v.map((x) => x[k]!))) / 2); return [...c, Math.max(...v.map((x) => Math.hypot(x[0] - c[0]!, x[1] - c[1]!, x[2] - c[2]!)))]; });
  }
  /** Il segno di Napkin, che sta sul tovagliolo piegato e su quello aperto. */
  penna = { value: null as unknown as Texture };
  /** A che punto è la penna sul tovagliolo piegato: da 1,05 in poi il segno è intero. */
  tempoPenna = { value: 1.05 };
  /** Lo stilo alzato: di quanto spostarsi, in coordinate dell'immagine, per trovare feltro senza la sua ombra; quanto (0-1). */
  stilo = { value: [0, 0, 0] };
  /** La luce sotto i tasti del portatile: fin dove è arrivata, quanto è forte. */
  tasti = { value: [0, 0] };
  /** Le ombre sul brodo: x, z, raggio e forza di ogni ingrediente; poi le due bacchette, da punto a punto, con la loro forza. */
  macchie = { value: Array.from({ length: 10 }, () => [0, 0, 1, 0]) }; aste = { value: [[0, 0, 1, 0], [0, 0, 1, 0]] as number[][] }; alte = { value: [0, 0] };
  /** L'altezza del caffè nella tazza. */
  caffe = { value: 0.0745 };
  scatola = { da: { value: [9, 9, 9] as number[] }, a: { value: [9, 9, 9] as number[] }, forza: { value: 0 } };
  cono = { value: [[0, 0, 0, 1], [0, 0, 0, 1]] as number[][] }; spinta = { value: 0 };
}

const X = new Vec3(1, 0, 0), Y = new Vec3(0, 1, 0), Z = new Vec3(0, 0, 1);
export const giraX = (a: number) => new Quat().fromAxisAngle(X, a);
export const giraY = (a: number) => new Quat().fromAxisAngle(Y, a);
export const giraZ = (a: number) => new Quat().fromAxisAngle(Z, a);
export const per = (...q: Quat[]) => { const r = new Quat(); for (const x of q) r.multiply(x); return r; };
/** L'orientamento di un oggetto piatto che guarda verso chi sta a quell'angolo e a quell'altezza. */
export const verso = (angolo: number, alto: number) => per(giraY(angolo), giraX(Math.PI / 2 - alto));
/** Il giro che porta l'asse x sulla direzione data. */
export function lungoX(d: Vec3) { const u = new Vec3().copy(d).normalize(), asse = new Vec3().cross(X, u), l = asse.len(); return l < 1e-6 ? new Quat() : new Quat().fromAxisAngle(asse.normalize(), Math.atan2(l, X.dot(u))); }
export { Mat3, Mat4, Mesh, Transform, Vec3, Quat, Program, Geometry, Texture };
