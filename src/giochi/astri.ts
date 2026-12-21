/**
 * Posizioni eliocentriche dei pianeti: elementi kepleriani approssimati del JPL (E. M. Standish), validi dal 1800 al 2050,
 * con errori sotto il grado. Fase della Luna: serie breve di Meeus sull'elongazione.
 */
const RAD = Math.PI / 180;
const secoli = (d: Date) => (d.getTime() / 86_400_000 + 2440587.5 - 2451545) / 36525;

/** a, e, L, longitudine del perielio, longitudine del nodo, inclinazione; poi le variazioni per secolo */
type Elementi = [number, number, number, number, number, number, number, number, number, number, number, number];
export const PIANETI: { nome: string; colore: string; raggio: number; el: Elementi }[] = [
  { nome: 'Mercurio', colore: '#b9b2a6', raggio: 4, el: [0.38709927, 0.20563593, 252.2503235, 77.45779628, 48.33076593, 7.00497902, 0.00000037, 0.00001906, 149472.67411175, 0.16047689, -0.12534081, -0.00594749] },
  { nome: 'Venere', colore: '#f0d9a0', raggio: 6, el: [0.72333566, 0.00677672, 181.9790995, 131.60246718, 76.67984255, 3.39467605, 0.0000039, -0.00004107, 58517.81538729, 0.00268329, -0.27769418, -0.0007889] },
  { nome: 'Terra', colore: '#6fb7ff', raggio: 6.5, el: [1.00000261, 0.01671123, 100.46457166, 102.93768193, 0, -0.00001531, 0.00000562, -0.00004392, 35999.37244981, 0.32327364, 0, -0.01294668] },
  { nome: 'Marte', colore: '#ff8a5c', raggio: 5, el: [1.52371034, 0.0933941, -4.55343205, -23.94362959, 49.55953891, 1.84969142, 0.00001847, 0.00007882, 19140.30268499, 0.44441088, -0.29257343, -0.00813131] },
  { nome: 'Giove', colore: '#e8b98a', raggio: 11, el: [5.202887, 0.04838624, 34.39644051, 14.72847983, 100.47390909, 1.30439695, -0.00011607, -0.00013253, 3034.74612775, 0.21252668, 0.20469106, -0.00183714] },
  { nome: 'Saturno', colore: '#f2dc9c', raggio: 9.5, el: [9.53667594, 0.05386179, 49.95424423, 92.59887831, 113.66242448, 2.48599187, -0.0012506, -0.00050991, 1222.49362201, -0.41897216, -0.28867794, 0.00193609] },
  { nome: 'Urano', colore: '#9fe4e4', raggio: 7.5, el: [19.18916464, 0.04725744, 313.23810451, 170.9542763, 74.01692503, 0.77263783, -0.00196176, -0.00004397, 428.48202785, 0.40805281, 0.04240589, -0.00242939] },
  { nome: 'Nettuno', colore: '#7f9dff', raggio: 7.5, el: [30.06992276, 0.00859048, -55.12002969, 44.96476227, 131.78422574, 1.77004347, 0.00026291, 0.00005105, 218.45945325, -0.32241464, -0.00508664, 0.00035372] },
];

/** Longitudine eclittica eliocentrica in radianti. */
export function longitudine(el: Elementi, data: Date): number {
  const T = secoli(data);
  const [, e, L, peri, nodo, inc] = [0, 1, 2, 3, 4, 5].map((i) => el[i]! + el[i + 6]! * T) as [number, number, number, number, number, number];
  const M = ((((L - peri) % 360) + 540) % 360 - 180) * RAD;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  const u = v + (peri - nodo) * RAD;
  return Math.atan2(Math.sin(u) * Math.cos(inc * RAD), Math.cos(u)) + nodo * RAD;
}

/** Elongazione della Luna dal Sole, in gradi da 0 a 360: 0 nuova, 180 piena. */
export function elongazione(data: Date): number {
  const T = secoli(data), s = (g: number) => Math.sin(g * RAD);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, Ml = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const luna = 6.289 * s(Ml) + 1.274 * s(2 * D - Ml) + 0.658 * s(2 * D) + 0.214 * s(2 * Ml) - 0.186 * s(M) - 0.114 * s(2 * F);
  const sole = 1.915 * s(M) + 0.02 * s(2 * M);
  return ((D + luna - sole) % 360 + 360) % 360;
}

export function nomeFase(g: number): string {
  if (g < 7 || g > 353) return 'nuova';
  if (g < 83) return 'crescente';
  if (g < 97) return 'al primo quarto';
  if (g < 173) return 'gibbosa crescente';
  if (g < 187) return 'piena';
  if (g < 263) return 'gibbosa calante';
  if (g < 277) return 'all’ultimo quarto';
  return 'calante';
}
