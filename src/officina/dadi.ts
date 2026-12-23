/** I due dadi: un tocco li lancia. Rotolano con la fisica di fisica.ts e il punteggio è quello che mostrano davvero. */
import { LAMPADINA, Mesh, Quat, Vec3, giraX, giraY, per, type Palco } from '@/scrivania/palco';
import type { Ombre, Raggio } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { limita } from '@/scrivania/moto';
import { Mondo, corpo } from './fisica';
import { cubo } from './forme';
import * as luci from './luci';

const MEZZO = 0.0078, G = Math.PI / 180, FACCE: [Terna, number][] = [[[0, 1, 0], 1], [[0, -1, 0], 6], [[1, 0, 0], 2], [[-1, 0, 0], 5], [[0, 0, 1], 3], [[0, 0, -1], 4]];

export class Dadi {
  private mondo: Mondo; readonly dadi; private gira = false; private su = { value: 0 }; private t = 0;
  /** `uscito`: i dadi si sono fermati. */
  constructor(palco: Palco, private ombre: Ombre, scatole: [Terna, Terna][], suona: (nome: string, alto?: number, forte?: number) => void, private uscito: (a: number, b: number) => void) {
    const g = cubo(MEZZO, 0.0021).geometria(palco), program = palco.programma(luci.dado, { uLampada: { value: LAMPADINA }, uMezzo: { value: MEZZO }, uSu: this.su }, { vertex: luci.verticeForma }), v = MEZZO * 0.93;
    const punti = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vec3(x * v, y * v, z * v))));
    this.dadi = ([[-0.055, 0.3, giraY(25 * G)], [-0.026, 0.318, per(giraY(-17 * G), giraX(Math.PI / 2))]] as [number, number, Quat][]).map(([x, z, giro]) => { const m = new Mesh(palco.gl, { geometry: g, program, frustumCulled: false }); m.setParent(palco.scena); const c = corpo(punti, new Vec3(x, 0.003 + MEZZO, z), { rimbalzo: 0.42, attrito: 0.38, dorme: true }); c.g.copy(giro); return { m, c }; });
    this.mondo = new Mondo([...scatole, [[-0.43, -0.01, -0.045], [0.49, 0.003, 0.355]]], (_, f) => { if (f > 0.3) suona('dado', 0.85 + Math.random() * 0.4, limita(f * 0.5, 0.1, 0.8)); }); this.mondo.corpi = this.dadi.map((d) => d.c);
  }
  get inMano() { return this.gira; }
  sotto(g: Raggio): number { let vicino = Infinity; for (const { c } of this.dadi) { const v = new Vec3().copy(c.p).sub(g.o), t = v.dot(g.d); if (v.sub(new Vec3().copy(g.d).multiply(t)).len() < 0.014) vicino = Math.min(vicino, t); } return vicino; }
  punta(si: boolean) { this.su.value = si && !this.gira ? 0.25 : 0; }
  /** Il punto sopra il quale scrivere, e le scatole per l'alone. */
  get centro(): Terna { const [a, b] = this.dadi.map((d) => d.c.p) as [Vec3, Vec3]; return [(a.x + b.x) / 2, Math.max(a.y, b.y) + 0.016, Math.min(a.z, b.z)]; }
  lancia() {
    if (this.gira) return; this.gira = true; this.t = 0; const r = () => Math.random() - 0.5;
    // Tornano verso il centro del tappetino, così non finiscono mai lontano.
    this.dadi.forEach(({ c }, i) => { const x = (0.02 + i * 0.04 - c.p.x) * 1.5, z = (0.24 - c.p.z) * 1.4; c.dorme = c.via = false; c.fermo = 0; if (c.p.y < -0.05) c.p.set(0.02 + i * 0.03, 0.12, 0.3); c.v.set(x + r() * 0.55, 1.15 + Math.random() * 0.45, z + r() * 0.35); c.w.set(r() * 46, r() * 46, r() * 46); });
  }
  private valore(g: Quat) { return FACCE.map(([n, v]) => ({ v, su: new Vec3(...n).applyQuaternion(g).y })).sort((a, b) => b.su - a.su)[0]!.v; }
  passo(dt: number) {
    this.mondo.passo(dt);
    for (const { m, c } of this.dadi) { m.position.copy(c.p); m.quaternion.copy(c.g); m.visible = !c.via; if (!c.via) this.ombre.sotto(c.p.x, c.p.z, Math.max(0.0022, c.p.y - 0.006), MEZZO * 1.9, MEZZO * 1.9, 2 * Math.atan2(c.g.y, c.g.w), 1); }
    if (!this.gira) return; this.t += dt; if (!this.mondo.quieto && this.t < 6) return;
    this.gira = false; const caduto = this.dadi.find(({ c }) => c.via); if (caduto) { for (const { c } of this.dadi) if (c.via) { c.via = false; c.p.set(0.03, 0.1, 0.3); } this.lancia(); return; } // finito a terra: si ritira
    this.uscito(this.valore(this.dadi[0]!.c.g), this.valore(this.dadi[1]!.c.g));
  }
}
