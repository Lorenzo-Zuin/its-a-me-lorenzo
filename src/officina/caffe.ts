/** La tazza: quattro sorsi la vuotano, poi si riempie di nuovo. Il livello è quello vero: sono i vertici del caffè che scendono. */
import { Vec3, giraX, type Mesh, type Palco } from '@/scrivania/palco';
import type { Grani } from './grani';
import { morbida, tratto } from '@/scrivania/moto';

const PIENA = 0.0745, FONDO = 0.012, SORSI = 4, CENTRO = [0.245, -0.135] as const;

export class Caffe {
  private m: Mesh; private pos: Float32Array; private caffe: number[] = []; private raggi: number[] = []; sorsi = 0; private alto = PIENA; private t = 9; readonly livello;
  constructor(palco: Palco, private grani: Grani, private suona: (nome: string, alto?: number, forte?: number) => void, private finito: () => void) {
    this.m = palco.pezzi.tazza!; this.livello = palco.caffe; this.pos = this.m.geometry.attributes.position!.data as Float32Array;
    for (let i = 0; i < this.pos.length; i += 3) if (Math.abs(this.pos[i + 1]! - PIENA) < 2e-4 && Math.hypot(this.pos[i]! - CENTRO[0], this.pos[i + 2]! - CENTRO[1]) < 0.0371) { this.caffe.push(i); this.raggi.push(Math.hypot(this.pos[i]! - CENTRO[0], this.pos[i + 2]! - CENTRO[1])); }
  }
  get vuota() { return this.sorsi >= SORSI; }
  bevi() {
    if (this.t < 0.5) return; this.t = 0;
    if (this.vuota) { this.sorsi = 0; this.suona('versa'); return; }
    this.sorsi++; this.suona('sorso', 1 + this.sorsi * 0.05); if (this.vuota) this.finito();
  }
  /** Quanto fuma: il caffè che resta. */
  get fumo() { return 1 - (this.sorsi / SORSI) * 0.95; }
  passo(dt: number) {
    if (this.t > 3) return; this.t += dt; const meta = PIENA + (FONDO - PIENA) * (this.sorsi / SORSI), k = Math.sin(morbida(tratto(this.t, 0, 0.55)) * Math.PI) * (this.sorsi ? 1 : 0.25);
    this.alto += (meta - this.alto) * (1 - Math.exp(-(this.sorsi ? 6 : 3) * dt)); this.livello.value = this.alto;
    // La parete si stringe verso il fondo: il caffè la segue.
    const largo = this.alto > 0.03 ? 1 : 1 - ((0.03 - this.alto) / 0.022) * 0.13;
    this.caffe.forEach((i) => { this.pos[i + 1] = this.alto; }); if (largo < 1 || this.pos[this.caffe[0]!] !== undefined) this.caffe.forEach((i, n) => { const x = this.pos[i]! - CENTRO[0], z = this.pos[i + 2]! - CENTRO[1], r = Math.hypot(x, z); if (r > 1e-5) { const q = (this.raggi[n]! * largo) / r; this.pos[i] = CENTRO[0] + x * q; this.pos[i + 2] = CENTRO[1] + z * q; } });
    this.m.geometry.attributes.position!.needsUpdate = true;
    // Si inclina verso chi beve e torna giù.
    const g = giraX(k * 0.2), perno = new Vec3(CENTRO[0], 0, CENTRO[1] + 0.033); this.m.quaternion.copy(g); this.m.position.copy(new Vec3().copy(perno).multiply(-1).applyQuaternion(g).add(perno)); this.m.position.y += k * 0.012;
    if (!this.sorsi && this.t < 0.9 && Math.random() < 0.6) this.grani.nasce({ p: [CENTRO[0] + (Math.random() - 0.5) * 0.01, 0.2, CENTRO[1]], v: [0, -0.35, 0], tinta: [0.16, 0.08, 0.04], grande: 0.007, vita: 0.32, peso: 3, forte: 1 });
  }
}
