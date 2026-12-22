/**
 * Gli shader delle carte. Le coordinate sono pixel CSS: x verso destra, y verso il basso, z verso chi guarda.
 * Sul piano z = 0 un'unità vale un pixel, così una carta si può appoggiare su un elemento della pagina.
 */
export const PROSPETTIVA = 1500;

export const vertice = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec2 a;
uniform vec2 uSchermo, uTela, uDim, uPiega;
uniform vec3 uPos;
uniform mat3 uRot;
uniform float uStrappo;
uniform float uParte;
out vec2 vUv;
out vec3 vN, vP;
void main() {
  vec2 q = a * 2.;
  vec3 p = vec3(a * uDim, uDim.y * .5 * (uPiega.x * q.x * q.x + uPiega.y * q.y * q.y));
  vec3 n = normalize(vec3(-uPiega.x * 2. * q.x * uDim.y / uDim.x, -uPiega.y * 2. * q.y, 1.));
  vUv = a + .5;
  if (uParte > .5) { // la linguetta della bustina si stacca da sinistra a destra
    float l = clamp((uStrappo * 1.35 - vUv.x) / .35, 0., 1.);
    p.y -= l * l * uDim.y * .07;
    p.z += l * uDim.y * .12;
    n = normalize(n + vec3(l * (1. - l) * 2.4, -.5 * l, 0.));
  }
  vec3 w = uRot * p + uPos;
  vN = uRot * n;
  vP = w;
  float k = 1. - w.z / ${PROSPETTIVA}.;
  gl_Position = vec4((w.xy * 2. - uSchermo) / uTela * vec2(1., -1.), 0., k); // la tela può essere più alta dello schermo, con lo stesso centro
}`;

const comuni = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vN, vP;
out vec4 colore;
uniform vec2 uSchermo, uDim;
uniform mat3 uRot;
uniform vec2 uLuce;
uniform sampler2D uFronte, uRetro, uMaschera;
float arrotondato(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 caso(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
vec3 iride(float t) { return .5 + .5 * cos(6.28318 * (t + vec3(0., .36, .68))); }
`;

export const carta = /* glsl */ `${comuni}
uniform float uMotivo, uAlfa;
void main() {
  vec2 p = (vUv - .5) * uDim;
  float d = arrotondato(p, uDim * .5, uDim.x * .055);
  float bordo = 1. - smoothstep(-fwidth(d), 0., d);
  if (bordo <= 0.) discard;

  vec3 V = normalize(vec3(uSchermo * .5, ${PROSPETTIVA}.) - vP);
  vec3 N = normalize(vN);
  float verso = dot(N, V);
  float davanti = step(0., verso);
  N *= davanti * 2. - 1.;
  vec2 uvR = vec2(1. - vUv.x, vUv.y);
  vec3 c = mix(texture(uRetro, uvR).rgb, texture(uFronte, vUv).rgb, davanti);
  float m = mix(.1, texture(uMaschera, vUv).r, davanti);

  vec3 L = normalize(vec3(uLuce, 620.) - vP);
  vec3 H = normalize(L + V);
  vec2 h = vec2(dot(H, uRot[0]), dot(H, uRot[1]));

  // La lamina: l'iride scorre con l'inclinazione, il disegno cambia da carta a carta.
  float t = h.x * 1.9 + h.y * 1.3;
  vec2 u = vUv * vec2(1., 1.396);
  if (uMotivo < .5) t += length(u - vec2(.5, .74)) * 1.1;                       // raggiera
  else if (uMotivo < 1.5) t += (u.x * .8 + u.y) * .9;                           // diagonale
  else if (uMotivo < 2.5) t += abs(fract(length(u - vec2(.5, .65)) * 7.) - .5) * .35; // anelli
  else if (uMotivo < 3.5) t += floor((u.x + u.y) * 9.) * .11;                   // fasce
  else t += (abs(u.x - .5) + abs(u.y - .7)) * 1.2;                              // rombi
  vec3 arco = iride(t);
  float fascia = .35 + .65 * exp(-pow((h.x * 1.4 + h.y + (vUv.x - vUv.y) * .32) * 2.6, 2.));
  c = mix(c, c * (arco * 1.2 + .34), m * .6 * fascia);
  c += m * arco * fascia * .16;

  // Brillantini: ogni granello ha la sua inclinazione e si accende solo quando la luce la incontra.
  vec2 g = vUv * vec2(54., 75.);
  vec2 id = floor(g), r = caso(id), f = fract(g) - .5 - (r.yx - .5) * .5;
  float grano = exp(-dot(h - (r - .5) * .7, h - (r - .5) * .7) * 420.);
  float punta = max(0., 1. - length(f) * 3.4) + max(0., 1. - abs(f.x) * 16.) * max(0., 1. - abs(f.y) * 2.6) * .8;
  c += m * grano * punta * 1.5;

  // Vernice lucida su tutta la carta.
  float luc = pow(max(dot(N, H), 0.), 90.);
  c += luc * .2;
  c *= .88 + .16 * max(dot(N, L), 0.);
  float taglio = smoothstep(-uDim.x * .011, 0., d);
  c = mix(c, c * .82, taglio * .7);
  colore = vec4(c, 1.) * bordo * uAlfa;
}`;

export const ombra = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 colore;
uniform vec2 uDim, uCarta;
uniform float uSfoca, uAlfa;
float arrotondato(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  float d = arrotondato((vUv - .5) * uDim, uCarta * .5, min(uCarta.x, uCarta.y) * .06 + uSfoca * .5);
  float a = 1. - smoothstep(-uSfoca, uSfoca, d);
  colore = vec4(0., .02, .015, 1.) * a * a * uAlfa;
}`;

export const bustina = /* glsl */ `${comuni}
uniform float uParte, uStrappo;
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(caso(i).x, caso(i + vec2(1., 0.)).x, f.x), mix(caso(i + vec2(0., 1.)).x, caso(i + vec2(1., 1.)).x, f.x), f.y); }
float pieghe(vec2 p) { return rumore(p * vec2(4., 2.6)) * .7 + rumore(p * vec2(9., 6.) + 7.) * .26 + rumore(p * 21.) * .04; }
void main() {
  float dente = abs(fract(vUv.x * 34.) - .5) * .012;
  float taglio = .124 + (rumore(vec2(vUv.x * 26., 3.)) - .5) * .014;
  float a = smoothstep(0., .0016, vUv.y - dente) * smoothstep(0., .0016, 1. - dente - vUv.y);
  a *= uParte > .5 ? 1. - smoothstep(-.001, .001, vUv.y - taglio) : smoothstep(-.001, .001, vUv.y - taglio);
  if (a <= 0.) discard;
  vec3 V = normalize(vec3(uSchermo * .5, ${PROSPETTIVA}.) - vP);
  float e = .012, q = pieghe(vUv);
  vec2 dq = vec2(pieghe(vUv + vec2(e, 0.)) - q, pieghe(vUv + vec2(0., e)) - q) / e;
  float pancia = sin(vUv.x * 3.1416);
  vec3 n = normalize(vec3(-dq * .05 + vec2((vUv.x - .5) * .9, 0.), 1.));
  vec3 N = normalize(uRot * n + (vN - uRot[2]));
  vec3 L = normalize(vec3(uLuce, 620.) - vP);
  vec3 H = normalize(L + V);
  float m = texture(uMaschera, vUv).r;
  vec3 c = texture(uFronte, vUv).rgb;
  float rifl = smoothstep(.2, 1., .5 + .5 * sin(dot(N.xy, vec2(5.2, 3.4)) + vUv.y * 5.));
  c *= .72 + .42 * rifl;
  c = mix(c, c * (iride(dot(N.xy, vec2(1.7, 1.1)) + vUv.y) * .9 + .5), .1 + m * .3);
  c += pow(max(dot(N, H), 0.), 60.) * .4;
  c *= .82 + .18 * pancia;
  c = mix(c, vec3(1.), (1. - smoothstep(0., .007, abs(vUv.y - taglio))) * step(.001, uStrappo) * .85);
  colore = vec4(c, 1.) * a;
}`;
