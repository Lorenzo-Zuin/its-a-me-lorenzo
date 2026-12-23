/** Particelle: un solo pezzo per tutte, al massimo duecento vive. Chi non serve più lascia il posto. */
import { Geometry, Mesh, type Palco } from '@/scrivania/palco';
import type { Terna } from '@/scrivania/geometria';
import * as luci from './luci';

export interface Grano { p: Terna; v: Terna; tinta: Terna; grande: number; cresce?: number; vita: number; forte?: number; brilla?: boolean; peso?: number; freno?: number; piano?: number }
const MASSIMI = 200;

export class Grani {
  private vivi: (Grano & { t: number })[] = []; private pos = new Float32Array(MASSIMI * 3); private tinte = new Float32Array(MASSIMI * 3); private dati = new Float32Array(MASSIMI * 3); private m: Mesh; private pixel = { value: 1 };
  constructor(private palco: Palco) {
    const { gl } = palco, usage = gl.DYNAMIC_DRAW;
    this.m = new Mesh(gl, { mode: gl.POINTS, geometry: new Geometry(gl, { position: { size: 3, data: this.pos, usage }, tinta: { size: 3, data: this.tinte, usage }, dati: { size: 3, data: this.dati, usage } }), program: palco.programma(luci.grani, { uPixel: this.pixel }, { vertex: luci.verticeGrani, trasparente: true }), frustumCulled: false, renderOrder: 7 });
    this.m.setParent(palco.scena); this.m.visible = false;
  }
  nasce(g: Grano) { if (this.vivi.length >= MASSIMI) this.vivi.shift(); this.vivi.push({ ...g, t: 0 }); }
  get quieti() { return !this.vivi.length; }
  passo(dt: number) {
    const { vivi, pos, tinte, dati, m } = this; if (!vivi.length) { m.visible = false; return; }
    for (const g of vivi) {
      g.t += dt; g.v[1] -= (g.peso ?? 0) * dt; const f = Math.exp(-(g.freno ?? 0) * dt); for (let k = 0; k < 3; k++) { g.v[k]! *= f; g.p[k]! += g.v[k]! * dt; }
      if (g.piano !== undefined && g.p[1] < g.piano) { g.p[1] = g.piano; g.v[1] = Math.abs(g.v[1]) * 0.3; g.v[0] *= 0.7; g.v[2] *= 0.7; }
    }
    this.vivi = vivi.filter((g) => g.t < g.vita);
    this.vivi.forEach((g, i) => { const k = g.t / g.vita; pos.set(g.p, i * 3); tinte.set(g.tinta, i * 3); dati.set([g.grande * (1 + (g.cresce ?? 0) * k), (g.forte ?? 1) * Math.min(1, k * 12) * (1 - k) ** 1.4, g.brilla ? 1 : 0], i * 3); });
    const { renderer, camera } = this.palco; this.pixel.value = camera.projectionMatrix[5]! * renderer.height * renderer.dpr * 0.5;
    for (const a of Object.values(m.geometry.attributes)) a.needsUpdate = true; m.geometry.setDrawRange(0, this.vivi.length); m.visible = this.vivi.length > 0;
  }
}
