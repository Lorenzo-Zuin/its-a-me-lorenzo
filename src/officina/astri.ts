/**
 * Dove sono gli astri visti da Venezia. Solo conti, nessun servizio esterno: i pianeti dagli elementi medi di Standish (JPL, validi
 * dal 1800 al 2050), la luna dalla serie breve dell'Astronomical Almanac. Confrontato con PyEphem fra il 2024 e il 2040: l'errore
 * è sotto 0,4 gradi per i pianeti e sotto 0,5 per la luna, meno di quanto si vede sul muro.
 */
const G = Math.PI / 180;
export const VENEZIA = { lat: 45.4375, lon: 12.3358 };
/** Giorni dal mezzogiorno del primo gennaio 2000. */
export const giorni = (d: Date) => d.getTime() / 864e5 - 10957.5;

export interface Punto { ar: number; dec: number }
export interface Cielo { az: number; alt: number }

/** Quanto è girata la Terra a Venezia, in gradi. Le coordinate del catalogo sono quelle del 2000: la precessione in ascensione retta si toglie qui. */
export const siderale = (d: Date) => (((280.46061837 + (360.98564736629 - 3.507e-5) * giorni(d) + VENEZIA.lon) % 360) + 360) % 360;

/** Da coordinate del catalogo ad azimut (da nord, verso est) e altezza, in gradi. */
export function orizzonte({ ar, dec }: Punto, tempo: number): Cielo {
  const h = (tempo - ar) * G, d = dec * G, f = VENEZIA.lat * G, su = Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(h);
  const az = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(h));
  return { az: ((az / G) + 360) % 360, alt: Math.asin(Math.min(1, Math.max(-1, su))) / G };
}

/** Semiasse, eccentricità, inclinazione, longitudine media, perielio, nodo; e quanto cambiano in un secolo gli ultimi quattro. */
type Orbita = [a: number, e: number, i: number, L: number, w: number, n: number, di: number, dL: number, dw: number, dn: number];
const TERRA: Orbita = [1.00000261, 0.01671123, 0, 100.46457166, 102.93768193, 0, 0, 35999.37244981, 0.32327364, 0];
const ORBITE: Record<string, Orbita> = {
  mercurio: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venere: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  marte: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  giove: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturno: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};
export type Pianeta = keyof typeof ORBITE;
export const PIANETI = Object.keys(ORBITE);

/** Posizione attorno al sole, in unità astronomiche, sul piano dell'eclittica. */
function attorno([a, e, i0, L, w0, n0, di, dL, dw, dn]: Orbita, T: number) {
  const i = (i0 + di * T) * G, w = w0 + dw * T, n = (n0 + dn * T) * G, M = ((L + dL * T - w) % 360) * G, p = w * G - n; let E = M;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), u = x * Math.cos(p) - y * Math.sin(p), v = x * Math.sin(p) + y * Math.cos(p);
  return [u * Math.cos(n) - v * Math.cos(i) * Math.sin(n), u * Math.sin(n) + v * Math.cos(i) * Math.cos(n), v * Math.sin(i)] as const;
}
const OBLIQUA = 23.43928 * G;
const equatore = (x: number, y: number, z: number): Punto => {
  const v = y * Math.cos(OBLIQUA) - z * Math.sin(OBLIQUA), w = y * Math.sin(OBLIQUA) + z * Math.cos(OBLIQUA);
  return { ar: ((Math.atan2(v, x) / G) + 360) % 360, dec: Math.atan2(w, Math.hypot(x, v)) / G };
};
export function pianeta(nome: Pianeta, d: Date): Punto {
  const T = giorni(d) / 36525, p = attorno(ORBITE[nome]!, T), t = attorno(TERRA, T); return equatore(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
}
export function sole(d: Date): Punto { const t = attorno(TERRA, giorni(d) / 36525); return equatore(-t[0], -t[1], -t[2]); }
/** La luna vista dal centro della Terra, e quanta ne è illuminata: 0 nuova, 1 piena. */
export function luna(d: Date): Punto & { luce: number; cresce: boolean } {
  const T = giorni(d) / 36525, s = (a: number, b: number) => Math.sin((a + b * T) * G), c = -1.397 * T; // le longitudini della serie sono dell'equinozio del giorno: `c` le riporta al 2000
  const l = 218.32 + 481267.881 * T + c + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03);
  const b = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21), t = attorno(TERRA, T), via = (((l - Math.atan2(-t[1], -t[0]) / G) % 360) + 360) % 360;
  return { ...equatore(Math.cos(l * G) * Math.cos(b * G), Math.sin(l * G) * Math.cos(b * G), Math.sin(b * G)), luce: (1 - Math.cos(via * G)) / 2, cresce: via < 180 };
}
/** Le ore di Roma in un certo giorno, da 0 a 23. `Date` non sa costruire un'ora in un altro fuso: si parte da UTC e si toglie lo scarto di quel giorno. */
function alle(d: Date, ore: number): Date {
  const parti = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((p) => [p.type, p.value]));
  const base = new Date(`${parti.year}-${parti.month}-${parti.day}T${String(ore).padStart(2, '0')}:00:00Z`), qui = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(base));
  return new Date(base.getTime() - ((qui - ore + 24) % 24) * 36e5);
}
/** Il centro dello Scorpione, e la prima sera, da oggi in poi, in cui alle 23 è alto a sud. */
export const SCORPIONE: Punto = { ar: 252, dec: -32 };
export function sera(d: Date): Date {
  for (let k = 0; k < 370; k++) { const q = alle(new Date(d.getTime() + k * 864e5), 23), via = ((siderale(q) - SCORPIONE.ar + 540) % 360) - 180; if (Math.abs(via) < 1.2 && orizzonte(sole(q), siderale(q)).alt < -9) return q; }
  return d;
}
/**
 * Il momento da mostrare: adesso, se a Venezia è notte; altrimenti le dieci di sera del giorno di Venezia.
 */
export function momento(d: Date): { quando: Date; adesso: boolean } {
  if (orizzonte(sole(d), siderale(d)).alt < -7) return { quando: d, adesso: true };
  return { quando: alle(d, 22), adesso: false };
}
