/**
 * La stessa scrivania, disegnata come l'avrebbe disegnata un computer di altri anni: le linee di uno schermo vettoriale, le quattro tinte
 * di una console tascabile, le 240 righe a 15 bit di una console da salotto. Poi torna a oggi.
 * Si parte dall'immagine appena disegnata: viene copiata dalla tela e ripassata con meno punti e meno colori.
 */
import { Triangle } from 'ogl';
import { Mesh, Texture, type Palco, type Program } from '@/scrivania/palco';
import { limita, liscia, tratto } from '@/scrivania/moto';
import { testa, verticePieno } from '@/scrivania/ombreggiatori';
import { dice } from '@/testi/lingua';
import type { Linee } from './linee';

const t = dice(document.documentElement.lang), DURA = 5.2;
const EPOCHE = [
  ['1978', t('Schermo vettoriale: solo linee.', 'Vector display: lines only.')],
  ['1989', t('Console tascabile: 144 righe, quattro tinte.', 'Handheld console: 144 lines, four shades.')],
  ['1996', t('Console da salotto: 240 righe, 32.768 colori.', 'Home console: 240 lines, 32,768 colours.')],
  [t('Oggi', 'Today'), ''],
] as const;

const nero = `${testa}
out vec4 colore; void main() { colore = vec4(.004, .018, .012, 1.); }`;
const vecchia = `${testa}
out vec4 colore; uniform sampler2D uImmagine; uniform vec2 uTela; uniform float uQuale, uTempo, uTaglio;
float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[i]) + .5) / 16. - .5; }
void main() {
  vec2 uv = gl_FragCoord.xy / uTela; vec3 c;
  if (uQuale < .5) {
    // I fosfori verdi: la linea e il suo alone, che si legge dai punti attorno.
    vec3 s = vec3(0.); for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5) * .0016; s += texture(uImmagine, uv + vec2(cos(a) * uTela.y / uTela.x, sin(a)) * r).rgb; }
    c = texture(uImmagine, uv).rgb * 1.15 + s / 16. * .9 + vec3(.0, .018, .010); c *= .94 + .06 * sin(uTempo * 90.); c *= 1. - .35 * pow(length(uv - .5) * 1.25, 3.);
  } else {
    float righe = uQuale < 1.5 ? 144. : 240.; vec2 n = vec2(floor(righe * uTela.x / uTela.y), righe), p = floor(uv * n), q = fract(uv * n); vec3 s = vec3(0.);
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += texture(uImmagine, (p + vec2(x, y) * .5 + .25) / n).rgb; s /= 4.;
    if (uQuale < 1.5) {
      float l = pow(dot(s, vec3(.3, .55, .15)), .82) * 1.12 + bayer(p) * .24; vec3 a = vec3(.027, .106, .173), b = vec3(.078, .318, .388), d = vec3(.318, .624, .565), e = vec3(.761, .910, .757);
      c = l < .27 ? a : l < .52 ? b : l < .77 ? d : e; vec2 g = smoothstep(vec2(0.), vec2(.10), q) * smoothstep(vec2(1.), vec2(.90), q); c = mix(c * .86 + e * .08, c, g.x * g.y);
    } else { s = (s - .5) * 1.08 + .5; c = floor(clamp(s + bayer(p) / 31., 0., 1.) * 31. + .5) / 31.; c *= .90 + .10 * smoothstep(.0, .35, q.y) * smoothstep(1., .65, q.y); }
  }
  // Ogni epoca entra dall'alto con una riga di luce.
  float riga = 1. - uv.y - uTaglio; if (riga > 0.) discard; c += vec3(.5, .9, 1.) * smoothstep(-.012, 0., riga) * step(uTaglio, .999); colore = vec4(c, 1.);
}`;

export class Epoche {
  private quale = -1; private t = 0; private immagine: Texture; private schermo: Mesh; private fondo: Mesh; private u: Program['uniforms'];
  constructor(private palco: Palco, private linee: Linee, private mostra: (anno: string, testo: string) => void) {
    const { gl } = palco, pieno = new Triangle(gl), p = palco.programma(vecchia, { uImmagine: { value: null }, uTela: { value: [1, 1] }, uQuale: { value: 0 }, uTempo: { value: 0 }, uTaglio: { value: 1 } }, { vertex: verticePieno, prova: false, scrivi: false });
    this.u = p.uniforms; this.immagine = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, flipY: false }); this.u.uImmagine!.value = this.immagine; this.schermo = new Mesh(gl, { geometry: pieno, program: p, frustumCulled: false });
    this.fondo = new Mesh(gl, { geometry: pieno, program: palco.programma(nero, {}, { vertex: verticePieno, prova: false, scrivi: false }), frustumCulled: false });
  }
  get attiva() { return this.quale >= 0; }
  parti() { if (this.attiva) return; this.quale = 0; this.t = 0; this.mostra(...EPOCHE[0]); }
  ferma() { this.quale = -1; }
  passo(dt: number) { if (!this.attiva) return; this.t += dt; if (this.t < DURA) return; this.t = 0; this.quale++; const [anno, testo] = EPOCHE[this.quale]!; this.mostra(anno, testo); if (this.quale === 3) this.quale = -1; }

  /** Dopo la scena, prima che la tela vada sullo schermo. */
  disegna(ora: number) {
    if (!this.attiva) return; const { gl, renderer } = this.palco, l = gl.drawingBufferWidth, a = gl.drawingBufferHeight;
    if (this.quale === 0) { this.fondo.draw(); const k = liscia(tratto(this.t, 0.1, 1)); this.linee.disegna([0.22, 1, 0.55, 0.8 * k], true); }
    // La copia della tela, senza trasparenza: la tela non ce l'ha.
    this.immagine.update(0); renderer.activeTexture(0);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, l, a, 0);
    this.u.uTela!.value = [l, a]; this.u.uQuale!.value = this.quale; this.u.uTempo!.value = ora; this.u.uTaglio!.value = limita(this.t / 0.45); this.schermo.draw();
  }
}

/** Il codice da tastiera, e lo stesso con il dito: otto strisciate sulla barra e due tocchi. */
export function codice(barra: HTMLElement, fatto: () => void) {
  const TASTI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], DITO = [...TASTI.slice(0, 8), 'tocco', 'tocco'];
  const segui = (serie: string[]) => { let n = 0; return (x: string) => { n = x === serie[n] ? n + 1 : x === serie[0] ? (n === 2 && serie[1] === x ? 2 : 1) : 0; if (n === serie.length) { n = 0; fatto(); } }; }, tasti = segui(TASTI), dito = segui(DITO);
  addEventListener('keydown', (e) => { if (!(e.target as Element).closest?.('input, textarea')) tasti(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
  let da: { x: number; y: number } | null = null;
  barra.addEventListener('touchstart', (e) => { da = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY }; }, { passive: true });
  barra.addEventListener('touchend', (e) => { if (!da) return; const c = e.changedTouches[0]!, x = c.clientX - da.x, y = c.clientY - da.y; da = null; dito(Math.hypot(x, y) < 14 ? 'tocco' : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp'); }, { passive: true });
}
