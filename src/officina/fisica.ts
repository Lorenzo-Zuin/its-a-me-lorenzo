/**
 * Un piccolo motore per corpi rigidi: i cocci del globo e i dadi. Ogni corpo tocca il mondo con pochi punti; il mondo è il piano della
 * scrivania, il muro e le scatole degli oggetti fermi. Impulsi con attrito e rimbalzo, passi da 1/240 di secondo.
 */
import { Quat, Vec3 } from 'ogl';
import type { Terna } from '@/scrivania/geometria';

export interface Corpo3 {
  p: Vec3; g: Quat; v: Vec3; w: Vec3;
  /** I punti che toccano, dal centro del corpo; quanto è grande; il momento d'inerzia per unità di massa. */
  punti: Vec3[]; raggio: number; inerzia: number;
  rimbalzo: number; attrito: number;
  /** Secondi passati da fermo: oltre mezzo secondo dorme. `via`: è caduto dalla scrivania. */
  fermo: number; dorme: boolean; via: boolean;
}
export const corpo = (punti: Vec3[], p: Vec3, altro: Partial<Corpo3> = {}): Corpo3 => {
  const raggio = Math.max(...punti.map((x) => x.len()));
  return { p: new Vec3().copy(p), g: new Quat(), v: new Vec3(), w: new Vec3(), punti, raggio, inerzia: 0.4 * raggio * raggio, rimbalzo: 0.3, attrito: 0.45, fermo: 0, dorme: false, via: false, ...altro };
};

const PASSO = 1 / 240, PESO = 9.81, MURO = -0.47;
export const PIANO = { x: 0.98, da: -0.46, a: 0.66 };

export class Mondo {
  corpi: Corpo3[] = []; private avanzo = 0;
  /** `scatole`: gli oggetti fermi. `urto`: chiamata a ogni colpo, con la sua velocità. */
  constructor(private scatole: [Terna, Terna][], private urto: (c: Corpo3, forza: number) => void) {}
  get quieto() { return this.corpi.every((c) => c.dorme || c.via); }

  passo(dt: number) {
    if (this.quieto) return; this.avanzo = Math.min(this.avanzo + dt, 0.05);
    while (this.avanzo >= PASSO) { this.avanzo -= PASSO; for (const c of this.corpi) if (!c.dorme && !c.via) this.muovi(c); this.separa(); }
  }

  private muovi(c: Corpo3) {
    c.v.y -= PESO * PASSO; c.p.add(new Vec3().copy(c.v).multiply(PASSO)); gira(c.g, c.w, PASSO); c.v.multiply(0.9996); c.w.multiply(0.999);
    let tocca = 0, forte = 0;
    for (const q of c.punti) {
      const r = new Vec3().copy(q).applyQuaternion(c.g), p = new Vec3().copy(r).add(c.p), k = this.contatto(p); if (!k) continue;
      tocca++; forte = Math.max(forte, this.impulso(c, r, k.n, k.dentro));
    }
    if (forte > 0.25) this.urto(c, forte);
    if (c.p.y < -0.9) c.via = true;
    // Da fermo si addormenta: un corpo appoggiato non trema.
    if (tocca && c.v.len() < 0.035 && c.w.len() * c.raggio < 0.04) { c.v.multiply(0.96); c.w.multiply(0.94); c.fermo += PASSO; if (c.fermo > 0.35 && (tocca > 2 || c.fermo > 1.2)) { c.dorme = true; c.v.set(0, 0, 0); c.w.set(0, 0, 0); } } else c.fermo = 0;
  }

  /** Dove un punto è entrato in qualcosa: la direzione per uscirne e di quanto. */
  private contatto(p: Vec3): { n: Vec3; dentro: number } | null {
    if (p.z < MURO) return { n: new Vec3(0, 0, 1), dentro: MURO - p.z };
    if (p.y < 0 && p.y > -0.03 && Math.abs(p.x) < PIANO.x && p.z < PIANO.a) return { n: new Vec3(0, 1, 0), dentro: -p.y };
    for (const [m, n] of this.scatole) {
      if (p.x < m[0] || p.x > n[0] || p.y > n[1] || p.y < m[1] || p.z < m[2] || p.z > n[2]) continue;
      const v = [p.x - m[0], n[0] - p.x, n[1] - p.y, p.z - m[2], n[2] - p.z], i = v.indexOf(Math.min(...v));
      return { n: [new Vec3(-1, 0, 0), new Vec3(1, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, -1), new Vec3(0, 0, 1)][i]!, dentro: v[i]! };
    }
    return null;
  }

  private impulso(c: Corpo3, r: Vec3, n: Vec3, dentro: number) {
    c.p.add(new Vec3().copy(n).multiply(dentro * 0.35));
    const u = new Vec3().cross(c.w, r).add(c.v), vn = u.dot(n); if (vn >= 0) return 0;
    const massa = (d: Vec3) => 1 / (1 + new Vec3().cross(r, d).squaredLen() / c.inerzia), da = (d: Vec3, j: number) => { c.v.add(new Vec3().copy(d).multiply(j)); c.w.add(new Vec3().cross(r, d).multiply(j / c.inerzia)); };
    const j = -vn * (1 + (vn < -0.12 ? c.rimbalzo : 0)) * massa(n); da(n, j);
    const t = new Vec3().copy(u).sub(new Vec3().copy(n).multiply(vn)), vt = t.len(); if (vt > 1e-5) { t.multiply(1 / vt); da(t, -Math.min(vt * massa(t), c.attrito * j)); }
    return -vn;
  }

  /** Due corpi che si sovrappongono si spingono via, come sfere un po' più piccole di loro. */
  private separa() {
    const { corpi } = this;
    for (let i = 0; i < corpi.length; i++) for (let k = i + 1; k < corpi.length; k++) {
      const a = corpi[i]!, b = corpi[k]!; if ((a.dorme && b.dorme) || a.via || b.via) continue;
      const d = new Vec3().copy(b.p).sub(a.p), l = d.len(), min = (a.raggio + b.raggio) * 0.62; if (l >= min || l < 1e-6) continue;
      d.multiply(1 / l); const via = (min - l) * 0.2, vn = new Vec3().copy(b.v).sub(a.v).dot(d); a.p.sub(new Vec3().copy(d).multiply(via)); b.p.add(new Vec3().copy(d).multiply(via));
      if (vn < 0) { const j = -vn * 0.62; a.v.sub(new Vec3().copy(d).multiply(j)); b.v.add(new Vec3().copy(d).multiply(j)); }
      if (vn < -0.05) for (const x of [a, b]) { x.dorme = false; x.fermo = 0; }
    }
  }
}
/** Un quaternione che gira a velocità `w`. */
function gira(g: Quat, w: Vec3, dt: number) {
  const l = w.len(); if (l < 1e-6) return; const q = new Quat().fromAxisAngle(new Vec3().copy(w).multiply(1 / l), l * dt); q.multiply(g); g.copy(q).normalize();
}
