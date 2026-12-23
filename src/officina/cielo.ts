/**
 * Il cielo che compare sul muro quando la lampada è rotta. È quello vero: 1860 stelle del catalogo Hipparcos, i pianeti e la luna, dove
 * stanno sopra casa di Lorenzo in questo momento (o alle dieci di stasera, se fuori è giorno). Si guarda verso sud, in proiezione
 * stereografica: vicino al centro le costellazioni hanno la loro forma.
 * Il file delle stelle e questo programma vengono caricati alle prime crepe del vetro.
 */
import { Geometry, Mesh, type Palco, type Program } from '@/scrivania/palco';
import { prendi } from '@/scrivania/geometria';
import { limita, liscia, misto, tratto } from '@/scrivania/moto';
import { comune, testa } from '@/scrivania/ombreggiatori';
import { dice, regione } from '@/testi/lingua';
import * as astri from './astri';

const t_ = dice(document.documentElement.lang), G = Math.PI / 180;
/** Dove sta il centro della veduta sul muro, a che altezza guarda e quanti metri vale un'unità della proiezione. */
const CX = 0, CY = 0.36, ALTO = 40 * G, SCALA = 0.84, MURO = -0.4688;

const verticeStelle = `${testa}
in vec3 position; in vec4 dati; in vec3 tinta; uniform mat4 viewMatrix, projectionMatrix; uniform float uPixel, uT; out vec3 vTinta; out float vForza;
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_PointSize = max(1.6, dati.x * uPixel / gl_Position.w); vTinta = tinta;
  // Lo scintillio è dell'aria: più una stella è bassa, più trema.
  float trema = .10 + .32 * dati.z; vForza = dati.y * (1. - trema * (.5 + .5 * sin(uT * (3.1 + fract(dati.w * 7.3) * 4.) + dati.w * 40.)));
}`;
const stelle = `${testa}
in vec3 vTinta; in float vForza; out vec4 colore; uniform float uForza;
void main() { float r = length(gl_PointCoord - .5) * 2., a = (exp(-r * r * 9.) + .30 * exp(-r * 3.2)) * step(r, 1.) * vForza * uForza; colore = vec4(vTinta * a, a * .3); }`;
const verticeLinee = `${testa}
in vec3 position; in vec2 quale; uniform mat4 viewMatrix, projectionMatrix; out vec2 vQuale;
void main() { vQuale = quale; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const linee = `${testa}
in vec2 vQuale; out vec4 colore; uniform float uScelta, uTempo, uForza;
void main() { float sua = step(abs(vQuale.x - uScelta), .5), a = uForza * (.07 + sua * .72 * smoothstep(vQuale.y, vQuale.y + .06, uTempo)); colore = vec4(vec3(.62, .86, 1.) * a, a * .4); }`;
/** Il fondo del cielo: più chiaro verso l'orizzonte, con la Via Lattea al suo posto. uGalassia: i suoi assi, visti da qui. */
const fondo = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore; uniform float uForza; uniform vec3 uCentro, uDestra, uSu, uPolo, uNucleo; uniform vec4 uPosa;
${comune}
float caso(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float nube(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 p = (vMondo.xy - uPosa.xy) / uPosa.z; float r = length(p), c = 2. * atan(r * .5); vec3 d = uCentro * cos(c) + (r > 1e-4 ? (uDestra * p.x + uSu * p.y) / r * sin(c) : vec3(0.));
  float b = asin(clamp(dot(d, uPolo), -1., 1.)), l = atan(dot(d, cross(uPolo, uNucleo)), dot(d, uNucleo)); vec2 q = vec2(l * 3., b * 9.);
  float grumi = nube(q * 1.7) * .5 + nube(q * 4.1 + 7.) * .3 + nube(q * 9.3 + 3.) * .2, scuro = smoothstep(.45, .75, nube(q * 2.3 + 20.) * .6 + nube(q * 6. + 11.) * .4) * exp(-b * b * 160.);
  float via = exp(-b * b * 26.) * (.35 + .9 * grumi) * (1. - .75 * scuro) * (.55 + .75 * exp(-l * l * .7));
  vec3 cielo = mix(vec3(.030, .068, .135), vec3(.010, .024, .058), smoothstep(0., .75, d.z)) + vec3(.105, .125, .17) * via;
  colore = fuori(cielo, uForza);
}`;
const lunaFondo = `${testa}
in vec2 vUv; out vec4 colore; uniform float uForza, uLuce, uVerso;
${comune}
float caso(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float nube(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec2 p = (vUv - .5) * vec2(2., -2.) / .42; float r = length(p); vec3 c = vec3(0.); float a = 0., alone = exp(-r * 1.5) * .34 * uLuce;
  if (r < 1.) { float x = p.x * uVerso, bordo = -(2. * uLuce - 1.) * sqrt(max(1. - p.y * p.y, 0.)), chiaro = smoothstep(-.06, .06, x - bordo), mari = smoothstep(.4, .75, nube(p * 1.9 + 4.) * .7 + nube(p * 5.) * .3); c = vec3(.97, .95, .88) * (1. - .28 * mari) * mix(.05, 1., chiaro); a = smoothstep(1., .96, r); }
  colore = vec4(c * a + vec3(.75, .85, 1.) * alone * (1. - a), max(a, alone * .3)) * uForza;
}`;

interface Nome { x: number; y: number; testo: string; tratti: [number, number, number, number][]; i: number }
/** Il colore di una stella dal suo indice B-V: azzurra se calda, arancio se fredda. */
const colore = (bv: number) => { const k = limita((bv + 0.2) / 1.9); return [misto(0.72, 1, limita(k * 2.2)), misto(0.84, 0.76, limita((k - 0.35) * 1.4)) + 0.1 * Math.sin(limita(k * 2) * Math.PI) * 0.5, misto(1, 0.52, limita((k - 0.12) * 1.15))] as const; };
const NOMI: Record<string, string> = { mercurio: t_('Mercurio', 'Mercury'), venere: t_('Venere', 'Venus'), marte: t_('Marte', 'Mars'), giove: t_('Giove', 'Jupiter'), saturno: t_('Saturno', 'Saturn') };
const LUCI: Record<string, [grande: number, tinta: number[]]> = { mercurio: [0.017, [0.9, 0.85, 0.8]], venere: [0.034, [1, 0.98, 0.9]], marte: [0.021, [1, 0.55, 0.36]], giove: [0.03, [1, 0.93, 0.8]], saturno: [0.022, [1, 0.88, 0.64]] };

export class Cielo {
  private pezzi: Mesh[] = []; private u: Record<string, Program['uniforms']> = {}; private nomi: Nome[] = []; private fermi: Nome[] = []; private scelta = -1; private tempo = 0; private attesa = 1.6; private turno = 0;
  private scritta = document.querySelector<HTMLElement>('.astro')!; private forza = 0;
  readonly quando = astri.momento(new Date());
  constructor(private palco: Palco) {}

  /** Da azimut e altezza a un punto del muro, o niente se è alle spalle o sotto l'orizzonte. */
  private sulMuro({ az, alt }: astri.Cielo): [number, number] | null {
    if (alt < 0) return null; const a = (az - 180) * G, h = alt * G, k = Math.sin(ALTO) * Math.sin(h) + Math.cos(ALTO) * Math.cos(h) * Math.cos(a); if (k < 0.05) return null;
    const q = 2 / (1 + k); return [CX + SCALA * q * Math.cos(h) * Math.sin(a), CY + SCALA * q * (Math.cos(ALTO) * Math.sin(h) - Math.sin(ALTO) * Math.cos(h) * Math.cos(a))];
  }

  async carica() {
    const { palco, quando: { quando: ora } } = this, { gl } = palco, dati = await (await prendi('/scrivania/stelle.json')).json() as { stelle: number[]; costellazioni: { nomi: [string, string]; linee: number[][] }[] };
    const tempo = astri.siderale(ora), pos: number[] = [], altri: number[] = [], tinte: number[] = [], dove = (p: astri.Punto) => { const o = astri.orizzonte(p, tempo), m = this.sulMuro(o); return m && Math.abs(m[0]) < 1.6 && m[1] < 1.4 ? { m, alt: o.alt } : null; };
    const metti = (p: { m: [number, number]; alt: number }, grande: number, forte: number, tinta: ArrayLike<number>) => { pos.push(p.m[0], p.m[1], MURO); altri.push(grande, forte, 1 - liscia(limita(p.alt / 45)), pos.length % 97); tinte.push(tinta[0]!, tinta[1]!, tinta[2]!); };
    for (let i = 0; i < dati.stelle.length; i += 4) {
      const [ar, dec, mag, bv] = dati.stelle.slice(i, i + 4).map((x) => x / 100) as [number, number, number, number], p = dove({ ar, dec }); if (!p) continue;
      const luce = 10 ** (-0.4 * (mag - 1)); metti(p, 0.0075 + 0.0125 * luce ** 0.36, limita(0.35 + 0.7 * luce ** 0.32), colore(bv));
    }
    for (const n of astri.PIANETI) { const p = dove(astri.pianeta(n, ora)); if (!p) continue; metti(p, LUCI[n]![0], 1, LUCI[n]![1]); this.fermi.push({ x: p.m[0], y: p.m[1], testo: NOMI[n]!, tratti: [], i: -2 }); }
    const u = { uForza: { value: 0 } }, aggiungi = (m: Mesh, chi: string) => { m.setParent(palco.scena); m.visible = false; this.pezzi.push(m); this.u[chi] = m.program.uniforms; };
    // Gli assi: est a sinistra, ovest a destra, come li vede chi guarda verso sud.
    const asse = (p: astri.Punto) => { const { az, alt } = astri.orizzonte(p, tempo); return [Math.cos(alt * G) * Math.sin(az * G), Math.cos(alt * G) * Math.cos(az * G), Math.sin(alt * G)]; };
    const sfondo = palco.piano(palco.programma(fondo, { uForza: u.uForza, uCentro: { value: [0, -Math.cos(ALTO), Math.sin(ALTO)] }, uDestra: { value: [-1, 0, 0] }, uSu: { value: [0, Math.sin(ALTO), Math.cos(ALTO)] }, uPolo: { value: asse({ ar: 192.859, dec: 27.128 }) }, uNucleo: { value: asse({ ar: 266.405, dec: -28.936 }) }, uPosa: { value: [CX, CY, SCALA, 0] } }, { trasparente: true }), 3.6, 2.4, palco.scena, -3);
    sfondo.rotation.x = Math.PI / 2; sfondo.position.set(0, 0.9, -0.4694); sfondo.visible = false; this.pezzi.push(sfondo);
    aggiungi(new Mesh(gl, { mode: gl.POINTS, geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(pos) }, dati: { size: 4, data: new Float32Array(altri) }, tinta: { size: 3, data: new Float32Array(tinte) } }), program: palco.programma(stelle, { uForza: u.uForza, uT: palco.vento, uPixel: { value: 1 } }, { vertex: verticeStelle, trasparente: true }), frustumCulled: false, renderOrder: -1 }), 'stelle');

    const lp: number[] = [], lq: number[] = [];
    dati.costellazioni.forEach(({ nomi, linee: fili }, i) => {
      const tratti: Nome['tratti'] = []; let interi = 0, tutti = 0;
      for (const f of fili) { let prima: [number, number] | null = null; for (let k = 0; k < f.length; k += 2) { const p = dove({ ar: f[k]! / 100, dec: f[k + 1]! / 100 })?.m ?? null; tutti++; if (p) interi++; if (p && prima) tratti.push([...prima, ...p]); prima = p; } }
      if (!tratti.length) return; const n = tratti.length; tratti.forEach((s, k) => { lp.push(s[0], s[1], MURO, s[2], s[3], MURO); lq.push(i, (k / n) * 0.94, i, ((k + 1) / n) * 0.94); });
      const x = tratti.flatMap((s) => [s[0], s[2]]), y = tratti.flatMap((s) => [s[1], s[3]]), cx = (Math.min(...x) + Math.max(...x)) / 2;
      if (interi / tutti > 0.75) this.nomi.push({ x: cx, y: Math.min(...y), testo: t_(...nomi), tratti, i });
    });
    aggiungi(new Mesh(gl, { mode: gl.LINES, geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(lp) }, quale: { size: 2, data: new Float32Array(lq) } }), program: palco.programma(linee, { uForza: u.uForza, uScelta: { value: -1 }, uTempo: { value: 0 } }, { vertex: verticeLinee, trasparente: true }), frustumCulled: false, renderOrder: -2 }), 'linee');
    const l = astri.luna(ora), p = dove(l);
    if (p) { const m = palco.piano(palco.programma(lunaFondo, { uForza: u.uForza, uLuce: { value: l.luce }, uVerso: { value: l.cresce ? 1 : -1 } }, { trasparente: true }), 0.15, 0.15, palco.scena, 0); m.rotation.x = Math.PI / 2; m.position.set(p.m[0], p.m[1], MURO + 0.0004); m.visible = false; this.pezzi.push(m); this.fermi.push({ x: p.m[0], y: p.m[1] - 0.03, testo: t_('Luna', 'Moon'), tratti: [], i: -2 }); }
    this.u.comune = u as never;
  }
  /** Che cielo è: una riga per chi guarda. */
  get descrizione() {
    const { quando, adesso } = this.quando, ore = quando.toLocaleTimeString(regione(document.documentElement.lang), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
    return adesso ? t_('Senza la lampada si vede il cielo. È quello di adesso, sopra casa mia, verso sud.', 'Without the lamp you can see the sky. It is the real one, right now, above my home, facing south.') : t_(`Senza la lampada si vede il cielo. È quello di stasera alle ${ore}, sopra casa mia, verso sud.`, `Without the lamp you can see the sky. It is tonight’s, at ${ore}, above my home, facing south.`);
  }

  /** `meta`: quanto si deve vedere (0-1). `punta`: il puntatore sul muro. `visto`: la parte di muro che sta sullo schermo. */
  passo(dt: number, meta: number, punta: [number, number] | null, visto: (x: number, y: number) => [number, number] | null, l: number, a: number) {
    if (!this.pezzi.length) return; this.forza += limita(meta - this.forza, -dt / 0.5, dt / 2.4); const f = liscia(this.forza), acceso = f > 0.002;
    for (const p of this.pezzi) p.visible = acceso; if (!acceso) { this.scritta.classList.remove('su'); this.scelta = -1; this.attesa = 1.6; return; }
    (this.u.comune as unknown as { uForza: { value: number } }).uForza.value = f; const { renderer, camera } = this.palco; this.u.stelle!.uPixel!.value = camera.projectionMatrix[5]! * renderer.height * renderer.dpr * 0.5;
    // Il puntatore sceglie la costellazione più vicina; se non c'è, se ne disegna una ogni tanto, fra quelle in vista.
    const lontana = (n: Nome, [x, y]: [number, number]) => (n.tratti.length ? Math.min(...n.tratti.map(([a, b, c, d]) => { const k = limita(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 + 1e-9)); return Math.hypot(x - a - (c - a) * k, y - b - (d - b) * k); })) : Math.hypot(n.x - x, n.y - y) * 0.6);
    const tutti = [...this.fermi, ...this.nomi]; let nuova = this.scelta; const vedo = (n: Nome) => { const p = visto(n.x, n.y); return !!p && p[0] > 70 && p[0] < l - 70 && p[1] > 60 && p[1] < a * 0.62; };
    const vicina = punta ? tutti.map((n, i) => ({ i, d: lontana(n, punta) })).sort((p, q) => p.d - q.d)[0] : undefined;
    if (vicina && vicina.d < 0.05) nuova = vicina.i;
    else if (this.forza > 0.9 && (this.attesa -= dt) < 0) { for (let k = 0; k < tutti.length; k++) { const i = ++this.turno % tutti.length; if (vedo(tutti[i]!)) { nuova = i; break; } } this.attesa = 4.2; }
    if (nuova !== this.scelta) { this.scelta = nuova; this.tempo = 0; this.attesa = 4.2; }
    this.tempo += dt; const n = tutti[this.scelta], u = this.u.linee!; u.uScelta!.value = n?.i ?? -1; u.uTempo!.value = liscia(tratto(this.tempo, 0, 1.1)) * 1.02;
    const p = n && visto(n.x, n.y); this.scritta.classList.toggle('su', !!p && f > 0.6 && this.tempo > 0.25); if (p) { if (this.scritta.textContent !== n!.testo) this.scritta.textContent = n!.testo; this.scritta.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, 0.6rem)`; }
  }
}
