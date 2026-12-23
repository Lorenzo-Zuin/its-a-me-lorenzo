/**
 * Gli spigoli di tutta la scena, ricavati dai triangoli: tutti (la lente a raggi X) o solo quelli vivi, fra due facce che cambiano direzione
 * (il 1978 di epoche.ts). I vertici non si copiano: le linee usano gli stessi della scheda grafica, quindi seguono anche ciò che si muove.
 */
import { Geometry, Mesh, Vec3, type Palco, type Program } from '@/scrivania/palco';
import { limita } from '@/scrivania/moto';
import { testa } from '@/scrivania/ombreggiatori';

const vertice = `${testa}
in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); gl_Position.z -= .0011 * gl_Position.w; }`;
const linea = `${testa}
out vec4 colore; uniform vec4 uTinta; uniform vec3 uTondo;
void main() { if (uTondo.z > 0. && distance(gl_FragCoord.xy, uTondo.xy) > uTondo.z) discard; colore = vec4(uTinta.rgb * uTinta.a, uTinta.a); }`;

export interface Filo { di: Mesh; tutte: Mesh; vive: Mesh; triangoli: number; centro: Vec3; raggio: number }

/** Le coppie di vertici di ogni spigolo, una volta sola. I vertici doppi lungo le cuciture delle immagini valgono come uno. */
function spigoli(p: Float32Array, indici: ArrayLike<number>) {
  const uguali = new Map<string, number>(), chi = new Uint16Array(p.length / 3), facce: number[] = [], lati = new Map<number, { a: number; b: number; f: number; vivo: boolean }>();
  for (let v = 0; v < chi.length; v++) { const k = `${Math.round(p[v * 3]! * 2e4)},${Math.round(p[v * 3 + 1]! * 2e4)},${Math.round(p[v * 3 + 2]! * 2e4)}`, gia = uguali.get(k); chi[v] = gia ?? v; if (gia === undefined) uguali.set(k, v); }
  for (let t = 0; t < indici.length; t += 3) {
    const [a, b, c] = [indici[t]! * 3, indici[t + 1]! * 3, indici[t + 2]! * 3] as [number, number, number], ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz), lungo = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz), f = l < lungo * 0.004 ? -1 : facce.push(nx / l, ny / l, nz / l) - 3; // -1: una scheggia, che non ha una direzione
    for (let k = 0; k < 3; k++) {
      const i = indici[t + k]!, j = indici[t + ((k + 1) % 3)]!, x = Math.min(chi[i]!, chi[j]!), y = Math.max(chi[i]!, chi[j]!); if (x === y) continue;
      const q = lati.get(x * 65536 + y); if (!q) lati.set(x * 65536 + y, { a: i, b: j, f, vivo: true });
      else q.vivo = f >= 0 && q.f >= 0 && facce[q.f]! * facce[f]! + facce[q.f + 1]! * facce[f + 1]! + facce[q.f + 2]! * facce[f + 2]! < 0.8;
    }
  }
  const tutti: number[] = [], vivi: number[] = []; for (const { a, b, vivo } of lati.values()) { tutti.push(a, b); if (vivo) vivi.push(a, b); }
  return { tutti, vivi: vivi.length < tutti.length * 0.03 ? tutti : vivi };
}

export class Linee {
  private fili = new Map<Mesh, Filo | null>(); private davanti: Program; private dietro: Program; private tinta = { value: [0, 0, 0, 0] }; private tondo = { value: [0, 0, 0] };
  constructor(private palco: Palco) {
    const { gl } = palco, u = { uTinta: this.tinta, uTondo: this.tondo }, fa = (come: number) => { const p = palco.programma(linea, u, { vertex: vertice, trasparente: true }); p.depthFunc = come as never; return p; };
    this.davanti = fa(gl.LEQUAL); this.dietro = fa(gl.GREATER);
  }
  /** Tutto ciò che si vede ed è fatto di triangoli veri. Ombre, aloni e pezzi piegati dalla scheda grafica restano fuori. */
  private di(m: Mesh): Filo | null {
    const gia = this.fili.get(m); if (gia !== undefined) return gia;
    const { position: p, index, angolo, ancora } = m.geometry.attributes, buona = m.mode === this.palco.gl.TRIANGLES && p && index && p.size === 3 && p.data!.length > 12 && !angolo && !ancora && !(m as Mesh & { strana?: boolean }).strana; let f: Filo | null = null;
    if (buona) {
      const { tutti, vivi } = spigoli(p!.data as Float32Array, index!.data as Uint16Array), fa = (i: number[]) => { const l = new Mesh(this.palco.gl, { mode: this.palco.gl.LINES, geometry: new Geometry(this.palco.gl, { position: p!, index: { data: new Uint16Array(i) } }), program: this.davanti, frustumCulled: false }); l.matrixAutoUpdate = false; l.worldMatrix = m.worldMatrix; return l; };
      const q = p!.data as Float32Array, da = [9, 9, 9], a = [-9, -9, -9]; for (let i = 0; i < q.length; i++) { const k = i % 3; da[k] = Math.min(da[k]!, q[i]!); a[k] = Math.max(a[k]!, q[i]!); }
      f = { centro: new Vec3((da[0]! + a[0]!) / 2, (da[1]! + a[1]!) / 2, (da[2]! + a[2]!) / 2), raggio: Math.hypot(...da.map((v, k) => a[k]! - v)) / 2, di: m, tutte: fa(tutti), vive: fa(vivi), triangoli: index!.data!.length / 3 };
    }
    this.fili.set(m, f); return f;
  }
  get tutti() { const r: Filo[] = []; this.palco.scena.traverse((x) => { if (!x.visible) return true; if (x instanceof Mesh) { const f = this.di(x); if (f) r.push(f); } return false; }); return r; }
  /** I triangoli di quei pezzi. */
  conta(pezzi: Mesh[]) { return pezzi.reduce((n, m) => n + (this.di(m)?.triangoli ?? (m.geometry.attributes.index?.data?.length ?? 0) / 3), 0); }
  /** Tante linee in poco posto diventano una macchia: più un pezzo è fitto, più sono leggere. */
  private leggere(f: Filo, m: Mesh) { const { camera, renderer } = this.palco, d = new Vec3().copy(f.centro).applyMatrix4(f.di.worldMatrix).sub(camera.position).len(), px = (f.raggio / d) * renderer.height * 1.5; return limita((px * px) / (m.geometry.attributes.index!.data!.length / 2), 0.05, 1) ** 0.75; }
  /** `tondo`: centro e raggio in pixel della tela, raggio 0 se vale tutto lo schermo. `nascoste`: anche ciò che sta dietro. */
  disegna(tinta: number[], vive: boolean, tondo: number[] = [0, 0, 0], nascoste = false, solo?: Set<Mesh>) {
    this.tondo.value = tondo; const p = nascoste ? this.dietro : this.davanti;
    for (const f of this.tutti) { if (solo && !solo.has(f.di)) continue; const l = vive ? f.vive : f.tutte; l.program = p; this.tinta.value = [tinta[0]!, tinta[1]!, tinta[2]!, tinta[3]! * this.leggere(f, l)]; l.draw({ camera: this.palco.camera }); }
  }
}
