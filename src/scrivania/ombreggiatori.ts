/**
 * I programmi della scheda grafica. La luce è già calcolata: gli oggetti la leggono da un'immagine, il piano la moltiplica
 * per la venatura del legno. `uOra` dice quanto è accesa la luce del giorno (x) e quanto quella della sera (y).
 */
export const testa = `#version 300 es
precision highp float;`;

/** `buio`: con la lampada rotta resta la luce della luna, poca e azzurra. `uBuio` dice quanto. Gli schermi non passano di qui e restano accesi. */
export const comune = `
uniform vec2 uOra; uniform float uBuio;
vec3 lineare(vec3 c) { return pow(c, vec3(2.2)); }
vec3 buio(vec3 c) { return mix(c, dot(c, vec3(.3, .55, .15)) * vec3(.62, .84, 1.22) * .82 + c * .16, uBuio); }
vec3 schermo(vec3 c) { return buio(pow(max(c, 0.), vec3(1. / 2.2))); }
float grana(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
vec4 fuori(vec3 c, float a) { return vec4((c + grana(gl_FragCoord.xy) / 255.) * a, a); }`;

/** Da luce per colore a immagine: la stessa curva di Blender, in una tabella. */
export const tono = `
uniform sampler2D uCurva;
vec3 curva(vec3 c) {
  vec3 s = clamp((log2(max(c, vec3(.0009765625))) + 10.) / 14., 0., 1.) * 31.;
  float f = floor(s.b), r = s.b - f; vec2 q = vec2((s.r + .5) / 1024., (s.g + .5) / 32.);
  return buio(mix(texture(uCurva, q + vec2(f / 32., 0.)).rgb, texture(uCurva, q + vec2(min(f + 1., 31.) / 32., 0.)).rgb, r));
}`;

/**
 * Il logo come immagine: rosso lo strato dietro, verde il centro, blu davanti, tutti dritti; sotto, il nome in bianco.
 * Le coordinate sono le unità del disegno, con lo zero al centro del segno e y verso il basso. Vedi insegna.ts.
 */
const segno = `
uniform sampler2D uSegno; uniform vec2 uGiro;
vec2 ruota(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
vec3 strato(vec2 p) { vec2 d = step(abs(p), vec2(128., 136.)); return texture(uSegno, (p + vec2(130., 138.)) / vec2(500., 360.)).rgb * d.x * d.y; }
/** Quanto copre ogni strato in un punto: dietro, centro, davanti. */
vec3 strati(vec2 p) { return vec3(strato(ruota(p, uGiro.x)).r, strato(ruota(p, uGiro.y)).g, strato(p).b); }`;

/**
 * Il logo sul muro e le sue ombre. uPosa: centro x e y, metri per unità, scorrimento del nome. Le altezze dal muro sono in
 * unità del disegno e sono le stesse di insegna.ts. Più un pezzo è lontano da ciò che oscura, più l'ombra è morbida: si legge
 * da una versione più piccola dell'immagine.
 */
const insegna = `${segno}
uniform vec4 uPosa; uniform vec3 uLampada; uniform sampler2D uGiorno, uSera;
const float MURO = -.47, PASSO = 4.2, BASE = 5., NOME = .3;
float fuoco(float h) { return log2(1. + h * float(textureSize(uSegno, 0).x) / 500. * .5); }
vec3 velo(vec2 p, float h) { vec2 d = step(abs(p), vec2(128., 136.)); return textureLod(uSegno, (p + vec2(130., 138.)) / vec2(500., 360.), fuoco(h)).rgb * d.x * d.y; }
float veloNome(vec2 p, float h) {
  float nato = step(-2.4, p.x); p.x -= uPosa.w; vec2 q = (p + vec2(-146., 42.)) / vec2(500., 360.); vec2 d = step(vec2(0.), q) * step(q, vec2(.97, .21));
  return textureLod(uSegno, vec2(q.x, q.y + 276. / 360.), fuoco(h)).g * d.x * d.y * nato;
}
/**
 * Fuori dalla finestra, che sta a sinistra e non si vede, c'è una pianta: l'ombra dei suoi rami si muove sul muro dove batte il sole, e
 * solo lì. Ogni ramo parte da «da» (m), va verso «a» (radianti), si piega e ha le foglie alterne. Più è lontano dal muro, più il suo bordo è morbido.
 */
uniform float uVento;
vec2 storta(vec2 p, float a) { return vec2(cos(a) * p.x + sin(a) * p.y, cos(a) * p.y - sin(a) * p.x); }
float ramo(vec2 p, vec2 da, float a, float lungo, float morbida) {
  vec2 q = storta(p - da, a + sin(uVento * .62 + da.x * 9.) * .022 + sin(uVento * 1.37 + da.y * 7.) * .008); q.y -= .32 * q.x * q.x;
  if (q.x < 0. || q.x > lungo + .09 || abs(q.y) > .12) return 0.;
  float o = q.x < lungo ? smoothstep(morbida, -morbida, abs(q.y) - .0028 * (1. - .75 * q.x / lungo)) * .8 : 0., qui = floor(q.x / .034);
  for (float i = -2.; i < 1.5; i++) {
    float k = qui + i, s = k * .034; if (k < 1. || s > lungo) continue;
    float r = fract(sin(k * 12.9 + da.x * 78.2) * 437.5), lato = mod(k, 2.) < .5 ? 1. : -1., grande = .082 * (1. - .42 * s / lungo) * (.82 + .36 * r);
    vec2 d = storta(q - vec2(s, 0.), lato * (s + .034 > lungo ? .12 : .72 + .4 * r) + sin(uVento * (1.1 + r) + k * 1.9) * .10) / grande;
    if (d.x > 0. && d.x < 1.) o = max(o, smoothstep(0., morbida * 5., d.x) * smoothstep(1., 1. - morbida * 7., d.x) * smoothstep(morbida, -morbida, (abs(d.y) - .86 * d.x * (1. - d.x) * (1.25 - .7 * d.x)) * grande));
  }
  return o;
}
float foglie(vec2 m) {
  if (m.x < -.75 || m.x > .85 || m.y < -.02) return 0.;
  // I rami scendono dal bordo in alto della finestra, la diagonale fra luce e ombra: partono dove il sole è già coperto.
  float vicini = max(max(ramo(m, vec2(.10, .78), 4.22, .46, .006), ramo(m, vec2(.47, .53), 3.86, .36, .006)), ramo(m, vec2(-.34, 1.10), 4.30, .42, .007));
  float lontani = max(ramo(m, vec2(.30, .66), 4.02, .42, .015), ramo(m, vec2(-.10, .93), 4.45, .40, .016));
  return max(vicini * .50, lontani * .34);
}
vec3 luceMuro(sampler2D t, vec3 m) { vec3 c = texture(t, vec2((m.x + 2.2) / 4.4, 1. - (m.y + .8) / 2.7)).rgb; return c * c * 5.; }
/** Quanta luce diretta toglie il logo a un punto alto h unità dal muro, con la luce che arriva dalla direzione d. */
float copre(vec2 p, float h, vec3 d) {
  vec2 passo = vec2(d.x, -d.y) / max(d.z, .28); float o = 0.;
  for (int i = 0; i < 3; i++) {
    float k = (float(i) + .5) / 3. * PASSO; vec3 su = vec3(BASE, BASE + PASSO, BASE + PASSO * 2.) + k - h, vale = step(vec3(.4), su); float n = NOME + k - h;
    vec3 s = vec3(velo(ruota(p + passo * su.x, uGiro.x), su.x).r, velo(ruota(p + passo * su.y, uGiro.y), su.y).g, velo(p + passo * su.z, su.z).b) * vale;
    float c = max(max(s.r, s.g), s.b); if (n > .4) c = max(c, veloNome(p + passo * n, n));
    o += c;
  }
  return o / 3.;
}
/** Il buio negli angoli: dove un pezzo sta vicino al muro arriva meno luce anche dalla stanza. */
float angolo(vec2 p, float h) { float o = h < BASE ? max(velo(ruota(p, uGiro.x), 26.).r * step(h, BASE - .5), h < .5 ? veloNome(p, 12.) : 0.) : 0.; return 1. - .55 * o; }
/** La luce che arriva in un punto del muro o del logo, girato verso n. */
vec3 luce(vec3 m, float h, vec3 n) {
  vec2 p = vec2(m.x - uPosa.x, uPosa.y - m.y) / uPosa.z;
  vec3 g = luceMuro(uGiorno, m), s = luceMuro(uSera, m) / (1. + .3 * luceMuro(uSera, m)), sole = normalize(vec3(-2.2, 2.3, 1.)), lampo = normalize(uLampada - m);
  if (uOra.x > .01 && uBuio < .99 && g.g > .7) g *= 1. - foglie(m.xy) * smoothstep(.75, 1.25, g.g) * (1. - uBuio);
  float viva = smoothstep(.35, 1.3, g.g) * .86, calda = .74 * smoothstep(.02, .3, s.r), a = 0., b = 0., c = 1.;
  // Di sera la lampada è vicina al muro: la sua chiazza si comprime, altrimenti il blu diventa azzurro acceso.
  if (p.x > -230. && p.x < 700. && abs(p.y) < 260.) { if (uOra.x > .01) a = copre(p, h, sole); if (uOra.y > .01) b = .72 * copre(p, h, lampo); c = angolo(p, h); }
  float gira = clamp(max(dot(n, sole), 0.) / sole.z, 0., 2.), volta = clamp(max(dot(n, lampo), 0.) / max(lampo.z, .2), 0., 2.), piatta = c * (1. - .3 * (1. - n.z));
  return g * uOra.x * mix(piatta, gira * (1. - a), viva) + s * uOra.y * mix(piatta, volta * (1. - b), calda);
}`;

export const vertice = `${testa}
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec2 vUv; out vec3 vMondo;
void main() { vUv = uv; vec4 m = modelMatrix * vec4(position, 1.); vMondo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;

/**
 * Per gli oggetti cotti. `centroid`: sul bordo di un triangolo il pixel legge l'immagine dentro il triangolo e mai oltre, dove
 * l'atlante ha già un altro pezzo. Senza, i bordi di monete, tazza e biglietti si sfrangiano.
 */
export const verticeTimbro = `${testa}
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
centroid out vec2 vUv; centroid out vec3 vMondo; centroid out vec3 vLocale;
void main() { vUv = uv; vLocale = position; vec4 m = modelMatrix * vec4(position, 1.); vMondo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;

/** Come `verticeTimbro`, ma i coni dello stereo escono con la musica. uCono: centro x, y, z e raggio dei due coni. */
export const verticeConi = `${testa}
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uCono[2]; uniform vec3 uAvanti; uniform float uSpinta;
centroid out vec2 vUv; centroid out vec3 vMondo;
void main() {
  vec3 p = position;
  for (int i = 0; i < 2; i++) { float d = distance(p, uCono[i].xyz) / uCono[i].w; if (d < 1.) p += uAvanti * uSpinta * (1. - d * d); }
  vUv = uv; vMondo = p; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
}`;

/** Oggetti con la luce già dentro l'immagine. La scatola schiarisce l'oggetto indicato. */
export const oggetto = `${testa}
centroid in vec2 vUv; centroid in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera; uniform vec3 uDa, uA; uniform float uScatola, uForza;
${comune}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  vec3 d = step(uDa, vMondo) * step(vMondo, uA);
  c *= uForza * (1. + uScatola * d.x * d.y * d.z);
  c += .012 * uScatola * d.x * d.y * d.z;
  colore = fuori(schermo(c), 1.);
}`;

/**
 * La base del portatile: come `oggetto`, più la luce sotto i tasti. I tasti sono in rilievo: la luce esce dal fondo della tastiera,
 * più basso, e dalle lettere stampate. uTasti: fin dove è arrivata l'onda, da sinistra (0) a destra (1), e quanto è forte.
 */
export const tastiera = `${testa}
centroid in vec2 vUv; centroid in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera; uniform vec3 uDa, uA; uniform float uScatola; uniform vec2 uTasti;
${comune}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  vec3 d = step(uDa, vMondo) * step(vMondo, uA); float su = uScatola * d.x * d.y * d.z;
  c = c * (1. + su) + .012 * su;
  // Il portatile è girato di quattro gradi: qui le misure sono le sue.
  vec2 q = vMondo.xz + vec2(.02, .185), p = vec2(q.x * .99756 - q.y * .06976, q.x * .06976 + q.y * .99756), b = step(abs(p - vec2(0., -.0375)), vec2(.1335, .0505));
  float onda = uTasti.y * b.x * b.y * smoothstep(-.12, .12, uTasti.x * 1.24 - .12 - (p.x / .267 + .5));
  float fondo = 1. - smoothstep(.01145, .01225, vMondo.y), lettera = smoothstep(.16, .34, max(texture(uGiorno, vUv).g, texture(uSera, vUv).g)) * step(.0122, vMondo.y);
  c += onda * vec3(.80, .97, 1.) * (fondo * 1.15 + lettera * .9 + .035);
  colore = fuori(schermo(c), 1.);
}`;

/** Come `oggetto`, ma con il logo sopra: stampato attorno alla tazza, oppure impresso in piano sulla copertina del quaderno. */
const timbro = (posto: string, stampa: string, altro = '') => `${testa}
centroid in vec2 vUv; centroid in vec3 vMondo; centroid in vec3 vLocale; out vec4 colore; ${altro}
uniform sampler2D uGiorno, uSera; uniform vec3 uDa, uA; uniform float uScatola; uniform vec3 uTinte[4];
${comune}${segno}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y;
  ${posto}
  ${stampa}
  vec3 d = step(uDa, vMondo) * step(vMondo, uA); float su = uScatola * d.x * d.y * d.z;
  colore = fuori(schermo(c * (1. + su) + .012 * su), 1.);
}`;
/** Centro della tazza (.245, -.135), raggio 40,5 mm: il logo guarda la camera, a sinistra del manico. */
export const tazza = timbro(
  'vec2 r = vLocale.xz - vec2(.245, -.135); float raggio = length(r); vec2 p = vec2((atan(r.x, r.y) + .22) * .0405, .049 - vLocale.y) / .000165;',
  'vec3 s = strati(p) * smoothstep(.0399, .0403, raggio) * step(raggio, .0410); c = mix(mix(mix(c, c * uTinte[0], s.r), c * uTinte[1], s.g), c * uTinte[2], s.b);' +
  // Quando il caffè scende, la parete che resta scoperta è di ceramica, con un anello secco dove arrivava prima.
  'if (uCaffe < .074 && raggio < .0378 && vLocale.y < .0752 && vLocale.y > uCaffe + .0003) { float giu = clamp((.0745 - vLocale.y) / .062, 0., 1.), segno = smoothstep(.0045, 0., .0745 - vLocale.y) * .65 + .10 * smoothstep(.4, 1., fract(vLocale.y * 210.)); c = mix(vec3(.62, .63, .62), vec3(.30, .16, .07), segno) * (1. - .72 * giu) * (uOra.x + uOra.y * vec3(.62, .45, .30)); }',
  'uniform float uCaffe;');
export const copertina = timbro(
  'vec2 p = vec2(vLocale.x - .066, vLocale.z) / .00017;',
  'float su_ = step(.0018, vLocale.y), m = strato(p).b * su_, luce = (strato(p + vec2(2.2, 2.6)).b - strato(p - vec2(2.2, 2.6)).b) * su_; c *= 1. - .3 * m - .34 * luce;');

/** Il biglietto da visita è cotto bianco: qui prende il colore del muro e il logo, con la stessa luce. */
export const biglietto = timbro(
  'vec2 p = vLocale.xz / .000128;',
  'vec3 s = strati(p), fondo = mix(mix(mix(uTinte[3], uTinte[0], s.r), uTinte[1], s.g), uTinte[2], s.b); c = c / .82 * fondo;');

/** Il tovagliolo piegato di Napkin: la carta è già cotta, qui arriva il segno a penna. uPenna: vedi `napkin` in fogli.ts. uTempo: a che punto è la penna. */
export const tovagliolo = timbro(
  'vec2 p = vLocale.xz / .0792 + .5;',
  'vec2 dentro = step(abs(p - .5), vec2(.5)); c *= vec3(1.04, .84, .93); vec4 s_ = texture(uPenna, p); float penna = uTempo > 1.03 ? s_.b : s_.b * (1. - smoothstep(uTempo - .02, uTempo, s_.b > .1 ? s_.r / s_.b : 2.)); c = mix(c, c * uInchiostro, penna * dentro.x * dentro.y * step(.0012, vLocale.y));',
  'uniform sampler2D uPenna; uniform vec3 uInchiostro; uniform float uTempo;');

/**
 * Lo stesso tovagliolo mentre si apre: 17 x 24 cm, disegnati come 14 x 20. Orlo smerlato e goffrato, il segno sul lato esterno e su quello interno. Il
 * colore è quello della pagina di Napkin, così il sito che ci si posa sopra non ha bordi. uTempo: a che punto è la penna.
 */
export const velina = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform sampler2D uPenna; uniform vec3 uCarta, uBlu, uVerso; uniform float uTempo, uAlfa;
${comune}
float tratto(vec2 p) { vec2 q = p / .066 + .5, d = step(abs(q - .5), vec2(.5)); vec4 s = texture(uPenna, q); float quando = s.b > .1 ? s.r / s.b : 2.; return s.b * (1. - smoothstep(uTempo - .02, uTempo, quando)) * d.x * d.y; }
void main() {
  vec2 p = (vUv - .5) * vec2(.1424, .2024), b = abs(p);
  vec2 orlo = vec2(.070, .100) + .0011 * abs(sin(3.14159265 * (p.yx + vec2(.1, .07)) / .005)) - b;
  float s = min(orlo.x, orlo.y), a = clamp(s / max(fwidth(s), 1e-6) + .5, 0., 1.);
  // Una fila di puntini in rilievo segue l'orlo, a 3 mm.
  vec2 dal = vec2(.0670, .0970) - b; float lungo = dal.x < dal.y ? p.y : p.x, da = min(dal.x, dal.y);
  vec2 g = vec2((fract(lungo / .0025) - .5) * .0025, da); float vicino = 1. - clamp(fwidth(p.x) * 1400., 0., 1.);
  float punto = (smoothstep(.0008, .0003, length(g - vec2(.00012, .00012))) - smoothstep(.0008, .0003, length(g + vec2(.00012, .00012)))) * vicino * step(-.001, min(dal.x, dal.y));
  vec3 n = normalize(cross(dFdx(vMondo), dFdy(vMondo)));
  vec3 c = uCarta * mix(.70, 1., pow(abs(dot(n, uVerso)), .8)) * (1. + .16 * punto) * (1. - .07 * exp(-abs(p.y) * 1800.));
  float penna = gl_FrontFacing ? tratto(p) : texture(uPenna, vec2(p.x, .05 - p.y) / .066 + .5).b * step(abs(p.x), .033) * step(abs(p.y - .05), .033);
  colore = fuori(mix(c, uBlu, penna), a * uAlfa);
}`;

/** Il piano di legno e il tappetino: venatura per luce, poi la curva di Blender. Le zone tolgono l'ombra degli oggetti che si alzano. */
export const banco = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform sampler2D uLegno, uLuceGiorno, uLuceSera, uOmbre; uniform vec4 uZone[8]; uniform float uZona[8]; uniform float uTappeto, uMassima; uniform vec3 uStilo;
${comune}
${tono}
float caso(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float peli(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  vec3 fondo;
  if (uTappeto > .5) {
    // Feltro: fibre corte in due direzioni, che spariscono da lontano.
    vec2 f = vMondo.xz; float vicino = 1. - clamp(fwidth(f.x) * 900., 0., 1.);
    float n = peli(vec2(f.x * 2600. + f.y * 700., f.y * 900.)) * .5 + peli(vec2(f.x * 800., f.y * 2400. - f.x * 900.)) * .5;
    fondo = vec3(.021, .034, .056) * (1. + (n - .5) * .75 * vicino);
  } else { vec2 q = vec2(vMondo.z - .1 + vMondo.y, -vMondo.x) / .95; fondo = mix(lineare(texture(uLegno, q).rgb), lineare(textureLod(uLegno, q, 7.).rgb), .32); }
  vec3 g = texture(uLuceGiorno, vUv).rgb, s = texture(uLuceSera, vUv).rgb;
  if (uTappeto > .5 && uStilo.z > 0.) { // l'ombra dello stilo è cotta nella luce: quando lo stilo si alza, al suo posto va la luce di accanto
    float lato = abs(vMondo.x + .0546 + .164 * vMondo.z), w = uStilo.z * (1. - smoothstep(.018, .024, lato)) * smoothstep(.066, .074, vMondo.z) * (1. - smoothstep(.25, .256, vMondo.z));
    g = mix(g, texture(uLuceGiorno, vUv + uStilo.xy).rgb, w); s = mix(s, texture(uLuceSera, vUv + uStilo.xy).rgb, w);
  }
  vec2 o = texture(uOmbre, vUv).rg; float k = 1.;
  for (int i = 0; i < 8; i++) { vec2 d = step(uZone[i].xy, vMondo.xz) * step(vMondo.xz, uZone[i].zw); k = mix(k, uZona[i], d.x * d.y); }
  vec2 om = mix(vec2(1.), min(o * 1.25, 1.), k);
  vec3 luce = g * g * uMassima * om.x * uOra.x + s * s * uMassima * om.y * uOra.y;
  colore = fuori(curva(fondo * luce), 1.);
}`;

/** Il muro: colore della tinta per la luce che arriva, meno l'ombra dell'insegna. */
export const muro = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform vec3 uTinta;
${comune}${tono}${insegna}
void main() { colore = fuori(curva(uTinta * luce(vMondo, 0., vec3(0., 0., 1.))), 1.); }`;

/** I pezzi dell'insegna. uStrato: 0 dietro, 1 centro, 2 davanti, 3 il nome, che esce dalla bocca del segno. */
export const rilievo = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore;
uniform vec3 uTinta; uniform float uStrato;
${comune}${tono}${insegna}
void main() {
  if (uStrato > 2.5 && (vMondo.x - uPosa.x) / uPosa.z < -2.4) discard;
  vec3 n = normalize(cross(dFdx(vMondo), dFdy(vMondo)));
  colore = fuori(curva(uTinta * luce(vMondo, (vMondo.z - MURO) / uPosa.z, n)), 1.);
}`;

/** Lo sfondo degli schermi: il logo al centro, con gli strati che girano. uFondo: colore e quanto è grande il segno (unità sull'altezza). */
export const sfondo = `${testa}
in vec2 vUv; out vec4 colore;
uniform vec4 uFondo; uniform vec3 uTinte[3]; uniform vec2 uMisura, uCentro; uniform float uRaggio, uAcceso;
${comune}${segno}
void main() {
  vec2 p = (vUv - .5) * uMisura, d = abs(p) - uMisura * .5 + uRaggio;
  float bordo = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRaggio, a = 1. - smoothstep(-fwidth(bordo), 0., bordo);
  vec3 s = strati((p - uCentro) / uMisura.y * uFondo.a), c = uFondo.rgb * (1.12 - .5 * dot(p, p) / dot(uMisura, uMisura) * 4.);
  c = mix(mix(mix(c, uTinte[0], s.r), uTinte[1], s.g), uTinte[2], s.b);
  colore = fuori(c, a * uAcceso);
}`;

/** Uno schermo acceso, con gli angoli tondi. uCampo: da dove parte e quanto prende dell'immagine. uOnda: centro, tempo, forza. uGirato: 1 se il tablet è in verticale. */
export const schermo = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uImmagine; uniform vec4 uCampo, uOnda; uniform vec2 uMisura; uniform float uRaggio, uAcceso, uLuce, uGirato;
${comune}
void main() {
  vec2 p = (vUv - .5) * uMisura, d = abs(p) - uMisura * .5 + uRaggio;
  float bordo = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - uRaggio, a = 1. - smoothstep(-fwidth(bordo), 0., bordo);
  vec2 v = p - (uOnda.xy - .5) * uMisura; float r = length(v), o = uOnda.w * sin((r - uOnda.z) * 420.) * exp(-pow((r - uOnda.z) * 90., 2.));
  vec2 uv = vUv + (r > 1e-5 ? v / r : vec2(0.)) * o * .012;
  uv = mix(uv, vec2(uv.y, 1. - uv.x), uGirato);
  vec3 c = texture(uImmagine, uCampo.xy + uv * uCampo.zw).rgb;
  colore = fuori(c * uLuce * (1. + o * .5), a * uAcceso);
}`;

/** Alluminio con la luce calcolata qui: la finestra di giorno, la lampada di sera. */
export const metallo = `${testa}
in vec2 vUv; in vec3 vMondo; out vec4 colore; uniform vec3 uTinta;
${comune}
void main() {
  vec3 n = normalize(cross(dFdx(vMondo), dFdy(vMondo))), l = mix(normalize(vec3(-.6, .75, .3)), normalize(vec3(.585, .4385, -.255) - vMondo), clamp(uOra.y, 0., 1.));
  float d = max(dot(n, l), 0.), riga = pow(d, 14.);
  colore = fuori(uTinta * (.42 + .5 * d) * (uOra.x + uOra.y * .8) + riga * .35 * (uOra.x + uOra.y), 1.);
}`;

/** Un foglio del taccuino che si piega: `angolo` è l'inclinazione della carta in quel punto, 0 a destra e π a sinistra. */
export const verticeFoglio = `${testa}
in vec3 position; in vec2 uv; in float angolo;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec2 vUv; out float vAngolo;
void main() { vUv = uv; vAngolo = angolo; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;

/**
 * Le due facce di un foglio. Disegni: blu quanto inchiostro c'è, rosso il momento in cui la penna ci passa, verde quanto è corallo.
 * uTempo: fin dove è arrivata la penna sul davanti e sul dietro. uVele: ogni foglio che si alza fa ombra (dove arriva, quanto).
 * uOmbra: l'ombra della penna, dalla punta alla coda, in metri dalla cucitura; uPeso: quanto è scura e quanto la punta è alta.
 */
export const foglio = `${testa}
in vec2 vUv; in float vAngolo; out vec4 colore;
uniform sampler2D uDavanti, uDietro; uniform vec2 uTempo, uMisura, uVele[3]; uniform vec4 uOmbra; uniform vec2 uPeso; uniform vec3 uPenna, uCorallo, uTinta;
${comune}
void main() {
  bool fronte = gl_FrontFacing; vec2 q = fronte ? vUv : vec2(1. - vUv.x, vUv.y);
  vec4 d = texture(uDavanti, q), r = texture(uDietro, q), s = fronte ? d : r; float tempo = (fronte ? uTempo.x : uTempo.y) * 1.02;
  float quando = s.b > .03 ? s.r / s.b : 9., scritto = s.b * (1. - smoothstep(tempo - .008, tempo, quando));
  // Carta puntinata, un punto ogni mezzo centimetro.
  vec3 c = vec3(.94, .95, .945); vec2 m = q * uMisura, g = fract(m / .005 + vec2(.2, .3)) - .5; float f = fwidth(m.y) / .005, p = length(g);
  c *= 1. - .30 * (1. - smoothstep(.055 - f * .6, .075 + f * .6, p)) * min(1., .011 / (f * f + .011)) * step(.028, q.y) * step(q.y, .972);
  c = mix(c, mix(uPenna, uCorallo, clamp(s.g / max(s.b, .01), 0., 1.)), scritto);
  // Luce: piena sul foglio disteso, meno su quello in piedi; una valle scura lungo la cucitura.
  float x = vUv.x, luce = fronte ? sin(vAngolo) * .30 + cos(vAngolo) : -sin(vAngolo) * .30 - cos(vAngolo), disteso = pow(abs(cos(vAngolo)), 6.);
  c *= .77 + .23 * clamp(luce, 0., 1.); c *= 1. - .30 * exp(-x * 13.) - .07 * exp(-x * 3.);
  float vela = 0.;
  for (int i = 0; i < 3; i++) { float arriva = fronte ? uVele[i].x : -uVele[i].x; vela = max(vela, uVele[i].y * (1. - smoothstep(arriva - .04, arriva + .30, x))); }
  c *= 1. - .34 * vela * disteso;
  // La penna: ombra netta alla punta, larga e leggera dove la penna è alta.
  vec2 o = vec2(fronte ? x : -x, vUv.y - .5) * uMisura - uOmbra.xy, v = uOmbra.zw - uOmbra.xy; float t = dot(o, v) / max(dot(v, v), 1e-6), sf = mix(.0016, .012, clamp(t, 0., 1.)) + uPeso.y * .3;
  c *= 1. - uPeso.x * disteso * mix(1., .25, clamp(t, 0., 1.)) * smoothstep(-.03, .02, t) * (1. - smoothstep(.75, 1., t)) * (1. - smoothstep(max(0., .0034 - sf), .0034 + sf, length(o - v * t)));
  vec2 k = (vec2(x, abs(vUv.y - .5) * 2.) - vec2(1.)) * uMisura * vec2(1., .5) + .005; float b = length(max(k, 0.)) + min(max(k.x, k.y), 0.) - .005, w = fwidth(b);
  c *= 1. - .16 * smoothstep(-.0011, 0., b);
  colore = fuori(c * uTinta, 1. - smoothstep(-w, 0., b));
}`;

/** Una carta: angoli tondi, una faccia per lato. uRara: quanto è olografica; uVista: da dove la si guarda, lungo i suoi due lati. */
export const carta = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uFronte, uRetro; uniform vec4 uCampo; uniform vec3 uTinta; uniform float uAlfa, uRara; uniform vec2 uVista;
${comune}
void main() {
  vec2 m = vec2(.063, .088), p = (vUv - .5) * m, d = abs(p) - m * .5 + .0034;
  float b = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .0034, a = 1. - smoothstep(-fwidth(b), 0., b);
  vec3 c = gl_FrontFacing ? texture(uFronte, uCampo.xy + vUv * uCampo.zw).rgb : texture(uRetro, vec2(1. - vUv.x, vUv.y)).rgb;
  c *= uTinta;
  if (uRara > 0. && gl_FrontFacing) {
    // Il foglio olografico: bande di arcobaleno che scorrono inclinando la carta, e una griglia di stelline che si accendono una per volta.
    vec2 q = vUv * vec2(1., 1.4); float fase = dot(q, vec2(1.3, 1.)) * 1.5 + dot(uVista, vec2(7., 5.)), banda = .5 + .5 * sin(fase * 6.2832 * .8 + sin(q.y * 9. + uVista.x * 11.) * .5);
    vec3 iride = .5 + .5 * cos(6.2832 * (fase + vec3(0., .33, .67)));
    vec2 g = q * 11., i = floor(g), f = fract(g) - .5; float s = fract(sin(dot(i, vec2(41.3, 289.1))) * 43758.5), lampo = pow(.5 + .5 * sin(s * 40. + fase * 14.), 10.), croce = max(0., 1. - 9. * abs(f.x * f.y) * 14.) * smoothstep(.42, .0, length(f));
    vec3 luce = iride * (.16 + .30 * banda) + vec3(1.) * lampo * croce * .9 + iride * smoothstep(-.0035, -.0015, b) * .7; c = 1. - (1. - c) * (1. - clamp(luce * uRara, 0., 1.));
  }
  colore = fuori(c, a * uAlfa);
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

/** L'anello che si allarga: dove la bacchetta colpisce, e dai coni dello stereo. */
export const anello = `${testa}
in vec2 vUv; out vec4 colore;
uniform float uTempo, uForza, uSpesso;
void main() { float r = length(vUv - .5) * 2., a = uForza * (1. - uTempo) * (1. - smoothstep(.0, uSpesso, abs(r - uTempo * .92))) * step(r, 1.); vec3 c = vec3(1., .435, .349); colore = vec4(c * a, a); }`;

/** Un segno di penna sul vetro del tablet. uTempo: a che punto è la penna. */
export const segnato = `${testa}
in vec2 vUv; out vec4 colore;
uniform sampler2D uSegno; uniform vec3 uTinta; uniform float uTempo, uForza;
void main() { vec4 s = texture(uSegno, vUv); float a = s.b * (1. - smoothstep(uTempo - .03, uTempo, s.b > .1 ? s.r / s.b : 2.)) * uForza; colore = vec4(uTinta * a, a); }`;

/**
 * L'alone attorno agli oggetti che si aprono, in tre passaggi: la sagoma (rosso: dove c'è un oggetto, verde: quanto è acceso),
 * la sfumatura in un verso e poi nell'altro, la luce. Vedi alone.ts.
 */
export const verticeSagoma = `${testa}
in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
export const sagoma = `${testa}
out vec4 colore; uniform float uQuanto;
void main() { colore = vec4(1., uQuanto, 0., 1.); }`;
export const verticePieno = `${testa}
in vec2 position; out vec2 vUv;
void main() { vUv = position * .5 + .5; gl_Position = vec4(position, 0., 1.); }`;
export const sfuma = `${testa}
in vec2 vUv; out vec4 colore; uniform sampler2D uImmagine; uniform vec2 uPasso;
void main() {
  vec2 c = texture(uImmagine, vUv).rg * .1964825501511404;
  c += (texture(uImmagine, vUv + uPasso * 1.411764705882353).rg + texture(uImmagine, vUv - uPasso * 1.411764705882353).rg) * .2969069646728344;
  c += (texture(uImmagine, vUv + uPasso * 3.2941176470588234).rg + texture(uImmagine, vUv - uPasso * 3.2941176470588234).rg) * .09447039785044732;
  c += (texture(uImmagine, vUv + uPasso * 5.176470588235294).rg + texture(uImmagine, vUv - uPasso * 5.176470588235294).rg) * .010381362401148057;
  colore = vec4(c, 0., 1.);
}`;
export const lume = `${testa}
in vec2 vUv; out vec4 colore; uniform sampler2D uImmagine; uniform vec3 uTinta;
${comune}
void main() {
  vec2 s = texture(uImmagine, vUv).rg; float x = clamp(s.r * 2.1, 0., 1.), quanto = s.g / max(s.r, .002);
  // Vicino al bordo una linea piena, più in là la luce che cala.
  colore = fuori(mix(uTinta, vec3(1.), .28 * smoothstep(.6, 1., x)), (.62 * x * x + .34 * smoothstep(.55, .95, x)) * quanto);
}`;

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

/** La luce attorno al globo acceso, che nel riquadro ha raggio 0,25. Si somma a ciò che c'è sotto. */
export const alone = `${testa}
in vec2 vUv; out vec4 colore;
uniform vec2 uOra; uniform float uForza;
void main() { float r = length(vUv - .5) * 2.; vec3 c = vec3(1., .78, .52) * exp(-max(r - .25, 0.) * 6.) * .19 * smoothstep(1., .45, r); colore = vec4(c * uOra.y * uForza, 0.); }`;

/** Il brodo con gli spaghetti: come `oggetto`, più le ombre morbide di ciò che ci sta sopra e si può sollevare. */
export const brodo = `${testa}
centroid in vec2 vUv; centroid in vec3 vMondo; out vec4 colore;
uniform sampler2D uGiorno, uSera; uniform vec3 uDa, uA; uniform float uScatola; uniform vec4 uMacchie[10], uAste[2]; uniform vec2 uAlte;
${comune}
void main() {
  vec3 c = lineare(texture(uGiorno, vUv).rgb) * uOra.x + lineare(texture(uSera, vUv).rgb) * uOra.y; vec2 p = vMondo.xz; float o = 1.;
  for (int i = 0; i < 10; i++) { vec4 m = uMacchie[i]; o *= 1. - m.w * (1. - smoothstep(m.z * .62, m.z * 1.22, length(p - m.xy))); }
  for (int i = 0; i < 2; i++) { vec2 a = p - uAste[i].xy, d = uAste[i].zw - uAste[i].xy; o *= 1. - uAlte[i] * (1. - smoothstep(.0, .0075, length(a - d * clamp(dot(a, d) / dot(d, d), 0., 1.)))); }
  vec3 d = step(uDa, vMondo) * step(vMondo, uA); float su = uScatola * d.x * d.y * d.z;
  colore = fuori(schermo(c * o * (1. + su) + .012 * su), 1.);
}`;

/** Quanti fili tengono le bacchette. */
export const FILI = 26;
/**
 * Gli spaghetti tenuti dalle bacchette. Ogni filo sale dal brodo, passa sopra le due bacchette e riscende: la forma si calcola qui
 * a ogni fotogramma. `position`: quanto si è avanti lungo il filo (0-1), l'angolo attorno al filo, il numero del filo.
 * uPresa: dove tengono le bacchette; uAsta: la loro direzione; uPiede: dove i fili escono dal brodo; uTeso: quanto sono tirati su.
 */
export const verticeSpaghetti = `${testa}
in vec3 position;
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uPresa, uAsta, uPiede; uniform float uTempo, uTeso;
out vec3 vMondo, vNorma; out float vDentro, vSu;
float caso(float n) { return fract(sin(n * 78.233) * 43758.5453); }
vec3 filo(float s, float n) {
  float k = (n + .5) / ${FILI}., strato = mod(n, 3.), o = (k - .5) * .023 + (caso(n) - .5) * .0016, r = .0068 + strato * .0019; vec3 w = normalize(cross(vec3(0., 1., 0.), uAsta));
  vec3 cima = uPresa + uAsta * o + vec3(0., .0012, 0.);
  float lato = s < .5 ? -1. : 1., v = min(abs(s - .5) < .06 ? 1. : (.5 - abs(s - .5)) / .44, 1.);
  if (v >= 1.) { float a = (s - .5) / .06 * 1.5707963; return cima + w * sin(a) * r + vec3(0., cos(a) * r, 0.); }
  // Il lato che pende: dritto in alto, si allarga verso il brodo.
  vec3 su = cima + w * lato * r, giu = uPiede + vec3(uAsta.x, 0., uAsta.z) * (o * 1.7 + (caso(n + 7.) - .5) * .010) + w * lato * (.0065 + .010 * caso(n + 3. + lato)) - vec3(0., .011, 0.);
  // Qualche filo finisce prima: il suo capo penzola in aria.
  if (caso(n * 1.7 + lato * 5.) > .80) { float corto = .22 + .34 * caso(n + 11.); giu = mix(giu, su, corto * uTeso); giu += w * lato * .003 * uTeso; }
  float h = 1. - pow(1. - v, 2.4); vec3 p = mix(giu, su, h); p.y = mix(giu.y, su.y, v);
  float molle = v * (1. - v) * 4.; p += (w * sin(uTempo * 1.6 + n * .9 + v * 3.) * .0011 + uAsta * sin(uTempo * 1.1 + n * 1.7 + v * 9.) * .0010) * molle; p += uAsta * sin(v * 17. + n * 2.3) * .0011 * molle * (1. - .55 * uTeso);
  return p;
}
void main() {
  float s = position.x, n = position.z; vec3 p = filo(s, n), t = normalize(filo(min(s + .008, 1.), n) - filo(max(s - .008, 0.), n));
  vec3 a = normalize(cross(t, uAsta)), b = cross(a, t); vNorma = a * cos(position.y) + b * sin(position.y); vMondo = p + vNorma * .00118 * sqrt(max(1. - pow(abs(s - .5) * 2., 60.), 0.));
  vDentro = mod(n, 3.) / 2.; vSu = p.y - uPiede.y; gl_Position = projectionMatrix * viewMatrix * vec4(vMondo, 1.);
}`;
export const spaghetti = `${testa}
in vec3 vMondo, vNorma; in float vDentro, vSu; out vec4 colore;
uniform vec3 uLampada, uOcchio;
${comune}
void main() {
  vec3 n = normalize(vNorma), o = normalize(uOcchio - vMondo), sole = normalize(vec3(-2.2, 2.3, 1.)), lampo = normalize(uLampada - vMondo), pasta = vec3(.95, .78, .50); // la stessa tinta degli spaghetti nella ciotola
  float bordo = .62 + .38 * max(dot(n, o), 0.), chiuso = mix(.78, 1., vDentro);
  float g = .42 + .78 * max(dot(n, sole), 0.) + .10 * n.y, s = .20 + .80 * max(dot(n, lampo) * .85 + .15, 0.);
  vec3 c = pasta * bordo * chiuso * (g * uOra.x * vec3(1., .985, .95) + s * uOra.y * vec3(1.05, .80, .52));
  float lg = pow(max(dot(n, normalize(sole + o)), 0.), 46.), ls = pow(max(dot(n, normalize(lampo + o)), 0.), 46.); c += .34 * lg * uOra.x + vec3(.42, .30, .17) * ls * uOra.y;
  // Vicino al brodo i fili prendono il suo colore.
  c = mix(c, c * vec3(.80, .60, .36), .7 * (1. - smoothstep(.0, .016, vSu)));
  colore = fuori(schermo(c), 1.);
}`;
