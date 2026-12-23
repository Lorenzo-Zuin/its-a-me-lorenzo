/**
 * Gli ombreggiatori degli oggetti costruiti nella pagina, senza Blender: qui la luce si calcola dal vivo, con le stesse due sorgenti della
 * cottura. Il sole entra dalla finestra a sinistra, la lampada è un punto dentro il globo.
 */
import { comune, testa } from '@/scrivania/ombreggiatori';

const SOLE = 'normalize(vec3(-2.2, 2.3, 1.))';

/** `n`: la normale, `o`: verso chi guarda, `lucido`: quanto riflette. La tinta è luce, non colore di pagina. */
export const accesa = `
uniform vec3 uLampada, cameraPosition;
vec3 illumina(vec3 tinta, vec3 m, vec3 n, float lucido, float punta) {
  vec3 o = normalize(cameraPosition - m), sole = ${SOLE}, l = uLampada - m; float d = length(l); l /= d;
  float g = .30 + .13 * n.y + .80 * max(dot(n, sole), 0.), k = min(.30 / (d * d + .10), 1.9), s = max(dot(n, l) * .86 + .14, 0.) * k;
  vec3 c = tinta * (g * uOra.x * vec3(1., .985, .95) + (vec3(.15, .17, .22) * (.8 + .2 * n.y) + s * vec3(1.05, .82, .56)) * uOra.y);
  float r = pow(max(dot(n, normalize(sole + o)), 0.), punta), q = pow(max(dot(n, normalize(l + o)), 0.), punta), f = pow(1. - max(dot(n, o), 0.), 4.);
  return c + lucido * ((r * .9 + f * .22) * uOra.x + (q * k * vec3(1., .8, .55) + f * .08) * uOra.y);
}
/** La normale dalla parte di chi guarda: vetro e foglie si vedono dai due lati. */
vec3 rivolta(vec3 n, vec3 m) { n = normalize(n); return dot(n, cameraPosition - m) < 0. ? -n : n; }`;

export const verticeForma = `${testa}
in vec3 position, normal, tinta; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vMondo, vNorma, vTinta, vLocale;
void main() { vLocale = position; vTinta = tinta; vNorma = mat3(modelMatrix) * normal; vec4 m = modelMatrix * vec4(position, 1.); vMondo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;
export const forma = `${testa}
in vec3 vMondo, vNorma, vTinta, vLocale; out vec4 colore; uniform float uLucido, uPunta, uSu;
${comune}${accesa}
void main() { colore = fuori(schermo(illumina(vTinta, vMondo, rivolta(vNorma, vMondo), uLucido, uPunta) * (1. + uSu)), 1.); }`;

/** Il dado: avorio, spigoli tondi già nella forma, punti scavati disegnati dalla posizione. Facce opposte: la somma è sette. */
export const dado = `${testa}
in vec3 vMondo, vNorma, vTinta, vLocale; out vec4 colore; uniform float uMezzo, uSu;
${comune}${accesa}
float punto(vec2 p, vec2 c) { return length(p - c); }
float punti(vec2 p, int n) {
  float d = 9., k = .50; bool dispari = n == 1 || n == 3 || n == 5;
  if (dispari) d = min(d, punto(p, vec2(0.)));
  if (n >= 2) d = min(d, min(punto(p, vec2(k)), punto(p, vec2(-k))));
  if (n >= 4) d = min(d, min(punto(p, vec2(k, -k)), punto(p, vec2(-k, k))));
  if (n == 6) d = min(d, min(punto(p, vec2(k, 0.)), punto(p, vec2(-k, 0.))));
  return d;
}
void main() {
  vec3 a = abs(vLocale), q = vLocale / uMezzo; vec2 p; int n;
  if (a.y >= a.x && a.y >= a.z) { p = q.xz; n = q.y > 0. ? 1 : 6; } else if (a.x >= a.z) { p = q.yz; n = q.x > 0. ? 2 : 5; } else { p = q.xy; n = q.z > 0. ? 3 : 4; }
  float d = punti(p, n), w = fwidth(d) + .01, foro = 1. - smoothstep(.185 - w, .185 + w, d), orlo = smoothstep(.24, .19, d) * (1. - foro);
  vec3 c = illumina(mix(vec3(.80, .80, .77), vec3(.018, .03, .06), foro) * (1. - .16 * orlo), vMondo, normalize(vNorma), .30 * (1. - foro), 60.);
  colore = fuori(schermo(c * (1. + uSu)), 1.);
}`;

/** Le particelle: fumo, gocce, scintille, polvere di vetro. `dati`: grandezza in metri, trasparenza, quanto brillano da sole. */
export const verticeGrani = `${testa}
in vec3 position, tinta, dati; uniform mat4 viewMatrix, projectionMatrix; uniform float uPixel; out vec3 vTinta; out vec2 vDati;
void main() { vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(1., dati.x * uPixel / -v.z); vTinta = tinta; vDati = dati.yz; }`;
export const grani = `${testa}
in vec3 vTinta; in vec2 vDati; out vec4 colore;
${comune}
void main() {
  float r = length(gl_PointCoord - .5) * 2., a = vDati.x * (vDati.y > .5 ? exp(-r * r * 3.5) * step(r, 1.) : smoothstep(1., .15, r));
  float luce = uOra.x * .95 + uOra.y * .42; vec3 c = vDati.y > .5 ? vTinta : schermo(lineare(vTinta) * luce);
  colore = vec4(c * a, vDati.y > .5 ? a * .25 : a);
}`;

/** La fiamma del motore, su un riquadro: `vUv.y` va dall'ugello alla punta. */
export const fiamma = `${testa}
in vec2 vUv; out vec4 colore; uniform float uTempo, uForza;
float caso(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float onda(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  float y = vUv.y / max(uForza, .05), x = (vUv.x - .5) * 2.; x += (onda(vec2(vUv.y * 9. - uTempo * 14., 2.)) - .5) * .5 * y;
  float largo = .34 * (1. - .72 * y) + .05, d = abs(x) / largo, n = onda(vec2(x * 6., vUv.y * 12. - uTempo * 18.));
  float corpo = smoothstep(1., .25, d + (n - .5) * .5 * y) * smoothstep(1., .55, y + (n - .5) * .35), cuore = smoothstep(.75, 0., d) * smoothstep(.75, 0., y);
  // I dischi chiari nel getto, come nei motori veri.
  float dischi = .35 * cuore * pow(.5 + .5 * cos(y * 26.), 4.);
  vec3 c = mix(vec3(1., .36, .10), vec3(1., .84, .52), cuore) * corpo + vec3(1.) * (cuore * .55 + dischi); float a = clamp(corpo, 0., 1.);
  colore = vec4(c * a, a * .55);
}`;
/** La luce che la fiamma fa sul muro e sul piano: si somma. */
export const bagliore = `${testa}
in vec2 vUv; out vec4 colore; uniform vec3 uTinta; uniform float uForza;
void main() { float r = length(vUv - .5) * 2.; float a = pow(max(1. - r, 0.), 2.2) * uForza; colore = vec4(uTinta * a, 0.); }`;
