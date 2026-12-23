/**
 * La lente a raggi X: sotto il puntatore gli oggetti mostrano i triangoli di cui sono fatti, anche quelli nascosti, e una riga dice
 * quanti sono e come sono stati fatti. I numeri vengono contati dalla geometria caricata.
 */
import { Triangle } from 'ogl';
import { Mesh, type Palco, type Program } from '@/scrivania/palco';
import type { Raggio } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita } from '@/scrivania/moto';
import { testa, verticePieno } from '@/scrivania/ombreggiatori';
import { dice, regione } from '@/testi/lingua';
import type { Linee } from './linee';

const LINGUA = document.documentElement.lang, t = dice(LINGUA);
/** Un oggetto per la lente: i suoi pezzi, dove sta, e se la sua luce è cotta in Blender o calcolata qui. */
export interface Reperto { nome: string; pezzi: Mesh[]; scatole: [Terna, Terna][]; viva?: string }

const fondo = `${testa}
out vec4 colore; uniform vec4 uTondo; uniform float uPixel;
void main() {
  vec2 p = gl_FragCoord.xy - uTondo.xy; float r = length(p) - uTondo.z, w = uPixel; if (r > w * 9.) discard;
  // Dentro, il blu di una radiografia con una griglia; attorno, un bordo sottile e la sua ombra.
  vec2 g = abs(fract(p / (w * 22.) + .5) - .5) * w * 22.; float riga = smoothstep(w, 0., min(g.x, g.y)) * .06, dentro = smoothstep(w, 0., r), orlo = smoothstep(w * 1.6, w * .6, abs(r + w)), luce = .10 * smoothstep(-uTondo.z * .3, 0., r);
  vec3 c = mix(vec3(.012, .078, .165) + vec3(.35, .75, 1.) * riga + vec3(.2, .6, .9) * luce, vec3(.93, .97, 1.), orlo); float a = max(dentro * .93, orlo);
  float ombra = (1. - dentro) * .30 * smoothstep(w * 9., 0., r); colore = vec4(c * a, a + ombra * (1. - a)) * uTondo.w;
}`;

export class Raggi {
  acceso = false; private forza = 0; private dove = { x: 0, y: 0, vista: false }; private velo: Mesh; private u: Program['uniforms']; private scritta = document.querySelector<HTMLElement>('.radiografia')!; private detto: Reperto | null = null; private scelti = new Set<Mesh>(); private tasti = document.querySelectorAll<HTMLButtonElement>('[data-raggi]');
  constructor(private palco: Palco, private linee: Linee, private reperti: Reperto[], private sveglia: () => void) {
    const p = palco.programma(fondo, { uTondo: { value: [0, 0, 0, 0] }, uPixel: { value: 1 } }, { vertex: verticePieno, prova: false, trasparente: true }); this.u = p.uniforms; this.velo = new Mesh(palco.gl, { geometry: new Triangle(palco.gl), program: p, frustumCulled: false });
    for (const b of this.tasti) b.addEventListener('click', () => this.metti(!this.acceso));
  }
  metti(si: boolean) { this.acceso = si; for (const b of this.tasti) b.setAttribute('aria-pressed', String(si)); document.documentElement.classList.toggle('lente', si); if (!si) this.detto = null; this.sveglia(); }
  /** Il puntatore, in pixel della pagina dentro la tela. */
  sposta(x: number, y: number) { this.dove = { x, y, vista: true }; }
  /** Fra due unità: raggio della lente sullo schermo. */
  private raggio(l: number, a: number) { return limita(Math.min(l, a) * 0.2, 84, 170); }

  passo(dt: number, l: number, a: number, raggio: (e: { clientX: number; clientY: number }) => Raggio) {
    this.forza += ((this.acceso ? 1 : 0) - this.forza) * (1 - Math.exp(-11 * dt)); if (this.forza < 0.004) this.forza = 0;
    if (!this.dove.vista) { this.dove.x = l * 0.5; this.dove.y = a * 0.45; }
    if (!this.acceso) { this.scritta.classList.remove('su'); return; }
    const g = raggio({ clientX: this.dove.x, clientY: this.dove.y }); let chi: Reperto | null = null, vicino = Infinity;
    for (const r of this.reperti) for (const s of r.scatole) { let da = 0, al = 99; for (let i = 0; i < 3; i++) { const q = 1 / g.d[i]!, x = (s[0][i]! - g.o[i]!) * q, y = (s[1][i]! - g.o[i]!) * q; da = Math.max(da, Math.min(x, y)); al = Math.min(al, Math.max(x, y)); } if (al >= da && da < vicino) { vicino = da; chi = r; } }
    if (chi !== this.detto) {
      this.detto = chi; this.scelti = new Set(chi?.pezzi ?? []);
      if (chi) { const n = Math.round(this.linee.conta(chi.pezzi)); this.scritta.innerHTML = ''; const b = document.createElement('b'); b.textContent = chi.nome; this.scritta.append(b, ` ${n.toLocaleString(regione(LINGUA))} ${t('triangoli', 'triangles')}`, document.createElement('br'), chi.viva ?? t('Modellato in Blender, luce già calcolata', 'Modelled in Blender, light baked in')); }
    }
    const r = this.raggio(l, a), sotto = this.dove.y + r + 74 < a; this.scritta.classList.toggle('su', !!chi); this.scritta.style.transform = `translate(${limita(this.dove.x, 130, l - 130)}px, ${sotto ? this.dove.y + r + 12 : this.dove.y - r - 12}px) translate(-50%, ${sotto ? '0' : '-100%'})`;
  }
  disegna(l: number, a: number) {
    if (!this.forza) return; const { gl, renderer } = this.palco, k = renderer.dpr, r = this.raggio(l, a) * this.forza * k, x = this.dove.x * k, y = (a - this.dove.y) * k, m = r + 10 * k, f = this.forza;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, Math.floor(x - m)), Math.max(0, Math.floor(y - m)), Math.ceil(m * 2), Math.ceil(m * 2));
    this.u.uTondo!.value = [x, y, r, f]; this.u.uPixel!.value = k; this.velo.draw(); const tondo = [x, y, r - 1.5 * k];
    this.linee.disegna([0.36, 0.72, 0.95, 0.10 * f], true, tondo, true); this.linee.disegna([0.55, 0.86, 1, 0.42 * f], false, tondo); this.linee.disegna([0.55, 0.86, 1, 0.5 * f], true, tondo);
    if (this.scelti.size) { this.linee.disegna([1, 0.62, 0.52, 0.16 * f], false, tondo, true, this.scelti); this.linee.disegna([1, 0.76, 0.66, 0.75 * f], false, tondo, false, this.scelti); this.linee.disegna([1, 0.86, 0.80, 0.7 * f], true, tondo, false, this.scelti); }
    gl.disable(gl.SCISSOR_TEST);
  }
}
