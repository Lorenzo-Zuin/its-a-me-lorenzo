/**
 * Il motore: una sola tela WebGL2 a tutto schermo che disegna carte, ombre e bustina.
 * Non sa niente della pagina: riceve posizioni in pixel e disegna. Le decisioni stanno in regia.ts.
 */
import { vertice, carta as fCarta, ombra as fOmbra, bustina as fBustina } from './shader';

export const PROPORZIONE = 1072 / 768;
export const PROPORZIONE_BUSTINA = 1160 / 768;
/** Quanto è alta la tela attaccata alla pagina rispetto allo schermo. Lo stesso numero sta in global.css (160lvh). */
const SPORGE = 1.6;

export interface Corpo {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  /** larghezza in pixel CSS */
  l: number;
  /** curvatura della carta, orizzontale e verticale */
  px: number; py: number;
}

export interface Faccia { fronte: WebGLTexture; retro: WebGLTexture; maschera: WebGLTexture }

type Programma = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };

export class Motore {
  readonly gl: WebGL2RenderingContext;
  larghezza = 1;
  /** altezza dello schermo; la tela può sporgere di `margine` sopra e sotto */
  altezza = 1;
  margine = 0;
  /** true: la tela scorre insieme alla pagina. false: è ferma sullo schermo. */
  attaccata = false;
  luceX = 0;
  luceY = 0;
  private densita = 1;
  private tetto: number;
  private indici: number;
  private pCarta: Programma;
  private pOmbra: Programma;
  private pBustina: Programma;
  private matrice = new Float32Array(9);

  constructor(readonly tela: HTMLCanvasElement) {
    const gl = tela.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 non disponibile');
    this.gl = gl;
    this.tetto = 2;
    this.pCarta = this.programma(vertice, fCarta);
    this.pOmbra = this.programma(vertice, fOmbra);
    this.pBustina = this.programma(vertice, fBustina);

    // Una griglia sola per tutto: abbastanza fitta da potersi piegare.
    const nx = 18, ny = 24;
    const punti = new Float32Array((nx + 1) * (ny + 1) * 2);
    for (let y = 0, i = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { punti[i++] = x / nx - 0.5; punti[i++] = y / ny - 0.5; }
    const facce = new Uint16Array(nx * ny * 6);
    for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const a = y * (nx + 1) + x, b = a + 1, c = a + nx + 1, d = c + 1;
      facce.set([a, c, b, b, c, d], i); i += 6;
    }
    this.indici = facce.length;
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, punti, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, facce, gl.STATIC_DRAW);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  private programma(v: string, f: string): Programma {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [tipo, testo] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, testo);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const errori = gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`Shader: ${gl.getProgramInfoLog(p)}\n${errori}`);
    }
    const u: Programma['u'] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const nome = gl.getActiveUniform(p, i)!.name;
      u[nome] = gl.getUniformLocation(p, nome)!;
    }
    gl.useProgram(p);
    gl.uniform1i(u.uFronte ?? null, 0);
    gl.uniform1i(u.uRetro ?? null, 1);
    gl.uniform1i(u.uMaschera ?? null, 2);
    return { p, u };
  }

  /** Scarica e decodifica fuori dal thread principale; la copia sulla scheda grafica avviene qui. */
  async texture(indirizzo: string): Promise<WebGLTexture> {
    const gl = this.gl;
    const risposta = await fetch(indirizzo);
    if (!risposta.ok) throw new Error(`${indirizzo}: ${risposta.status}`);
    const immagine = await createImageBitmap(await risposta.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, immagine);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    immagine.close();
    return t;
  }

  misura() {
    this.attaccata = getComputedStyle(this.tela).position === 'absolute';
    const alta = this.tela.clientHeight;
    this.larghezza = this.tela.clientWidth;
    this.altezza = this.attaccata ? alta / SPORGE : alta;
    this.margine = (alta - this.altezza) / 2;
    if (!this.attaccata) { this.tela.style.transform = ''; this.ancora = NaN; }
    this.densita = Math.min(window.devicePixelRatio || 1, this.tetto);
    const w = Math.round(this.larghezza * this.densita), h = Math.round(alta * this.densita);
    if (this.tela.width !== w || this.tela.height !== h) { this.tela.width = w; this.tela.height = h; }
    this.gl.viewport(0, 0, w, h);
  }

  /** Meno pixel se la macchina non regge. Restituisce false quando non c'è più niente da togliere. */
  alleggerisci(): boolean {
    if (this.densita <= 1) return false;
    this.tetto = Math.max(1, this.densita - 0.5);
    this.misura();
    return true;
  }

  private ancora = NaN;
  /** Riporta la tela sopra lo schermo. Fra un fotogramma e l'altro è il browser a farla scorrere con la pagina. */
  segui(scorrimento: number) {
    if (!this.attaccata || scorrimento === this.ancora) return;
    this.ancora = scorrimento;
    this.tela.style.transform = `translate3d(0, ${scorrimento - this.margine}px, 0)`;
  }

  pulisci() { this.gl.clear(this.gl.COLOR_BUFFER_BIT); }

  private usa(pr: Programma, c: Corpo, proporzione: number) {
    const gl = this.gl, m = this.matrice;
    const cx = Math.cos(c.rx), sx = Math.sin(c.rx), cy = Math.cos(c.ry), sy = Math.sin(c.ry), cz = Math.cos(c.rz), sz = Math.sin(c.rz);
    // Rz · Rx · Ry, per colonne
    m[0] = cz * cy - sz * sx * sy; m[1] = sz * cy + cz * sx * sy; m[2] = -cx * sy;
    m[3] = -sz * cx; m[4] = cz * cx; m[5] = sx;
    m[6] = cz * sy + sz * sx * cy; m[7] = sz * sy - cz * sx * cy; m[8] = cx * cy;
    gl.useProgram(pr.p);
    gl.uniform2f(pr.u.uSchermo ?? null, this.larghezza, this.altezza);
    gl.uniform2f(pr.u.uTela ?? null, this.larghezza, this.altezza + this.margine * 2);
    gl.uniform2f(pr.u.uDim ?? null, c.l, c.l * proporzione);
    gl.uniform2f(pr.u.uPiega ?? null, c.px, c.py);
    gl.uniform3f(pr.u.uPos ?? null, c.x, c.y, c.z);
    gl.uniformMatrix3fv(pr.u.uRot ?? null, false, m);
    gl.uniform2f(pr.u.uLuce ?? null, this.luceX, this.luceY);
  }

  private facce(f: Faccia) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.fronte);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, f.retro);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, f.maschera);
  }

  carta(c: Corpo, f: Faccia, motivo: number) {
    const gl = this.gl, { u } = this.pCarta;
    this.facce(f);
    this.usa(this.pCarta, c, PROPORZIONE);
    gl.uniform1f(u.uMotivo, motivo);
    gl.uniform1f(u.uAlfa, 1);
    gl.drawElements(gl.TRIANGLES, this.indici, gl.UNSIGNED_SHORT, 0);
  }

  private corpoOmbra: Corpo = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, l: 1, px: 0, py: 0 };
  ombra(c: Corpo, alfa: number, proporzione = PROPORZIONE) {
    const gl = this.gl, { u } = this.pOmbra, o = this.corpoOmbra;
    const alto = Math.max(0, c.z);
    const sfoca = 14 + alto * 0.22 + c.l * 0.03;
    const w = Math.max(6, c.l * Math.abs(Math.cos(c.ry))), h = c.l * proporzione * Math.abs(Math.cos(c.rx));
    o.x = c.x + 4; o.y = c.y + 10 + alto * 0.2; o.rz = c.rz; o.l = w + sfoca * 2.4;
    const altezza = h + sfoca * 2.4;
    this.usa(this.pOmbra, o, altezza / o.l);
    gl.uniform2f(u.uCarta, w, h);
    gl.uniform1f(u.uSfoca, sfoca);
    gl.uniform1f(u.uAlfa, alfa);
    gl.drawElements(gl.TRIANGLES, this.indici, gl.UNSIGNED_SHORT, 0);
  }

  bustina(c: Corpo, f: Faccia, parte: 0 | 1, strappo: number) {
    const gl = this.gl, { u } = this.pBustina;
    this.facce(f);
    this.usa(this.pBustina, c, PROPORZIONE_BUSTINA);
    gl.uniform1f(u.uParte, parte);
    gl.uniform1f(u.uStrappo, strappo);
    gl.drawElements(gl.TRIANGLES, this.indici, gl.UNSIGNED_SHORT, 0);
  }
}
