/**
 * La papera di Ammiragli allo sbaraglio, il gioco. A riposo sta sul tappetino; quando si apre, sotto di lei cresce un tondo di mare con la
 * griglia della battaglia navale e ogni tanto cade un colpo. Un tocco sull'acqua ne spara uno lì. La papera galleggia sulle onde: altezza e
 * inclinazione sono quelle dell'acqua in quel punto.
 */
import { LAMPADINA, Geometry, Mesh, Transform, Vec3, giraX, giraY, giraZ, per, type Palco } from '@/scrivania/palco';
import type { Ombre, Raggio, Voce } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { comune, testa } from '@/scrivania/ombreggiatori';
import { esce, limita, morbida, tratto } from '@/scrivania/moto';
import { Forma, pezzo, sfera, tinta } from './forme';
import { scolpisci, unione, uovo } from './scultura';
import * as luci from './luci';

export const POSTO: Terna = [0.118, 0.0042, 0.333];
const G = Math.PI / 180, S = 0.0084, GIRO = -52 * G, RAGGIO = 0.074, FONDO = 0.013, CASELLE = 7, COLPI = 4, GOCCE = 14;
/** Le onde: direzione, numero d'onda, velocità, altezza (m). Le stesse nel disegno e nel galleggiamento. */
const ONDE = [[0.86, 0.51, 62, 2.1, 0.0011], [-0.42, 0.91, 95, 2.9, 0.0007], [0.2, -0.98, 150, 4.3, 0.0004]] as const;
const onde = ONDE.map(([x, z, k, w, h]) => `h += ${h.toFixed(5)} * sin(dot(p, vec2(${x.toFixed(2)}, ${z.toFixed(2)})) * ${k.toFixed(1)} + uT * ${w.toFixed(1)});`).join(' ');
/** `position`: raggio (0-1), angolo, 1 in superficie e 0 sul fondo. uColpi: dove sono caduti e da quanti secondi. */
const acqua = `uniform float uT, uGrande; uniform vec3 uColpi[${COLPI}];
float altezza(vec2 p) {
  float h = 0.; ${onde}
  for (int i = 0; i < ${COLPI}; i++) { float d = length(p - uColpi[i].xy), t = uColpi[i].z, fronte = t * .062; if (t < 2.4) h += .0030 * exp(-t * 1.9) * sin((d - fronte) * 420.) * exp(-pow((d - fronte) / .011, 2.)); }
  return h;
}`;
const verticeMare = `${testa}
in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uPosto; out vec3 vMondo; out vec2 vPiano; out float vSu;
${acqua}
void main() {
  vec2 p = vec2(cos(position.y), sin(position.y)) * position.x * ${RAGGIO.toFixed(4)} * uGrande; vPiano = p; vSu = position.z;
  float y = position.z * (${FONDO.toFixed(4)} * smoothstep(0., .6, uGrande) + altezza(p) * uGrande); vMondo = uPosto + vec3(p.x, y, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vMondo, 1.);
}`;
const mare = `${testa}
in vec3 vMondo; in vec2 vPiano; in float vSu; out vec4 colore; uniform vec2 uGiroPapera; uniform vec3 uPapera; uniform float uSu;
${comune}${luci.accesa}${acqua}
float caso(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
/** Le maglie chiare che la luce fa sull'acqua: la distanza dal confine fra due celle irregolari. */
float maglia(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = .5 + .42 * sin(uT * .8 + 6.28 * vec2(caso(i + g), caso(i + g + 17.))); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return b - a;
}
void main() {
  float r = length(vPiano) / (${RAGGIO.toFixed(4)} * uGrande), e = .0009; vec3 fondo = vec3(.004, .085, .14), alto = vec3(.012, .27, .36), c;
  if (vSu > .999) {
    float h = altezza(vPiano); vec3 n = normalize(vec3(h - altezza(vPiano + vec2(e, 0.)), e, h - altezza(vPiano + vec2(0., e))));
    float schiuma = smoothstep(.10, .0, maglia(vPiano * 46. + h * 300.)) * .11;
    // La papera: l'ombra sotto e un filo di schiuma attorno, che segue la linea dell'acqua.
    vec2 q = vPiano - uPapera.xy; q = vec2(q.x * uGiroPapera.x + q.y * uGiroPapera.y, q.y * uGiroPapera.x - q.x * uGiroPapera.y); float d = length((q + vec2(.0012, 0.)) / vec2(.0215, .0158)), fuori = 1. + .035 * sin(atan(q.y, q.x) * 7. + uT * 2.);
    schiuma = max(schiuma, uPapera.z * smoothstep(.13, .02, abs(d - fuori - .04)) * .7); float buio = uPapera.z * .5 * (1. - smoothstep(.75, 1.7, length((q - vec2(.004, 0.)) / vec2(.0245, .0182))));
    // La griglia della battaglia navale.
    vec2 casella = vPiano / ${(2 * RAGGIO / CASELLE).toFixed(5)} + .5, linea = abs(fract(casella + .5) - .5), w = fwidth(casella); float griglia = 1. - min(smoothstep(w.x * .6, w.x * 1.8, linea.x), smoothstep(w.y * .6, w.y * 1.8, linea.y));
    for (int i = 0; i < ${COLPI}; i++) { float t = uColpi[i].z, x = length(vPiano - uColpi[i].xy); if (t < 3.) schiuma = max(schiuma, exp(-t * 1.5) * (smoothstep(.006, .0, abs(x - t * .062)) * .7 + smoothstep(.013, .002, x))); }
    c = mix(fondo, alto, clamp(.42 + h * 210., 0., 1.)) * (1. - buio); c = illumina(mix(c, vec3(.80, .92, .95), clamp(max(schiuma, griglia * .30), 0., 1.)), vMondo, n, .5 * (1. - schiuma), 90.);
    c = mix(c, c * 1.35 + .02, smoothstep(.955, .985, r));
  } else {
    // Il taglio di lato: chiaro sotto il pelo, scuro sul fondo.
    vec3 n = normalize(vec3(vPiano.x, 0., vPiano.y)); c = illumina(mix(fondo * .75, alto * 1.15, pow(vSu, 1.6)), vMondo, n, .35, 40.);
  }
  colore = fuori(schermo(c * (1. + uSu)), 1.);
}`;

export type Papera = Voce & { pezzi: Mesh[]; colpo(x: number, z: number): void };
export function papera(palco: Palco, ombre: Ombre, base: Pick<Voce, 'q' | 't' | 'c' | 'f' | 'lume' | 'fine'>, suona: (nome: string, alto?: number, forte?: number) => void): Papera {
  const { gl, scena } = palco, tutta = new Transform(), corpo = new Transform(); tutta.setParent(scena); corpo.setParent(tutta); tutta.position.set(...POSTO);
  /** Di sera la lampada è lontana da questo angolo del tappetino: gomma e acqua sono un po' più chiare del calcolo. */
  const su = { value: 0 }, pezzi: Mesh[] = [], metti = (f: Forma, lucido: number, punta: number, padre: Transform = corpo) => { const m = pezzo(palco, f, { lucido, punta, su }); m.setParent(padre); pezzi.push(m); return m; };

  // Il corpo: un uovo piatto sotto, la coda in su, il petto, il collo e la testa, fusi uno nell'altro; le ali appena in rilievo.
  const pancia = uovo([-0.1, 1.8, 0], [2.85, 1.75, 2.1]), coda = uovo([-2.55, 2.75, 0], [1.25, 0.55, 0.8], -0.62), testa_ = uovo([1.25, 4.45, 0], [1.58, 1.5, 1.52]), petto = uovo([1.2, 2.5, 0], [1.4, 1.5, 1.45]), ala = uovo([-0.55, 2.35, 1.72], [1.55, 0.82, 0.62], -0.22);
  const gomma = tinta('#ffc21a'), arancio = tinta('#ff6a1f'), blu = tinta('#12305c'), oro = tinta('#f2b632');
  metti(scolpisci((x, y, z) => { let d = unione(unione(unione(pancia(x, y, z), coda(x, y, z), 1.1), petto(x, y, z), 0.9), testa_(x, y, z), 0.75); d = unione(d, ala(x, y, Math.abs(z)), 0.22); const h = Math.max(0.35 - Math.abs(d + y - 0.12), 0) / 0.35; return Math.max(d, 0.12 - y) + h * h * 0.0875; }, [-4.1, -0.25, -2.7], [3.2, 6.2, 2.7], 0.155, gomma, S), 0.34, 60);
  // Il becco: due labbra, quella sopra più larga e all'insù.
  const labbra = [uovo([2.95, 4.32, 0], [0.95, 0.27, 0.82], 0.16), uovo([2.72, 3.98, 0], [0.80, 0.22, 0.62], -0.12), uovo([2.45, 4.15, 0], [0.55, 0.42, 0.62])] as const;
  metti(scolpisci((x, y, z) => unione(unione(labbra[0](x, y - z * z * 0.10, z), labbra[2](x, y, z), 0.25), labbra[1](x, y, z), 0.06), [1.7, 3.4, -1.1], [4.1, 5.1, 1.1], 0.10, arancio, S), 0.30, 50);
  // La feluca da ammiraglio, col bordo e la coccarda d'oro.
  const cappello = new Transform(); cappello.setParent(corpo); cappello.position.set(1.12 * S, 5.55 * S, 0); cappello.quaternion.copy(giraZ(0.10));
  const falda = uovo([0, 0, 0], [0.50, 1.28, 1.95]), cupola = uovo([0, 0.10, 0], [0.86, 0.72, 1.05]), alta = (z: number) => 0.34 * Math.abs(z / 1.9) ** 2.2;
  metti(scolpisci((x, y, z) => Math.max(unione(falda(x, y - alta(z), z), cupola(x, y, z), 0.3), -0.02 - y + 0.30 * (z / 1.9) ** 2), [-1.1, -0.4, -2.2], [1.1, 1.8, 2.2], 0.10, blu, S), 0.10, 20, cappello);
  const gallone = new Forma(), K = 44, L = 8; for (let i = 0; i <= K; i++) { const a = 0.17 + (i / K) * (Math.PI - 0.34), z = Math.cos(a) * 1.93, y = Math.sin(a) * 1.27 + alta(z); for (let j = 0; j <= L; j++) { const w = (j / L) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), n = [s, Math.sin(a) * c, Math.cos(a) * c]; gallone.punto([n[0]! * 0.13 * S, (y + n[1]! * 0.10) * S, (z + n[2]! * 0.10) * S], n, oro); if (i && j) { const q = i * (L + 1) + j; gallone.i.push(q, q - 1, q - L - 2, q, q - L - 2, q - L - 1); } } }
  sfera(gallone, [0.52 * S, 0.62 * S, 0], 0.26 * S, oro, 1, 16); metti(gallone, 0.45, 40, cappello);
  // Gli occhi del gioco: grandi, con la pupilla che balla.
  const occhi = [1, -1].map((l) => {
    const o = new Transform(); o.setParent(corpo); o.position.set(2.28 * S, 5.12 * S, 0.68 * l * S); metti(sfera(new Forma(), [0, 0, 0], (l > 0 ? 0.66 : 0.58) * S, tinta('#f4f4ef'), 1, 24), 0.5, 120, o);
    const p = new Transform(); p.setParent(o); const m = metti(sfera(new Forma(), [0, 0, 0], 0.30 * S, tinta('#0c0d12'), 0.42, 20), 0.6, 160, p); m.position.y = (l > 0 ? 0.60 : 0.52) * S; return { p, x: 0, y: 0, vx: 0, vy: 0, l };
  });

  // Il mare: un disco e il suo bordo.
  const M = 26, N = 72, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= M + 1; i++) for (let j = 0; j <= N; j++) { pos.push(Math.min(i / M, 1), (j / N) * Math.PI * 2, i > M ? 0 : 1); if (i && j) { const q = i * (N + 1) + j; idx.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1); } }
  const colpi = { value: Array.from({ length: COLPI }, () => [0, 0, 99]) }, u = { uSu: su, uT: palco.vento, uGrande: { value: 0 }, uColpi: colpi, uPosto: { value: POSTO }, uLampada: { value: LAMPADINA }, uPapera: { value: [0, 0, 1] }, uGiroPapera: { value: [1, 0] } };
  const mare_ = new Mesh(gl, { geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(pos) }, index: { data: new Uint16Array(idx) } }), program: palco.programma(mare, u, { vertex: verticeMare }), frustumCulled: false }); mare_.setParent(scena); mare_.visible = false;
  const palle = Array.from({ length: COLPI }, () => { const m = pezzo(palco, sfera(new Forma(), [0, 0, 0], 0.0029, tinta('#1a1d24'), 1, 16), { lucido: 0.5, punta: 50 }); m.visible = false; return m; });
  const spruzzi = Array.from({ length: COLPI * GOCCE }, (_, i) => { const m = pezzo(palco, sfera(new Forma(), [0, 0, 0], 0.0009 + (i % 4) * 0.0003, tinta('#cfeef5'), 1, 8), { lucido: 0.5, punta: 40 }); m.visible = false; return { m, v: new Vec3() }; });
  const altezza = (x: number, z: number, ora: number) => { let h = 0; for (const [a, b, k, w, y] of ONDE) h += y * Math.sin((x * a + z * b) * k + ora * w); for (const [cx, cz, t] of colpi.value as Terna[]) if (t < 2.4) { const d = Math.hypot(x - cx, z - cz) - t * 0.062; h += 0.003 * Math.exp(-t * 1.9) * Math.sin(d * 420) * Math.exp(-((d / 0.011) ** 2)); } return h; };

  /** I colpi in volo: `cade` sono i secondi che mancano all'acqua. */
  const volo = Array.from({ length: COLPI }, () => ({ cade: -1, x: 0, z: 0, preso: false })); let prossimo = 0, pausa = 1.2, salto = 0, vs = 0, schiaccia = 0, vq = 0, inclina: [number, number] = [0, 0], vi: [number, number] = [0, 0], guarda: Vec3 | null = null;
  const colpo = (x: number, z: number) => { const v = volo[prossimo]!; if (v.cade > 0) return; const [a, b] = [Math.cos(GIRO), Math.sin(GIRO)], lx = x * a - z * b, lz = z * a + x * b; Object.assign(v, { cade: 0.62, x, z, preso: Math.hypot(lx / 0.026, lz / 0.020) < 1 }); prossimo = (prossimo + 1) % COLPI; pausa = 2.6; };
  const punto = (g: Raggio): [number, number] | null => { const t = (POSTO[1] + FONDO - g.o.y) / g.d.y, x = g.o.x + g.d.x * t - POSTO[0], z = g.o.z + g.d.z * t - POSTO[2]; return t > 0 && Math.hypot(x, z) < RAGGIO ? [x, z] : null; };
  const nelCorpo = (g: Raggio) => { const v = new Vec3(POSTO[0], 0.036, POSTO[2]).sub(g.o), t = v.dot(g.d); return v.sub(new Vec3().copy(g.d).multiply(t)).len() < 0.022; };
  const scatola: [Terna, Terna][] = [[[POSTO[0] - 0.026, 0.003, POSTO[2] - 0.024], [POSTO[0] + 0.026, 0.058, POSTO[2] + 0.024]]], larga: [Terna, Terna][] = [[[POSTO[0] - RAGGIO, 0.003, POSTO[2] - RAGGIO], [POSTO[0] + RAGGIO, 0.02, POSTO[2] + RAGGIO]], scatola[0]!];
  /** Le pupille vanno dove si guarda; un colpo di `spinta` le fa ballare. */
  const sguardo = (dt: number, verso: [number, number], spinta: number) => { for (const o of occhi) { const h = Math.min(dt, 0.03); o.vx += ((verso[0] - o.x) * 130 - o.vx * 7) * h + spinta * o.l; o.vy += ((verso[1] - o.y) * 130 - o.vy * 7) * h + Math.abs(spinta) * 1.4; o.x = limita(o.x + o.vx * h, -0.9, 0.9); o.y = limita(o.y + o.vy * h, -0.9, 0.9); o.p.quaternion.copy(per(giraY(-o.x), giraZ(-Math.PI / 2 + 0.12 + o.y))); } };
  const ferma = () => { tutta.position.set(...POSTO); tutta.quaternion.copy(giraY(GIRO)); corpo.position.set(0, 0, 0); corpo.quaternion.set(0, 0, 0, 1); corpo.scale.set(1); cappello.position.y = 5.55 * S; }; ferma(); sguardo(0, [0, 0], 0); let prima = 0;
  for (const o of occhi) { o.x = 0.42; o.y = 0.05; } sguardo(0, [0, 0], 0);

  return {
    ...base, id: 'seasick', pezzi, colpo, vista: { mira: [POSTO[0], 0.030, POSTO[2]], angolo: 0, alto: 33 * G, largo: 0.19, alta: 0.135 }, get scatole() { return this.q > 0.5 ? larga : scatola; }, sagoma: pezzi, gesto: 2.1,
    punta(g) { return !!g && this.q > 0.8 && (!!punto(g) || nelCorpo(g)); },
    tocca(g) { if (this.q < 0.6) return false; const p = nelCorpo(g) ? [0, 0] as const : punto(g); if (!p) return false; colpo(p[0], p[1]); return true; },
    /** Due saltelli, col cappello che si stacca un attimo. */
    cenno(s, f) {
      const su = (a: number) => { const x = tratto(s, a, a + 0.5); return 4 * x * (1 - x); }, k = (su(0.15) + su(0.75) * 0.7) * f, giu = Math.exp(-(((s - 0.7) / 0.07) ** 2)) + Math.exp(-(((s - 1.29) / 0.07) ** 2)) * 0.7; corpo.position.y = 0.014 * k; corpo.scale.set(1 + 0.07 * giu * f, 1 - 0.12 * giu * f + 0.04 * k, 1 + 0.07 * giu * f);
      corpo.quaternion.copy(per(giraZ(0.12 * k), giraX(Math.sin(s * 9) * 0.06 * k))); cappello.position.y = (5.55 + 0.5 * tratto(k, 0.5, 1)) * S; for (const o of occhi) { o.x = 0.42 * (1 - f) + f * (0.42 + 0.5 * Math.sin(s * 11 + o.l) * k); o.y = 0.05 + 0.6 * k * f * Math.cos(s * 9 + o.l); } sguardo(0, [0, 0], 0);
    },
    sempre(dt) { su.value = 0.75 * palco.ora.value[1]!; if (this.q <= 0) ombre.sotto(POSTO[0], POSTO[2], 0.003 + corpo.position.y, 0.042, 0.032, GIRO, 0.95, 0.015); else if (this.t > 1.3) pausa -= dt; },
    posa(q, _t, ora) {
      const dt = limita(ora - prima, 0, 0.05), k = morbida(limita(q)), grande = esce(limita(q * 1.15)); prima = ora; mare_.visible = q > 0.01; u.uGrande.value = grande; ombre.sotto(POSTO[0], POSTO[2], 0.003, 0.042, 0.032, GIRO, 0.95 * (1 - tratto(q, 0, 0.3)), 0.015); ombre.sotto(POSTO[0], POSTO[2], 0.004, RAGGIO * 1.94 * grande, RAGGIO * 1.94 * grande, 0, tratto(q, 0.02, 0.3), RAGGIO * 0.97 * grande);
      if (pausa <= 0 && q > 0.95) { const a = Math.random() * 7, r = 0.034 + Math.random() * 0.032; colpo(Math.cos(a) * r, Math.sin(a) * r); }
      let botto = 0; guarda = null;
      volo.forEach((v, i) => {
        const c = colpi.value[i]!; c[2]! += dt; const m = palle[i]!; m.visible = false; const arrivo = v.preso ? 0.052 : FONDO;
        if (v.cade > 0) {
          v.cade -= dt; const y = arrivo + Math.max(0, v.cade) * 0.10 + 4.2 * Math.max(0, v.cade) ** 2 * 0.09; m.visible = q > 0.5; m.position.set(POSTO[0] + v.x + v.cade * 0.05, POSTO[1] + y + v.cade * 0.1, POSTO[2] + v.z - v.cade * 0.03); guarda = m.position;
          if (v.cade <= 0) {
            c[0] = v.x; c[1] = v.z; c[2] = v.preso ? 99 : 0; botto = v.preso ? 1 : 0.35; suona(v.preso ? 'pomodoro' : 'acqua', v.preso ? 1.5 : 0.8 + Math.random() * 0.4, 0.6);
            if (v.preso) { vq -= 5.5; vs -= 0.05; } else { const d = Math.hypot(v.x, v.z) || 1; vi[0] += (-v.x / d) * 2.4; vi[1] += (-v.z / d) * 2.4; }
            for (let j = 0; j < GOCCE; j++) { const { m: g, v: w } = spruzzi[i * GOCCE + j]!, a = Math.random() * 7, r = 0.05 + Math.random() * 0.10; g.visible = !v.preso; g.position.set(POSTO[0] + v.x, POSTO[1] + FONDO, POSTO[2] + v.z); w.set(Math.cos(a) * r, 0.28 + Math.random() * 0.36, Math.sin(a) * r); }
          }
        }
      });
      for (const { m, v } of spruzzi) { if (!m.visible) continue; v.y -= 1.9 * dt; m.position.add(new Vec3().copy(v).multiply(dt)); if (m.position.y < POSTO[1] + FONDO - 0.002 || q < 0.4) m.visible = false; }

      // Galleggia: segue l'acqua con un po' di ritardo, come un corpo che ha un peso. Un colpo la schiaccia, e torna su da sola.
      const E = 0.012, h = altezza(0, 0, ora), px = (altezza(E, 0, ora) - altezza(-E, 0, ora)) / (2 * E), pz = (altezza(0, E, ora) - altezza(0, -E, ora)) / (2 * E); vs += ((h * 1.3 - salto) * 260 - vs * 9) * dt; salto += vs * dt; vq += (-schiaccia * 420 - vq * 11) * dt; schiaccia = limita(schiaccia + vq * dt, -0.34, 0.25);
      vi = [vi[0] + ((px * 1.5 - inclina[0]) * 120 - vi[0] * 7) * dt, vi[1] + ((pz * 1.5 - inclina[1]) * 120 - vi[1] * 7) * dt]; inclina = [inclina[0] + vi[0] * dt, inclina[1] + vi[1] * dt];
      tutta.position.set(POSTO[0], POSTO[1] + (FONDO - 0.0062 + salto) * k, POSTO[2]); const gira = GIRO + Math.sin(ora * 0.37) * 0.22 * k; tutta.quaternion.copy(per(giraZ(limita(inclina[0], -0.5, 0.5) * k), giraX(limita(-inclina[1], -0.5, 0.5) * k), giraY(gira)));
      corpo.position.set(0, 0, 0); corpo.quaternion.set(0, 0, 0, 1); corpo.scale.set(1 - schiaccia * 0.55 * k, 1 + schiaccia * k, 1 - schiaccia * 0.55 * k); cappello.position.y = (5.55 + Math.max(0, schiaccia) * 6 * k) * S; u.uPapera.value = [0, 0, k]; u.uGiroPapera.value = [Math.cos(gira), -Math.sin(gira)];
      // Gli occhi seguono la palla che cade; senza palle, chi guarda.
      let verso: [number, number] = [0.42 + 0.10 * Math.sin(ora * 0.9), 0.08]; if (guarda) { const w = new Vec3().copy(guarda).sub(new Vec3(POSTO[0], POSTO[1] + 0.05, POSTO[2])).applyQuaternion(giraY(-gira)); verso = [limita(Math.atan2(w.z, Math.max(0.004, w.x)), -0.8, 0.8), limita(Math.atan2(w.y, Math.hypot(w.x, w.z)), -0.3, 0.8)]; }
      sguardo(dt, verso, botto * (3 + Math.random() * 3)); if (q <= 0) { ferma(); for (const x of [...palle, ...spruzzi.map((s) => s.m)]) x.visible = false; for (const v of volo) v.cade = -1; for (const o of occhi) { o.x = 0.42; o.y = 0.05; o.vx = o.vy = 0; } sguardo(0, [0, 0], 0); pausa = 0.4; salto = vs = schiaccia = vq = 0; inclina = [0, 0]; vi = [0, 0]; }
    },
  } as Papera;
}
