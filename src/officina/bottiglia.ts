/**
 * La nave in bottiglia di Laguna di notte, il gioco: un barchino, un pezzo di riva e la luna dentro un vetro. Aperta, si inclina
 * trascinandola: l'acqua resta in piano rispetto al mondo e arriva un po' in ritardo, come nel vetro vero. Un tocco dà gas.
 *
 * Il volume d'acqua non è un oggetto fermo: per ogni sezione della bottiglia l'ombreggiatore calcola dove il pelo dell'acqua taglia il vetro,
 * e da lì disegna la superficie e la parete bagnata.
 */
import { LAMPADINA, Geometry, Mat4, Mesh, Transform, Vec3, giraX, giraY, giraZ, per, type Palco } from '@/scrivania/palco';
import type { Ombre, Raggio, Voce } from '@/scrivania/voci';
import type { Terna } from '@/scrivania/geometria';
import { comune, testa } from '@/scrivania/ombreggiatori';
import { limita, misto, morbida, tratto } from '@/scrivania/moto';
import { Forma, pezzo, sfera, tinta } from './forme';
import { scolpisci, type Distanza } from './scultura';
import * as luci from './luci';

const G = Math.PI / 180, R = 0.0215, RIVA = -0.005, BARCA = [-0.006, 0.0075] as const, S = 0.0027;
/** Dove sta a riposo, sdraiata sul tappetino davanti al tablet, e dove si alza: lì dietro c'è solo il muro, blu come la notte. */
const POSTO: Terna = [-0.262, 0.003 + R, 0.322], GIRO = 7 * G, APERTA: Terna = [-0.262, 0.43, 0.30];
const altezza = 'float altezza(vec2 p) { return .00042 * sin(p.x * 260. + p.y * 90. - uStrada * 1.0) + .00030 * sin(p.x * -140. + p.y * 330. + uT * 2.6) + .00018 * sin(p.x * 520. - p.y * 210. - uStrada * 1.7 + uT); }';
const acqua = `uniform float uT, uStrada, uPende, uCorsa; uniform vec2 uBarca; ${altezza}
/** Il raggio interno del vetro lungo l'asse: si chiude al fondo e si stringe verso il collo. */
float raggio(float x) { float a = clamp((-.0405 - x) / .0075, 0., 1.), b = clamp((x - .042) / .008, 0., 1.); return mix(${(R - 0.0009).toFixed(4)}, .0080, smoothstep(.026, .048, x)) * sqrt(max(0., 1. - a * a)) * sqrt(max(0., 1. - b * b)); }`;
/** `position`: lungo l'asse (0-1), di traverso (-1, 1), 1 in superficie e 0 contro il vetro. */
const verticeAcqua = `${testa}
in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vMondo, vLocale, vNorma; out float vSu;
${acqua}
void main() {
  float x = mix(-.0479, .0499, position.x), r = raggio(x), y = clamp(${RIVA.toFixed(4)} + x * uPende, -r, r), w = sqrt(max(0., r * r - y * y)); vec3 p; vSu = position.z;
  if (position.z > .5) { p = vec3(x, y, position.y * w); p.y += altezza(p.xz) * (1. - pow(abs(position.y), 6.)) * step(.0012, w); vNorma = vec3(0., 1., 0.); }
  else { float f = asin(clamp(y / max(r, 1e-5), -1., 1.)), a = mix(f, -3.14159265 - f, position.y * .5 + .5); p = vec3(x, sin(a) * r, cos(a) * r); vNorma = vec3(0., sin(a), cos(a)); }
  vLocale = p; vec4 m = modelMatrix * vec4(p, 1.); vMondo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m;
}`;
const superficie = `${testa}
in vec3 vMondo, vLocale, vNorma; in float vSu; out vec4 colore; uniform mat4 modelMatrix; uniform float uNeon, uSu;
${comune}${luci.accesa}${acqua}
float sorte(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float macchia(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sorte(i), sorte(i + vec2(1., 0.)), f.x), mix(sorte(i + vec2(0., 1.)), sorte(i + 1.), f.x), f.y); }
void main() {
  vec2 p = vLocale.xz, q = p - uBarca; vec3 fondo = vec3(.002, .040, .055), alto = vec3(.007, .165, .180), c; float e = .0004;
  // La luce verde sotto lo scafo: si allarga nell'acqua e segue il barchino.
  float neon = exp(-pow(length(max(abs(q) - vec2(.009, .002), 0.)) / .0055, 1.3)) * uNeon;
  if (vSu > .999) {
    float h = altezza(p); vec3 n = normalize(mat3(modelMatrix) * normalize(vec3(h - altezza(p + vec2(e, 0.)) - uPende * e, e, h - altezza(p + vec2(0., e)))));
    // La scia: due baffi che si aprono da poppa e la schiuma in mezzo, tanto più lunga quanto più il barchino corre.
    float dietro = -q.x - .008, lungo = mix(.006, .034, uCorsa), v = max(dietro, 0.), g = macchia(vec2(p.x * 900. + uStrada * 3.4, p.y * 1100.)), muore = smoothstep(-.001, .002, dietro) * exp(-v / lungo * 2.);
    float baffi = smoothstep(.0011, .0002, abs(abs(q.y) - .0022 - v * .26)), centro = smoothstep(.0034, .0004, abs(q.y)) * g, schiuma = clamp((baffi * .8 + centro * 1.1) * muore * (.25 + uCorsa), 0., 1.) * (.45 + .75 * g);
    // Le finestre accese si allungano sull'acqua davanti alla riva.
    float riflesso = smoothstep(.004, -.009, p.y) * smoothstep(.45, .9, macchia(vec2(p.x * 420., p.y * 90. + uT * .7))) * smoothstep(.030, .018, p.x);
    c = illumina(mix(mix(fondo, alto, clamp(.45 + h * 620., 0., 1.)), vec3(.72, .86, .86), schiuma), vMondo, n, .55 * (1. - schiuma), 70.) + vec3(.62, .33, .10) * riflesso * .42;
    c += vec3(.03, .78, .62) * neon * (.55 + 260. * max(h, 0.) + schiuma * .6);
  } else {
    float su = smoothstep(-.021, ${RIVA.toFixed(4)}, vLocale.y); c = illumina(mix(fondo, alto, su * .8), vMondo, normalize(mat3(modelMatrix) * vNorma), .16, 40.) + vec3(.02, .50, .42) * exp(-abs(q.x) / .011) * su * su * uNeon * .30;
  }
  colore = fuori(schermo(c * (1. + uSu)), 1.);
}`;
/** Il vetro: quasi niente di fronte, chiaro di taglio, con il riflesso lungo della finestra. */
const vetro = `${testa}
in vec3 vMondo, vNorma, vTinta, vLocale; out vec4 colore; uniform float uSu;
${comune}${luci.accesa}
void main() {
  vec3 n = rivolta(vNorma, vMondo), o = normalize(cameraPosition - vMondo), r = reflect(-o, n); float f = pow(1. - max(dot(n, o), 0.), 2.6), giorno = uOra.x + uOra.y * .42;
  float striscia = smoothstep(.10, .16, r.x * -.25 + r.y - .52) * smoothstep(.52, .44, r.x * -.25 + r.y - .52) * smoothstep(-.047, -.040, vLocale.x) * smoothstep(.028, .020, vLocale.x) * .07 * step(0., n.z);
  vec3 c = illumina(vec3(0.), vMondo, n, .32, 140.) + vec3(.62, .86, .80) * (f * .20 + striscia) * giorno * (1. + uSu * .3); float a = clamp(f * .26 + striscia * .5, 0., .8);
  colore = vec4(schermo(c), a);
}`;

/** Un parallelepipedo a spigoli vivi. */
function cassa(f: Forma, c: Terna, m: Terna, t: Terna) {
  for (const [z, x, y] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) for (const s of [1, -1]) {
    const n: Terna = [0, 0, 0]; n[z] = s; const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p: Terna = [...c]; p[z]! += s * m[z]!; p[x]! += a! * m[x]!; p[y]! += b! * m[y]!; return f.punto(p, n, t); });
    f.i.push(...(s > 0 ? [v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!] : [v[0]!, v[2]!, v[1]!, v[0]!, v[3]!, v[2]!]));
  }
  return f;
}
/** Un tetto o una punta: base rettangolare, cima `cima` (mezze misure, 0 per una punta). */
function falda(f: Forma, c: Terna, bx: number, bz: number, cima: number, alta: number, t: Terna) {
  const A: Terna[] = [[-bx, 0, bz], [bx, 0, bz], [bx, 0, -bz], [-bx, 0, -bz]], B: Terna[] = [[-cima, alta, 0], [cima, alta, 0], [cima, alta, 0], [-cima, alta, 0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, w = [A[i]!, A[j]!, B[j]!, B[i]!], n = i % 2 ? [i === 1 ? alta : -alta, bx - cima, 0] : [0, bz, i ? -alta : alta], l = Math.hypot(...n), v = w.map((p) => f.punto(p.map((x, k) => x + c[k]!), n.map((x) => x / l), t)); f.i.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!); }
  return f;
}
/** Una forma tornita, sdraiata: l'altezza diventa la lunghezza della bottiglia. */
const sdraia = (f: Forma) => { for (const v of [f.p, f.n]) for (let i = 0; i < v.length; i += 3) { const x = v[i]!; v[i] = v[i + 1]!; v[i + 1] = -x; } return f; };

export function bottiglia(palco: Palco, ombre: Ombre, base: Pick<Voce, 'q' | 't' | 'c' | 'f' | 'lume' | 'fine'>, suona: (nome: string, alto?: number, forte?: number) => void): Voce {
  const { gl, scena } = palco, tutta = new Transform(), barca = new Transform(); tutta.setParent(scena); barca.setParent(tutta);
  const su = { value: 0 }, luce = { value: 0 }, neon = { value: 0 }, pezzi: Mesh[] = [], metti = (f: Forma, lucido = 0.05, punta = 20, padre: Transform = tutta, s = su) => { const m = pezzo(palco, f, { lucido, punta, su: s }); m.setParent(padre); pezzi.push(m); return m; };

  // La riva: il campanile, i palazzi con le finestre accese, il pontile. Poche scatole: a questa grandezza basta il profilo.
  const pietra = tinta('#d9d2c0'), mattone = tinta('#8f4638'), rosa = tinta('#c79a86'), ocra = tinta('#c4a36a'), tegole = tinta('#7a4434'), rame = tinta('#4f7f6c'), oro = tinta('#e8b83a'), legno = tinta('#3a2a20'), accesa = tinta('#ffb545'), riva = new Forma(), finestre = new Forma(), Q = -0.0030;
  cassa(riva, [-0.006, -0.0105, -0.0125], [0.0315, 0.0076, 0.0048], tinta('#8d877b'));
  const palazzo = (x: number, l: number, h: number, t: Terna, colonne: number, piani: number, tetto = true) => {
    const z = -0.0128, p = 0.0030; cassa(riva, [x, Q + h / 2, z], [l / 2, h / 2, p], t); if (tetto) falda(riva, [x, Q + h, z], l / 2 + 0.0004, p + 0.0004, l / 2 - 0.0018, 0.0016, tegole); else for (let i = 0; i < 7; i++) cassa(riva, [x + ((i + 0.5) / 7 - 0.5) * l, Q + h + 0.0004, z + p - 0.0003], [0.0003, 0.0005, 0.0003], pietra);
    for (let j = 0; j < piani; j++) for (let i = 0; i < colonne; i++) { const spenta = (i * 7 + j * 5 + Math.round(x * 1000)) % 3 === 0; cassa(spenta ? riva : finestre, [x + ((i + 0.5) / colonne - 0.5) * l * 0.92, Q + ((j + 0.55) / piani) * h, z + p], [0.00042, (h / piani) * 0.27, 0.00012], spenta ? legno : accesa); }
  };
  palazzo(-0.0315, 0.0105, 0.0092, rosa, 5, 3); palazzo(-0.0205, 0.0105, 0.0108, ocra, 5, 3); palazzo(-0.0100, 0.0095, 0.0088, pietra, 5, 3); palazzo(0.0140, 0.0170, 0.0086, tinta('#d8b3a0'), 9, 2, false);
  const cx = 0.0010, cz = -0.0118; cassa(riva, [cx, Q + 0.0068, cz], [0.0019, 0.0068, 0.0019], mattone); cassa(riva, [cx, Q + 0.0150, cz], [0.0021, 0.0014, 0.0021], pietra); for (const i of [-1, 0, 1]) cassa(finestre, [cx + i * 0.0012, Q + 0.0151, cz + 0.0021], [0.0004, 0.0009, 0.0001], accesa); falda(riva, [cx, Q + 0.0164, cz], 0.0021, 0.0021, 0, 0.0042, rame); sfera(riva, [cx, Q + 0.0207, cz], 0.0004, oro, 1.4, 8);
  for (let i = 0; i < 9; i++) cassa(riva, [-0.034 + i * 0.0068, -0.0052, -0.0069 + (i % 2) * 0.0006], [0.00035, 0.0034, 0.00035], legno);
  metti(riva); metti(finestre, 0, 1, tutta, luce); const luna = metti(sfera(new Forma(), [0, 0, 0], 0.0022, tinta('#e9e6d2'), 1, 20), 0, 1, tutta, luce); luna.position.set(-0.0235, 0.0137, -0.0085);

  // Il barchino, prua verso il collo. Lo scafo è una formula: la pianta si stringe a prua, la chiglia sale, il pozzetto è scavato.
  const pianta = (x: number) => 1.62 * Math.sqrt(Math.max(0, 1 - Math.max(0, (x + 0.6) / 5.2) ** 2.4)), orlo = (x: number) => 1.15 + 0.030 * Math.max(0, x + 1) ** 1.7, chiglia = (x: number) => -0.75 + 0.055 * Math.max(0, x - 0.5) ** 2.0;
  const scafo: Distanza = (x, y, z) => { const largo = pianta(x) * (0.74 + 0.22 * limita((y + 0.7) / 1.8)), d = Math.max((Math.abs(z) - largo) * 0.86, (y - orlo(x)) * 0.95, (chiglia(x) + Math.abs(z) * 0.30 - y) * 0.9, -4.35 - x), v = Math.max(Math.abs(z) - largo + 0.24, 0.28 - y, -3.9 - x, x - 2.5); return Math.max(d, -v); };
  const corpo = scolpisci(scafo, [-4.8, -1.1, -2], [5, 2.9, 2], 0.135, tinta('#9fd6c6'), S), bianco = tinta('#eef0ea'), rosso = tinta('#7c2b36'), nero = tinta('#14181c'), lime = tinta('#d3ff2e');
  for (let i = 0; i < corpo.p.length; i += 3) { const x = corpo.p[i]! / S, y = corpo.p[i + 1]! / S, z = Math.abs(corpo.p[i + 2]! / S), t = y > orlo(x) - 0.13 ? bianco : y < -0.02 ? rosso : z < pianta(x) * 0.8 && y < 0.5 ? tinta('#c9b48f') : null; if (t) corpo.t.splice(i, 3, ...t); }
  metti(corpo, 0.30, 60, barca); const u = (x: number) => x * S, arredo = new Forma(), blocco = (c: Terna, m: Terna, t: Terna) => cassa(arredo, c.map(u) as Terna, m.map(u) as Terna, t);
  blocco([0.9, 0.95, 0], [0.42, 0.62, 0.55], bianco); blocco([1.05, 1.72, 0], [0.06, 0.30, 0.50], tinta('#5d7f86')); blocco([-1.0, 0.62, 0], [0.38, 0.34, 0.85], tinta('#33535a')); blocco([-1.36, 1.15, 0], [0.08, 0.36, 0.85], tinta('#33535a')); blocco([-2.75, 0.55, 0], [0.55, 0.28, 0.9], bianco); blocco([-2.2, 1.45, 1.05], [0.05, 1.0, 0.05], tinta('#b9c2c4'));
  // Il motore fuoribordo, con la fascia chiara.
  blocco([-4.75, 1.75, 0], [0.52, 0.62, 0.46], nero); blocco([-4.75, 1.55, 0], [0.54, 0.07, 0.48], lime); blocco([-4.85, 0.35, 0], [0.24, 1.0, 0.16], nero); metti(arredo, 0.18, 30, barca);
  const pilota = new Forma(); sfera(pilota, [u(-0.35), u(1.30), 0], u(0.52), nero, 1.35, 14); sfera(pilota, [u(-0.30), u(2.28), 0], u(0.36), tinta('#d9a884'), 1.05, 14); sfera(pilota, [u(-0.36), u(2.46), 0], u(0.39), lime, 0.75, 14); metti(pilota, 0.05, 20, barca);
  const fari = new Forma(); sfera(fari, [u(-2.2), u(2.55), u(1.05)], u(0.17), bianco, 1, 10); metti(fari, 0, 1, barca, luce);
  // Il filo di luce verde lungo le murate.
  const filo = new Forma(); for (const l of [1, -1]) for (let i = 0; i < 26; i++) { const x = -4.1 + i * 0.33; if (pianta(x) < 0.35) continue; const x1 = x + 0.33, a = [u(x), u(orlo(x) - 0.42), l * u(pianta(x) * 0.925 + 0.03)], b = [u(x1), u(orlo(x1) - 0.42), l * u(pianta(x1) * 0.925 + 0.03)], n = [0, 0.2, l], k = u(0.075), v = [[a, -k], [b, -k], [b, k], [a, k]].map(([p, y]) => filo.punto([(p as number[])[0]!, (p as number[])[1]! + (y as number), (p as number[])[2]!], n, tinta('#5dffd8'))); filo.i.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!); }
  metti(filo, 0, 1, barca, neon);

  // L'acqua, il tappo e il vetro, che si disegna per ultimo.
  const M = 64, N = 20, pos: number[] = [], idx: number[] = []; for (const parte of [1, 0]) { const da = pos.length / 3; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { pos.push(i / M, (j / N) * 2 - 1, parte); if (i && j) { const q = da + i * (N + 1) + j; idx.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1); } } }
  const ua = { uT: palco.vento, uStrada: { value: 0 }, uPende: { value: 0 }, uCorsa: { value: 0 }, uBarca: { value: [...BARCA] as number[] }, uNeon: { value: 0.5 }, uSu: su, uLampada: { value: LAMPADINA } };
  new Mesh(gl, { geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(pos) }, index: { data: new Uint16Array(idx) } }), program: palco.programma(superficie, ua, { vertex: verticeAcqua }), frustumCulled: false }).setParent(tutta);
  const tappo = sdraia(new Forma().tornio([[0, 0.0575], [0.0070, 0.0575], [0.0076, 0.0640], [0.0086, 0.0780], [0.0080, 0.0788], [0, 0.0788]], tinta('#b98a57'), 28)); metti(tappo, 0.03, 10);
  const forma = sdraia(new Forma().tornio([[0, -0.0485], [0.0135, -0.0492], [0.0180, -0.0512], [0.0204, -0.0502], [R, -0.0462], [R, -0.02], [R, 0.026], [0.0205, 0.0325], [0.0168, 0.0400], [0.0122, 0.0458], [0.0096, 0.0505], [0.0090, 0.0600], [0.0092, 0.0625], [0.0104, 0.0635], [0.0106, 0.0668], [0.0098, 0.0685], [0.0088, 0.0685]], [1, 1, 1], 56));
  const m = new Mesh(gl, { geometry: forma.geometria(palco), program: palco.programma(vetro, { uLampada: { value: LAMPADINA }, uSu: su }, { vertex: luci.verticeForma, trasparente: true }), frustumCulled: false, renderOrder: 4 }); m.setParent(tutta); pezzi.push(m);

  /** `inclina` è l'angolo del vetro, `onda` quello dell'acqua rispetto al mondo: in quiete è zero. */
  let inclina = 0, vi = 0, meta = 0, onda = 0, vo = 0, gas = 0, corsa = 0, alza = 0, ora = 0, presa: { y: number; braccio: number; da: number } | null = null;
  const lungo: [Terna, Terna] = [[-0.052, -R, -R], [0.079, R, R]], angoli = [[-0.052, 1], [-0.052, -1], [0.079, 0.4], [0.079, -0.4]].map(([x, k]) => { const c = Math.cos(GIRO), s = Math.sin(GIRO); return [POSTO[0] + x! * c + k! * R * s, POSTO[2] - x! * s + k! * R * c]; });
  const scatole: [Terna, Terna][] = [[[Math.min(...angoli.map((p) => p[0]!)), 0.003, Math.min(...angoli.map((p) => p[1]!))], [Math.max(...angoli.map((p) => p[0]!)), 0.003 + 2 * R, Math.max(...angoli.map((p) => p[1]!))]]];
  /** Il punto del piano della bottiglia sotto il raggio, se cade sul vetro. */
  const punto = (g: Raggio, dentro = true): Vec3 | null => { const t = (tutta.position.z - g.o.z) / g.d.z, p = new Vec3().copy(g.d).multiply(t).add(g.o); if (!dentro) return p; const q = new Vec3().copy(p).applyMatrix4(new Mat4().inverse(tutta.worldMatrix)); return t > 0 && q.x > -0.054 && q.x < 0.081 && Math.abs(q.y) < (q.x > 0.045 ? 0.013 : R + 0.002) ? p : null; };
  const voce: Voce = {
    ...base, id: 'laguna', vista: { mira: [APERTA[0] + 0.012, APERTA[1] + 0.001, APERTA[2]], angolo: 0, alto: 13 * G, largo: 0.158, alta: 0.088 }, scatole, corpi: [{ m: tutta, da: lungo[0], a: lungo[1] }], sagoma: pezzi, gesto: 2.4, spazio: 0.012,
    punta(g) { return !!g && this.q > 0.8 && !!punto(g); },
    tocca(g) { if (this.q < 0.6 || !punto(g)) return false; gas = 1; suona('acqua', 0.75, 0.7); return true; },
    prende(g) { if (this.q < 0.9) return false; const p = punto(g); if (!p) return false; const x = p.x - tutta.position.x; presa = { y: p.y, braccio: Math.sign(x || 1) * Math.max(0.028, Math.abs(x)), da: inclina }; return true; },
    muove(g) { if (!presa) return; meta = limita(presa.da + Math.atan((punto(g, false)!.y - presa.y) / presa.braccio), -26 * G, 26 * G); },
    lascia() { presa = null; meta = 0; },
    posa() {},
    /** Il collo si alza e ricade, e l'acqua ci mette un po' a calmarsi. */
    cenno(s, f) { alza = (morbida(tratto(s, 0, 0.45)) - morbida(tratto(s, 0.75, 1.15))) * 15 * G * f; if (s > 0.1 && s < 0.5) gas = Math.max(gas, 0.8 * f); },
    sempre(dt) {
      const k = morbida(limita(this.q)), h = Math.min(dt, 0.05), sera = palco.ora.value[1]!; ora += h; su.value = 0.55 * sera; luce.value = 1.6 + 5 * sera; neon.value = 1.8 + 5 * sera; if (this.q <= 0) { presa = null; meta = 0; }
      // Piccoli passi: le molle restano stabili anche se un fotogramma tarda.
      for (let i = 0; i < 4; i++) { const p = h / 4, verso = meta + alza + (presa ? 0 : 0.035 * Math.sin(ora * 0.8) * k); vi += ((verso - inclina) * 130 - vi * 17) * p; inclina += vi * p; vo += (-onda * 95 - vo * 2.6 + vi * 9) * p; onda = limita(onda + vo * p, -0.5, 0.5); }
      gas = Math.max(0, gas - h / 1.7); corsa += (Math.min(1, 0.16 + gas * 1.3) - corsa) * (1 - Math.exp(-5 * h)); ua.uStrada.value += h * misto(1.6, 13, corsa); ua.uCorsa.value = corsa; ua.uNeon.value = 0.42 + 0.5 * sera + 0.3 * corsa;
      const pende = Math.tan(limita(onda - inclina, -0.6, 0.6)); ua.uPende.value = pende;
      // A riposo il collo sale facendo perno sul fondo; in mano la bottiglia gira attorno al centro.
      const fermo = 1 - k, perno = 0.050 * Math.sin(Math.abs(inclina)) * fermo; tutta.position.set(misto(POSTO[0], APERTA[0], k), misto(POSTO[1], APERTA[1], k) + perno + 0.0012 * Math.sin(ora * 1.3) * k, misto(POSTO[2], APERTA[2], k)); tutta.quaternion.copy(per(giraY(misto(GIRO, -5 * G, k)), giraX(3 * G * k), giraZ(inclina)));
      const x = BARCA[0] + 0.0075 * (corsa - 0.16), o = ua.uStrada.value, y = RIVA + x * pende + 0.0003 * Math.sin(x * 260 - o) + 0.0003 * Math.sin(ora * 2.6); ua.uBarca.value = [x, BARCA[1]];
      barca.position.set(x, y + 0.0009 + 0.0007 * corsa, BARCA[1]); barca.quaternion.copy(per(giraZ(Math.atan(pende) + 0.03 * Math.sin(ora * 2.1) + 0.17 * (corsa - 0.16)), giraX(0.05 * Math.sin(ora * 1.7))));
      const alto = tutta.position.y - POSTO[1]; ombre.sotto(tutta.position.x + 0.012, tutta.position.z, alto + 0.002, 0.126, 0.036, GIRO * fermo, misto(0.9, 0.6, k), 0.016);
    },
  };
  voce.sempre!(0); return voce;
}
