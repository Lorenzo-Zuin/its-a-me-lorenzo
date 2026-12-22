/**
 * I programmi della scheda grafica. La luce è già calcolata: gli oggetti la leggono da un'immagine, il piano la moltiplica
 * per la venatura del legno. `uOra` dice quanto è accesa la luce del giorno (x) e quanto quella della sera (y).
 */
const testa = `#version 300 es
precision highp float;`;

const comune = `
uniform vec2 uOra;
vec3 lineare(vec3 c) { return pow(c, vec3(2.2)); }
vec3 schermo(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
float grana(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
vec4 fuori(vec3 c, float a) { return vec4((c + grana(gl_FragCoord.xy) / 255.) * a, a); }`;

export const vertice = `${testa}
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec2 vUv; out vec3 vMondo;
void main() { vUv = uv; vec4 m = modelMatrix * vec4(position, 1.); vMondo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;

/** Come `vertice`, ma i coni delle casse escono con la musica. uCono: centro x, y, z e raggio dei due coni. */
export const verticeConi = `${testa}
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uCono[2]; uniform vec3 uAvanti; uniform float uSpinta;
out vec2 vUv; out vec3 vMondo;
void main() {
  vec3 p = position;
  for (int i = 0; i < 2; i++) { float d = distance(p, uCono[i].xyz) / uCono[i].w; if (d < 1.) p += uAvanti * uSpinta * (1. - d * d); }
  vUv = uv; vMondo = p; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
}`;

/** Oggetti con la luce già dentro l'immagine. La scatola schiarisce l'oggetto indicato. */
export const oggetto = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera; uniform vec3 uDa, uA; uniform float uScatola, uForza;
${comune}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  vec3 d = step(uDa, vMondo) * step(vMondo, uA);
  c *= uForza * (1. + uScatola * d.x * d.y * d.z);
  c += .012 * uScatola * d.x * d.y * d.z;
  colore = fuori(schermo(c), 1.);
}`;

/** Il piano di legno e il tappetino: venatura per luce, poi la curva di Blender. Le zone tolgono l'ombra degli oggetti che si alzano. */
export const banco = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform sampler2D uLegno, uLuceGiorno, uLuceSera, uOmbre, uCurva; uniform vec4 uZone[6]; uniform float uZona[6]; uniform float uTappeto, uMassima;
${comune}
vec3 curva(vec3 c) {
  vec3 s = clamp((log2(max(c, vec3(.0009765625))) + 10.) / 14., 0., 1.) * 31.;
  float f = floor(s.b), r = s.b - f; vec2 q = vec2((s.r + .5) / 1024., (s.g + .5) / 32.);
  return mix(texture(uCurva, q + vec2(f / 32., 0.)).rgb, texture(uCurva, q + vec2(min(f + 1., 31.) / 32., 0.)).rgb, r);
}
float caso(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 fondo;
  if (uTappeto > .5) {
    vec2 f = vMondo.xz * 900.; float n = mix(caso(f), caso(f * .5 + 7.), .5), lontano = clamp(fwidth(f.x) * .6, 0., 1.);
    fondo = vec3(.080, .0971, .1086) * mix(.72 + .56 * n, 1., lontano);
  } else { vec2 q = vec2(vMondo.z - .1 + vMondo.y, -vMondo.x) / .95; fondo = mix(lineare(texture(uLegno, q).rgb), lineare(textureLod(uLegno, q, 7.).rgb), .32); }
  vec3 g = texture(uLuceGiorno, vUv).rgb, s = texture(uLuceSera, vUv).rgb; vec2 o = texture(uOmbre, vUv).rg; float k = 1.;
  for (int i = 0; i < 6; i++) { vec2 d = step(uZone[i].xy, vMondo.xz) * step(vMondo.xz, uZone[i].zw); k = mix(k, uZona[i], d.x * d.y); }
  vec2 om = mix(vec2(1.), min(o * 1.25, 1.), k);
  vec3 luce = g * g * uMassima * om.x * uOra.x + s * s * uMassima * om.y * uOra.y;
  colore = fuori(curva(fondo * luce), 1.);
}`;

/** Il muro, con il nome dipinto sopra: la vernice prende la stessa luce del muro. */
export const muro = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera, uNome; uniform vec4 uRiquadro; uniform float uVernice;
${comune}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  vec2 q = vec2(vMondo.x - uRiquadro.x, uRiquadro.y - vMondo.y) / uRiquadro.zw;
  float dentro = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.), v = texture(uNome, q).a * dentro * uVernice;
  float l = c.g * .8 + c.r * .1 + c.b * .1;
  vec3 vernice = vec3(.93, .95, .87) * (l * 14. / (1. + l * 9.5) + .03);
  colore = fuori(schermo(mix(c, vernice, v)), 1.);
}`;

/** Uno schermo acceso, con gli angoli tondi. uCampo: da dove parte e quanto prende dell'immagine. uOnda: centro, tempo, forza. */
export const schermo = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uImmagine; uniform vec4 uCampo, uOnda; uniform vec2 uMisura; uniform float uRaggio, uAcceso, uLuce;
${comune}
void main() {
  vec2 p = (vUv - .5) * uMisura, d = abs(p) - uMisura * .5 + uRaggio;
  float bordo = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRaggio, a = 1. - smoothstep(-fwidth(bordo), 0., bordo);
  vec2 v = p - (uOnda.xy - .5) * uMisura; float r = length(v), o = uOnda.w * sin((r - uOnda.z) * 420.) * exp(-pow((r - uOnda.z) * 90., 2.));
  vec2 uv = vUv + (r > 1e-5 ? v / r : vec2(0.)) * o * .012;
  vec3 c = texture(uImmagine, uCampo.xy + uv * uCampo.zw).rgb;
  colore = fuori(c * uLuce * (1. + o * .5), a * uAcceso);
}`;

/**
 * Un foglio su cui la penna scrive. Nell'immagine il verde è il testo stampato, il rosso è il momento in cui passa la penna,
 * il blu la quantità di inchiostro: così il tratto cresce senza ridisegnare l'immagine.
 */
export const foglio = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uSegni; uniform float uTempo, uInchiostro, uCarta; uniform vec3 uPenna, uTinta; uniform vec4 uCampo; uniform vec2 uPiega;
${comune}
void main() {
  vec4 s = texture(uSegni, uCampo.xy + vUv * uCampo.zw);
  float quando = s.b > .02 ? s.r / s.b : 0., scritto = s.b * (1. - smoothstep(uTempo - .012, uTempo, quando)) * uInchiostro, stampa = s.g;
  vec3 c = vec3(.94, .93, .89);
  float ombra = 1. - uPiega.x * exp(-(uPiega.y > .5 ? vUv.x : 1. - vUv.x) * 9.);
  c = mix(c, vec3(.13, .14, .15), stampa); c = mix(c, uPenna, scritto);
  float a = mix(max(stampa, scritto), 1., uCarta);
  colore = fuori(c * uTinta * ombra, a);
}`;

/** Una carta: angoli tondi, una faccia per lato. */
export const carta = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uFronte, uRetro; uniform vec4 uCampo; uniform vec3 uTinta; uniform float uAlfa;
${comune}
void main() {
  vec2 m = vec2(.063, .088), p = (vUv - .5) * m, d = abs(p) - m * .5 + .0034;
  float b = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .0034, a = 1. - smoothstep(-fwidth(b), 0., b);
  vec3 c = gl_FrontFacing ? texture(uFronte, uCampo.xy + vUv * uCampo.zw).rgb : texture(uRetro, vec2(1. - vUv.x, vUv.y)).rgb;
  colore = fuori(c * uTinta, a * uAlfa);
}`;

/** L'ombra morbida sotto ciò che si alza. */
export const ombra = `${testa}
in vec2 vUv; out vec4 colore;
uniform vec2 uMezzo; uniform float uSfuma, uForza, uRaggio;
void main() {
  vec2 t = uMezzo + uSfuma, p = (vUv - .5) * 2. * t, d = abs(p) - uMezzo + uRaggio;
  float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRaggio, a = 1. - smoothstep(-uSfuma, uSfuma, s);
  colore = vec4(0., 0., 0., a * uForza);
}`;

/** L'anello che si allarga dove la bacchetta colpisce. */
export const anello = `${testa}
in vec2 vUv; out vec4 colore;
uniform float uTempo, uForza;
void main() { float r = length(vUv - .5) * 2., a = uForza * (1. - uTempo) * (1. - smoothstep(.0, .09, abs(r - uTempo * .92))) * step(r, 1.); vec3 c = vec3(1., .82, .25); colore = vec4(c * a, a); }`;

/** Il vapore della tazza. */
export const vapore = `${testa}
in vec2 vUv; out vec4 colore;
uniform float uT, uForza;
float caso(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  float y = 1. - vUv.y, x = (vUv.x - .5) + (rumore(vec2(y * 2.2 - uT * .35, 3.)) - .5) * y * .75;
  float n = rumore(vec2(x * 7., y * 3.2 - uT * .55)) * .65 + rumore(vec2(x * 15. + 4., y * 6.5 - uT * .9)) * .35;
  float a = smoothstep(.42, .85, n) * smoothstep(.0, .12, y) * pow(1. - y, 1.4) * smoothstep(.3, .05, abs(x)) * uForza;
  colore = vec4(vec3(.93, .96, .95) * a, a);
}`;

/** L'alone della lampadina. Si somma a ciò che c'è sotto. */
export const alone = `${testa}
in vec2 vUv; out vec4 colore;
uniform vec2 uOra; uniform float uForza;
void main() { float r = length(vUv - .5) * 2.; vec3 c = vec3(1., .80, .52) * (exp(-r * r * 60.) * 1.1 + exp(-r * 6.) * .34) * smoothstep(1., .5, r); colore = vec4(c * uOra.y * uForza, 0.); }`;

/** Le spie dello stereo: otto bande della musica che suona, in sei segmenti. */
export const spie = `${testa}
in vec2 vUv; out vec4 colore;
uniform float uBande[8]; uniform float uAcceso;
void main() {
  vec2 g = vec2(vUv.x * 8., (1. - vUv.y) * 6.), f = fract(g), i = floor(g), w = fwidth(g);
  float dentro = smoothstep(.14, .14 + w.x, f.x) * smoothstep(.86, .86 - w.x, f.x) * smoothstep(.2, .2 + w.y, f.y) * smoothstep(.84, .84 - w.y, f.y);
  float su = smoothstep(i.y - .1, i.y + .5, uBande[int(clamp(i.x, 0., 7.))] * 6.);
  vec3 c = i.y > 4.5 ? vec3(.93, .30, .12) : vec3(1., .82, .25);
  float a = dentro * uAcceso * mix(.10, 1., su); colore = vec4(c * a, a * .85);
}`;

/** Una bobina della cassetta: anello chiaro con sei denti. */
export const bobina = `${testa}
in vec2 vUv; out vec4 colore;
uniform vec2 uOra; uniform float uAcceso;
void main() {
  vec2 p = (vUv - .5) * 2.; float r = length(p), w = fwidth(r), t = atan(p.y, p.x);
  float bordo = smoothstep(1., 1. - w * 1.5, r) * smoothstep(.62 - w, .62 + w, r), denti = smoothstep(.62 + w, .62, r) * smoothstep(.36 - w, .36 + w, r) * smoothstep(.55, .85, cos(t * 6.));
  float a = smoothstep(1., 1. - w * 1.5, r) * uAcceso; vec3 c = mix(vec3(.03), vec3(.72, .70, .65), max(bordo, denti)) * (uOra.x + uOra.y * .5);
  colore = vec4(c * a, a);
}`;
