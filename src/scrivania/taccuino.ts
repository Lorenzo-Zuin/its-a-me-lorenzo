/** Le sei pagine del taccuino, disegnate e scritte a tratti. Le lettere vengono da EMS Tech, un carattere a tratto singolo (scripts/scrivania/lettere.mjs). */
import lettere from './lettere.json';
import { dice, regione } from '@/testi/lingua';
import { Tracciato, arco, dentro, fitti, gira, morbida, riquadro, sposta, type P } from './tracciato';

const lingua = document.documentElement.lang, t_ = dice(lingua);
export const PAGINA: P = [640, 948];
const lunga = (testo: string, corpo: number) => [...testo].reduce((s, c) => s + (c === ' ' ? 300 : (lettere as unknown as Record<string, [number]>)[c]?.[0] ?? 378), 0) * (corpo / 1000);

class Mano extends Tracciato {
  constructor() { super(...PAGINA); }
  /** Scrive a mano, con la riga di base in y. `posto`: 0 a sinistra di x, 0,5 al centro, 1 a destra. */
  scrivi(testo: string, x: number, y: number, corpo: number, posto = 0, ruota = 0) {
    const l = lettere as unknown as Record<string, [number, ...string[]]>, k = corpo / 1000; let q = x - lunga(testo, corpo) * posto;
    for (const c of testo) {
      const [passo, ...segni] = l[c] ?? l['-']!;
      if (c === ' ') { q += 300 * k; continue; }
      for (const s of segni) { const n = s.split(' ').map(Number), p: P[] = []; for (let i = 0; i < n.length; i += 2) p.push([q + n[i]! * k, y - n[i + 1]! * k]); this.metti(ruota ? gira(fitti(p), x, y, ruota) : fitti(p), 0.4); }
      q += passo * k;
    }
    return this;
  }
}

/** I semi delle carte, centrati, alti circa 100. */
const SEMI: Record<string, P[][]> = {
  picche: [[[0, -52], [-34, -8], [-40, 12], [-28, 28], [-10, 24], [0, 10], [10, 24], [28, 28], [40, 12], [34, -8], [0, -52]], [[-2, 14], [-6, 36], [-16, 48], [16, 48], [6, 36], [2, 14]]],
  cuori: [[[0, 48], [-30, 14], [-42, -10], [-36, -34], [-18, -40], [-4, -30], [0, -16], [4, -30], [18, -40], [36, -34], [42, -10], [30, 14], [0, 48]]],
  quadri: [[[0, -52], [-15, -23], [-36, 0], [-15, 23], [0, 52], [15, 23], [36, 0], [15, -23], [0, -52]]],
  fiori: [[[-6, 10], [-24, 26], [-42, 10], [-36, -10], [-16, -10], [-22, -30], [-10, -48], [10, -48], [22, -30], [16, -10], [36, -10], [42, 10], [24, 26], [6, 10]], [[-4, 12], [-7, 36], [-16, 48], [16, 48], [7, 36], [4, 12]]],
};

// ---- Lavoro ----------------------------------------------------------------------------------------------------------------------
/** Il nome e Venezia vista dall'acqua: il campanile, la Salute, una gondola. */
function venezia(nome: string, mestiere: string) {
  const t = new Mano();
  t.scrivi(nome, 52, 142, 84); t.corallo(() => t.fine(() => t.linea([[56, 176], [190, 168], [330, 172], [476, 162]], 0.8), 5));
  t.scrivi(mestiere, 54, 232, 46);

  // Gondola, davanti a tutto
  const scafo: P[] = [[150, 772], [176, 808], [236, 838], [330, 850], [430, 844], [520, 816], [576, 764]], bordo: P[] = [[576, 764], [510, 800], [430, 820], [330, 826], [240, 816], [184, 794], [150, 772]];
  t.linea(scafo).linea(bordo); t.linea([[150, 772], [138, 748], [146, 728], [158, 736]]); t.fine(() => { for (let i = 0; i < 5; i++) t.spezzata([[141 + i * 2.2, 744 + i * 6], [127 + i * 2.2, 747 + i * 6]], 0.2); });
  t.linea([[576, 764], [588, 742], [584, 728]]);
  const pieno: P[] = [[150, 772], [176, 808], [236, 838], [330, 850], [430, 844], [520, 816], [576, 764], [510, 800], [430, 820], [330, 826], [240, 816], [184, 794]];
  t.campo(pieno, 0.62); t.copri(pieno);
  t.fine(() => { t.spezzata([[300, 824], [310, 800], [392, 800], [402, 822]]); t.spezzata([[470, 806], [560, 690]]); }, 2.8); t.copri([[300, 824], [310, 800], [392, 800], [402, 822]]);

  // Campanile
  t.spezzata([[122, 700], [122, 474]]).spezzata([[178, 474], [178, 700]]); t.scatola(115, 462, 70, 12, 2).scatola(117, 412, 66, 10, 2);
  t.spezzata([[122, 462], [122, 422]]).spezzata([[178, 422], [178, 462]]);
  t.fine(() => { for (const x of [132, 150, 168]) t.metti([[x - 6, 462], ...arco(x, 440, 6, 6, 0.5, 0.5), [x + 6, 462]]); for (const x of [136, 150, 164]) t.spezzata([[x, 486], [x, 692]], 0.5); });
  t.spezzata([[123, 412], [123, 374], [117, 374], [117, 366], [183, 366], [183, 374], [177, 374], [177, 412]]).spezzata([[122, 366], [150, 282], [178, 366]]); t.fine(() => t.spezzata([[150, 282], [150, 260]]).giro(150, 256, 4));
  t.corallo(() => t.campo([[122, 366], [150, 282], [178, 366]], 0.5, [0, 1])); t.campo([[150, 474], [178, 474], [178, 700], [150, 700]], 0.14, [0, 1]);
  t.copri([[115, 700], [115, 462], [150, 282], [185, 462], [185, 700]]);

  // Procuratie
  t.spezzata([[178, 634], [320, 634]]).spezzata([[178, 644], [320, 644]]);
  t.fine(() => { for (let i = 0; i < 5; i++) t.metti([[190 + i * 26, 700], ...arco(200 + i * 26, 668, 10, 10, 0.5, 0.5), [210 + i * 26, 700]]); });

  // La Salute: corpo, volute, tamburo, cupola, lanterna
  t.spezzata([[336, 700], [336, 606], [364, 606]]).spezzata([[500, 606], [532, 606], [532, 700]]); t.giro(356, 588, 15, 15, 0.25, 1.4).giro(508, 588, 15, 15, 0.25, -1.4);
  t.spezzata([[374, 606], [374, 546], [490, 546], [490, 606]]); t.fine(() => { for (const x of [392, 416, 448, 472]) t.metti([[x - 7, 596], ...arco(x, 570, 7, 7, 0.5, 0.5), [x + 7, 596]]); });
  t.linea([[364, 546], [368, 510], [390, 474], [432, 456], [474, 474], [496, 510], [500, 546], [500, 546]]).spezzata([[364, 546], [500, 546]]);
  t.fine(() => t.linea([[398, 546], [402, 504], [430, 458]]).linea([[466, 546], [462, 504], [434, 458]]).spezzata([[432, 546], [432, 458]]));
  t.spezzata([[418, 456], [418, 430], [446, 430], [446, 456]]).linea([[414, 430], [420, 412], [432, 404], [444, 412], [450, 430]]); t.fine(() => t.spezzata([[432, 404], [432, 384]]).spezzata([[425, 391], [439, 391]]));
  t.spezzata([[388, 640], [432, 612], [476, 640], [388, 640]]).metti([[416, 700], [416, 672], ...arco(432, 672, 16, 16, 0.5, 0.5), [448, 700]]); t.fine(() => { for (const x of [350, 392, 472, 516]) t.spezzata([[x, 648], [x, 696]]); });
  t.campo([[432, 456], [474, 474], [496, 510], [500, 546], [432, 546]], 0.2, [0, 1]);
  t.copri([[364, 700], [364, 510], [432, 456], [500, 510], [532, 606], [532, 700]]);
  t.linea([[516, 594], [522, 566], [552, 548], [582, 566], [588, 594]]).spezzata([[516, 594], [588, 594], [588, 700]]).spezzata([[546, 548], [546, 532], [558, 532], [558, 548]]); t.fine(() => t.spezzata([[552, 532], [552, 518]]).linea([[552, 548], [556, 570], [556, 594]]));

  // Acqua
  t.scopri().copri(pieno); t.linea([[40, 702], [180, 699], [330, 702], [470, 700], [604, 702]], 0.8);
  t.fine(() => { for (const [x, y, l] of [[60, 726, 70], [210, 722, 120], [404, 728, 90], [66, 758, 48], [230, 752, 96], [404, 760, 70], [80, 872, 90], [226, 884, 170], [452, 870, 100], [330, 910, 120], [150, 906, 90]] as const) t.linea(Array.from({ length: 7 }, (_, i) => [x + (l * i) / 6, y + (i % 2 ? -3 : 3)] as P), 0); });
  t.campo([[36, 702], ...morbida([[606, 702], [598, 742], [606, 800], [588, 862], [520, 890], [470, 916], [380, 910], [300, 928], [190, 914], [110, 920], [54, 884], [44, 820], [36, 702]])], 0.1, [0, 1]);
  return t;
}

/** App e siti: gli oggetti della scrivania prima di diventare veri. */
function schizzi() {
  const t = new Mano();
  t.scrivi(t_('app e siti', 'apps and sites'), 52, 122, 72);
  // Telefono con il salvadanaio
  t.scatola(70, 192, 164, 316, 26); t.fine(() => t.scatola(128, 206, 48, 12, 6));
  t.linea([[108, 360], [114, 440], [124, 468], [180, 468], [190, 440], [196, 360]]).giro(152, 360, 44, 11); t.corallo(() => { t.giro(140, 314, 17, 17, 0).giro(172, 280, 17, 17, 0.2).giro(136, 252, 13, 13, 0.4); t.campo(arco(140, 314, 17, 17, 0, 1), 0.3).campo(arco(172, 280, 17, 17, 0, 1), 0.3).campo(arco(136, 252, 13, 13, 0, 1), 0.3); });
  t.campo([[108, 360], [114, 440], [124, 468], [180, 468], [190, 440], [196, 360]], 0.16, [0, -1]); t.scrivi('Bucklet', 152, 566, 50, 0.5);
  // Portatile con il cerchio della danza aerea
  t.scatola(300, 206, 274, 182, 14).spezzata([[274, 392], [600, 392], [586, 412], [288, 412], [274, 392]]); t.fine(() => t.spezzata([[410, 392], [416, 399], [458, 399], [464, 392]]));
  t.corallo(() => t.spezzata([[437, 207], [437, 262]]).giro(437, 306, 44, 44, -0.25)); t.campo([[300, 206], [574, 206], [574, 388], [300, 388]], 0.07, [0, 1]); t.scrivi('ZENIT Lab', 437, 470, 50, 0.5);
  // Tovagliolo con il segno dei piatti
  const orlo: P[] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 10; j++) { const u = -84 + 168 * (j / 10), r = j % 2 ? 84 : 79; orlo.push([[u, -r], [r, u], [-u, r], [-r, -u]][i] as P); }
  const tov = gira(sposta([...orlo, orlo[0]!], 150, 726), 150, 726, -0.1); t.spezzata(tov); t.corallo(() => { for (let i = 0; i < 4; i++) t.linea([[112 + i * 23, 692 - i * 2], [109 + i * 23, 758 - i * 2]]); t.linea([[92, 748], [202, 698]]); t.campo(tov, 0.12); });
  t.scrivi('Napkin', 150, 878, 50, 0.5);
  // Tablet con il documento annotato
  const nota = riquadro(492, 588, 92, 50, 12); t.copri(nota).scatola(330, 540, 214, 272, 18).scopri(); t.fine(() => { for (const [y, l] of [[590, 120], [614, 132], [638, 96], [698, 128], [722, 110], [746, 132], [770, 70]] as const) t.linea([[354, y], [354 + l / 2, y + 1.5], [354 + l, y]]); });
  t.corallo(() => { t.campo([[350, 654], [470, 652], [470, 680], [350, 682]], 0.36); t.linea([[354, 667], [410, 669], [466, 666]]); t.linea([[474, 666], [500, 660], [512, 640]]); t.metti(nota); }); t.fine(() => t.spezzata([[508, 606], [566, 606]]).spezzata([[508, 621], [548, 621]]));
  t.scrivi('Docs Review', 437, 878, 50, 0.5);
  return t;
}

// ---- Scienza ---------------------------------------------------------------------------------------------------------------------
/** Elementi medi delle orbite (Standish, JPL): semiasse, eccentricità, longitudine media, perielio; e quanto cambiano in un secolo gli ultimi due. */
const PIANETI: [e: number, L: number, w: number, dL: number, dw: number][] = [
  [0.20563593, 252.2503235, 77.45779628, 149472.67411175, 0.16047689], [0.00677672, 181.9790995, 131.60246718, 58517.81538729, 0.00268329], [0.01671123, 100.46457166, 102.93768193, 35999.37244981, 0.32327364],
  [0.0933941, -4.55343205, -23.94362959, 19140.30268499, 0.44441088], [0.04838624, 34.39644051, 14.72847983, 3034.74612775, 0.21252668], [0.05386179, 49.95424423, 92.59887831, 1222.49362201, -0.41897216],
];
const giorni = (d: Date) => d.getTime() / 864e5 - 10957.5; // dal mezzogiorno del primo gennaio 2000
/** La longitudine di un pianeta attorno al sole, in radianti. */
export function dove(i: number, d: Date) {
  const [e, L, w, dL, dw] = PIANETI[i]!, T = giorni(d) / 36525, p = ((w + dw * T) * Math.PI) / 180, M = ((L + dL * T) * Math.PI) / 180 - p; let E = M;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)) + p;
}
/** La fase della luna: 0 nuova, 0,5 piena. */
export const fase = (d: Date) => { const k = (giorni(d) - 5.26) / 29.530588853; return k - Math.floor(k); };

/** I pianeti dove sono oggi, visti da nord, e la luna di stasera. */
function cielo(oggi: Date) {
  const t = new Mano(), terra = t_('Terra', 'Earth'), cx = 320, cy = 408, raggi = [60, 98, 140, 184, 232, 280], corpi = [6, 9, 11, 8, 21, 16];
  t.scrivi(oggi.toLocaleDateString(regione(lingua), { day: 'numeric', month: 'long', year: 'numeric' }), 52, 104, 54);
  t.corallo(() => { t.giro(cx, cy, 21, 21); t.campo(arco(cx, cy, 21, 21, 0, 1), 0.45); t.fine(() => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; t.spezzata([[cx + Math.cos(a) * 28, cy + Math.sin(a) * 28], [cx + Math.cos(a) * 38, cy + Math.sin(a) * 38]], 0.2); } }); });
  const posti = raggi.map((r, i) => { const a = -dove(i, oggi); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a] as const; });
  // Il nome della Terra si scrive dalla parte libera del pianeta, e le orbite si interrompono sotto la parola.
  const [tx, ty] = posti[2]!, destra = tx < cx + 120, sx = destra ? tx + 20 : tx - 20 - lunga(terra, 44);
  raggi.forEach((r, i) => {
    const [x, y, a] = posti[i]!, q = corpi[i]!; t.scopri().copri(arco(x, y, q + 3, q + 3, 0, 1)); if (i > 0 && i < 5) t.copri(riquadro(sx - 5, ty - 26, lunga(terra, 44) + 10, 38, 8));
    t.fine(() => t.giro(cx, cy, r, r, a / Math.PI / 2 + 0.01, 0.98), 2.2); t.scopri();
    const corpo = () => {
      t.giro(x, y, q, q, 0); const b = arco(x, y, q, q, 0, 1);
      if (i === 4) t.fine(() => { for (const k of [-0.35, 0.1, 0.5]) { const m = Math.sqrt(1 - k * k) * q; t.linea([[x - m, y + k * q], [x, y + k * q + 2], [x + m, y + k * q]], 0.2); } }, 1.9);
      else if (i === 5) { t.copri(gira(arco(x, y, q, q, 0.5, 0.5), x, y, -0.3)).giro(x, y, q * 1.95, q * 0.55, 0.02, 1, -0.3).scopri(); t.campo(b, 0.2); } else t.campo(b, i === 2 ? 0.55 : 0.4);
    };
    if (i === 2) t.corallo(corpo); else corpo();
  });
  t.corallo(() => t.scrivi(terra, sx, ty + 11, 44));
  // Luna: il bordo della luce è mezza ellisse, a destra finché cresce.
  const f = fase(oggi), x = 132, y = 820, r = 74, cresce = f < 0.5, m = Math.cos(f * Math.PI * 2) * r * (cresce ? 1 : -1); t.giro(x, y, r);
  const buio: P[] = cresce ? [...arco(x, y, r, r, 0.25, 0.5), ...arco(x, y, Math.abs(m), r, -0.25, m > 0 ? 0.5 : -0.5)] : [...arco(x, y, r, r, 0.25, -0.5), ...arco(x, y, Math.abs(m), r, -0.25, m > 0 ? 0.5 : -0.5)];
  if (f > 0.03 && f < 0.47 || f > 0.53 && f < 0.97) t.fine(() => t.ombreggia(buio, 9)); if (f <= 0.47 || f >= 0.53) t.campo(buio, 0.2);
  t.fine(() => { for (const [a, b, c] of [[24, -26, 13], [-14, 8, 9], [30, 22, 7], [2, -46, 6]] as const) if (!dentro([x + a, y + b], buio)) t.giro(x + a, y + b, c, c * 0.8); });
  const nome = f < 0.035 || f > 0.965 ? t_('nuova', 'new') : Math.abs(f - 0.5) < 0.035 ? t_('piena', 'full') : cresce ? t_('crescente', 'waxing') : t_('calante', 'waning');
  t.scrivi(t_('luna', 'moon'), 250, 812, 56).scrivi(nome, 250, 868, 56);
  return t;
}

/** Un prisma che apre la luce, e la molecola della caffeina. */
function materia() {
  const t = new Mano(), A: P = [286, 96], B: P = [160, 316], C: P = [412, 316];
  t.spezzata([A, B, C, A]); t.fine(() => t.spezzata([[286, 122], [182, 303], [390, 303], [286, 122]], 0.3), 1.6); t.campo([A, B, C], 0.1, [0, 1]);
  const e: P = [213, 223]; t.spezzata([[40, 262], e], 0.6);
  const ventaglio = Array.from({ length: 7 }, (_, i) => [[348 + i * 4.6, 204 + i * 8] as P, [606, 214 + i * 27] as P] as const);
  t.corallo(() => t.campo([ventaglio[0]![0], ventaglio[0]![1], ventaglio[3]![1], ventaglio[3]![0]], 0.3, [1, 0])); t.campo([ventaglio[3]![0], ventaglio[3]![1], ventaglio[6]![1], ventaglio[6]![0]], 0.26, [1, 0]);
  ventaglio.forEach(([p, q], i) => { const f = () => t.spezzata([e, p, q], 0.3); t.fine(() => (i < 3 ? t.corallo(f) : f())); });
  t.scrivi(t_('luce', 'light'), 48, 232, 46);

  // Caffeina. Anello a sei: 0 in basso a destra, poi in senso orario. Gli atomi con la lettera lasciano spazio al segno.
  const R = 82, cx = 236, cy = 612, v = (i: number, k = R): P => [cx + k * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), cy + k * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)];
  const legame = (p: P, q: P, da = 0, al = 0, doppio = 0) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]), u: P = [(q[0] - p[0]) / d, (q[1] - p[1]) / d], n: P = [-u[1] * doppio, u[0] * doppio];
    const x: P = [p[0] + u[0] * da, p[1] + u[1] * da], y: P = [q[0] - u[0] * al, q[1] - u[1] * al];
    t.spezzata([x, y]); if (doppio) t.spezzata([[y[0] + n[0] - u[0] * 7, y[1] + n[1] - u[1] * 7], [x[0] + n[0] + u[0] * 7, x[1] + n[1] + u[1] * 7]]);
  };
  const c4 = v(0), n3 = v(1), c2 = v(2), n1 = v(3), c6 = v(4), c5 = v(5), g = 21, c8: P = [cx + R * 2.12, cy], n7: P = [cx + R * 1.68, cy - R * 0.79], n9: P = [cx + R * 1.68, cy + R * 0.79];
  legame(c4, n3, 0, g); legame(n3, c2, g, 0); legame(c2, n1, 0, g); legame(n1, c6, g, 0); legame(c6, c5); legame(c5, c4, 0, 0, 10);
  legame(c5, n7, 0, g); legame(n7, c8, g, 0); legame(c8, n9, 0, g, 9); legame(n9, c4, g, 0);
  const oltre = (p: P, k: number): P => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k], o6 = oltre(c6, 1.86), o2 = oltre(c2, 1.86), m1 = oltre(n1, 1.8), m3 = oltre(n3, 1.76), m7: P = [n7[0] + 40, n7[1] - 66];
  legame(c6, o6, 0, 20, 9); legame(c2, o2, 0, 20, 9); legame(n1, m1, g, 22); legame(n3, m3, g, 22); legame(n7, m7, g, 22);
  for (const p of [n1, n3, n7, n9]) t.scrivi('N', p[0], p[1] + 14, 40, 0.5);
  t.corallo(() => { for (const p of [o6, o2]) { t.giro(p[0], p[1], 13, 14, -0.25); t.campo(arco(p[0], p[1], 13, 14, 0, 1), 0.3); } });
  const metile = (p: P, posto: number) => { const l = lunga('CH', 40); t.scrivi('CH', p[0] - l * posto, p[1] + 14, 40).scrivi('3', p[0] - l * posto + l + 1, p[1] + 22, 26); };
  metile(m1, 0.8); metile(m3, 0.3); metile(m7, 0.3);
  t.scrivi(t_('caffeina', 'caffeine'), 52, 884, 66);
  let q = 352; t.corallo(() => { for (const [a, n] of [['C', '8'], ['H', '10'], ['N', '4'], ['O', '2']] as const) { t.scrivi(a, q, 882, 44); q += lunga(a, 44) + 1; t.scrivi(n, q, 892, 28); q += lunga(n, 28) + 5; } });
  return t;
}

// ---- Tempo libero ----------------------------------------------------------------------------------------------------------------
/** La batteria di fronte e una battuta da suonare. */
function tamburi() {
  const t = new Mano().scrivi(t_('batteria', 'drums'), 52, 122, 72), suolo = 624, G = 58; // G: quanto scende tutto il disegno
  // Un tamburo visto un po' dall'alto: pelle, fianchi, fondo, tiranti.
  const tamburo = (x: number, y: number, rx: number, ry: number, h: number, tiranti = 4) => {
    const sotto = arco(x, y + h, rx, ry, 0, 0.5), forma: P[] = [[x - rx, y], ...arco(x, y, rx, ry, 0.5, 0.5), ...sotto];
    t.giro(x, y, rx, ry, 0).metti([[x + rx, y], ...sotto, [x - rx, y]]); t.fine(() => { t.metti(arco(x, y + 8, rx, ry, 0.02, 0.46)); for (let i = 0; i < tiranti; i++) { const a = 0.08 + (0.34 * (i + 0.5)) / tiranti, c = Math.cos(a * Math.PI * 2) * rx, s = Math.sin(a * Math.PI * 2) * ry; t.spezzata([[x + c, y + s + 12], [x + c, y + s + h - 4]], 0.2); } }, 2);
    t.corallo(() => t.campo([[x - rx, y], ...arco(x, y, rx, ry, 0.5, -0.5), [x + rx, y + h], ...sotto], 0.3)); t.copri(forma);
  };
  const piatto = (x: number, y: number, rx: number, ry: number, ruota: number) => { const e = arco(x, y, rx, ry, 0, 1, ruota); t.giro(x, y, rx, ry, 0.1, 1.02, ruota); t.fine(() => t.giro(x, y - 1, rx * 0.2, ry * 0.42, 0, 1, ruota).giro(x, y, rx * 0.62, ry * 0.62, 0.05, 0.4, ruota)); t.campo(e, 0.16); t.copri(e); };
  tamburo(520, 416 + G, 72, 18, 106); tamburo(128, 398 + G, 66, 16, 40);
  t.giro(322, 446 + G, 112, 112, -0.25); t.fine(() => t.giro(322, 446 + G, 98, 98, 0.1)); t.corallo(() => { t.giro(322, 446 + G, 40, 40, 0.5); t.campo(arco(322, 446 + G, 40, 40, 0, 1), 0.34); t.campo([...arco(322, 446 + G, 112, 112, 0, 1), ...arco(322, 446 + G, 98, 98, 1, -1)], 0.36); }); t.copri(arco(322, 446 + G, 112, 112, 0, 1));
  tamburo(258, 268 + G, 62, 17, 58); tamburo(390, 268 + G, 62, 17, 58);
  piatto(172, 152 + G, 82, 13, -0.16); piatto(498, 166 + G, 94, 15, 0.14); piatto(68, 330 + G, 50, 8, 0); piatto(68, 341 + G, 50, 8, 0);
  t.spezzata([[172, 152 + G], [201, 300 + G], [201, suolo - 30]]).spezzata([[182, suolo], [201, suolo - 30], [220, suolo]]).spezzata([[498, 166 + G], [441, 330 + G], [441, suolo]]).spezzata([[322, 336 + G], [322, 300 + G]]);
  for (const [x, y, l] of [[68, 341 + G, 30], [128, 440 + G, 36]] as const) t.spezzata([[x, y], [x, suolo - 44]]).spezzata([[x - l, suolo], [x, suolo - 44], [x + l, suolo]]);
  t.spezzata([[232, 512 + G], [206, suolo]]).spezzata([[412, 512 + G], [438, suolo]]); for (const x of [462, 520, 578]) t.spezzata([[x, 524 + G], [x, suolo]]);
  t.scopri(); t.fine(() => t.linea([[30, suolo + 2], [200, suolo], [420, suolo + 3], [610, suolo]], 0.6));

  // Una battuta: charleston sugli ottavi, rullante su due e quattro, cassa su uno, tre e subito dopo.
  const y0 = 752, x0 = 52, largo = 540, passo = 61, nota = (x: number, y: number) => { t.giro(x, y, 11, 8, 0, 1, -0.3); t.campo(arco(x, y, 11, 8, 0, 1, -0.3), 0.8); };
  t.fine(() => { for (let i = 0; i < 5; i++) t.linea([[x0, y0 + i * 20], [x0 + largo / 2, y0 + i * 20 + 1], [x0 + largo, y0 + i * 20]], 0.4); }); t.spezzata([[x0 + largo, y0], [x0 + largo, y0 + 80]]);
  for (let i = 0; i < 8; i++) {
    const x = x0 + 44 + i * passo;
    t.spezzata([[x - 9, y0 - 19], [x + 9, y0 - 1]]).spezzata([[x + 9, y0 - 19], [x - 9, y0 - 1]]).spezzata([[x + 9, y0 - 14], [x + 9, y0 - 66]]); if (i % 2) t.fine(() => t.spezzata([[x + 9 - passo, y0 - 66], [x + 9, y0 - 66]]), 6);
    if (i === 2 || i === 6) nota(x, y0 + 30); if (i === 0 || i === 4 || i === 5) nota(x, y0 + 70);
  }
  // In inglese il mezzo tempo si segna con un più.
  const mezzo = (x: number) => { if (lingua === 'en') t.spezzata([[x - 9, y0 + 130], [x + 9, y0 + 130]]).spezzata([[x, y0 + 121], [x, y0 + 139]]); else t.scrivi('e', x, y0 + 142, 44, 0.5); };
  t.corallo(() => { for (let i = 0; i < 8; i++) if (i % 2) mezzo(x0 + 44 + i * passo); else t.scrivi(String(i / 2 + 1), x0 + 44 + i * passo, y0 + 142, 56, 0.5); });
  return t;
}

/** Quattro carte in mano, un dado, un mattoncino, le monete, tastiera e mouse. */
function giochi() {
  const t = new Mano().scrivi(t_('giochi', 'games'), 52, 122, 72), seme = (n: string, x: number, y: number, k: number, r: number) => { const f = () => { for (const p of SEMI[n]!) { const q = gira(sposta(p, x, y, k), x, y, r); if (n === 'quadri') t.spezzata(q, 0.2); else t.linea(q, 0.2); t.campo(q, n === 'picche' || n === 'fiori' ? 0.72 : 0.62, [0, 1], 240); } }; if (n === 'cuori' || n === 'quadri') t.corallo(f); else f(); };
  // La mano: la carta più a destra sta sopra le altre.
  const px = 316, py = 940, l = 184, a = 262, lontano = 612, mano: [string, string][] = [['A', 'picche'], ['K', 'cuori'], ['7', 'fiori'], ['10', 'quadri']];
  for (let i = 3; i >= 0; i--) {
    const r = (i - 1.5) * 0.155, su = (x: number, y: number): P => gira([[px + x, py - lontano + y]], px, py, r)[0]!, carta = gira(riquadro(px - l / 2, py - lontano - a / 2, l, a, 16), px, py, r), [v, s] = mano[i]!;
    t.metti(carta); const n = su(-66, -78), sotto = su(-64, -48); t.scrivi(v, n[0], n[1], v === '10' ? 46 : 56, 0.5, r); seme(s, sotto[0], sotto[1], 0.3, r);
    if (i === 3) { const c = su(6, 14); seme(s, c[0], c[1], 1.15, r); }
    t.copri(gira(riquadro(px - l / 2 - 6, py - lontano - a / 2 - 9, l + 9, a + 14, 20), px, py, r)); // un filo più grande: gli angoli di dietro non spuntano
  }
  t.scopri();
  // Dado: tre facce, i punti schiacciati come le facce
  const dx = 118, dy = 650, q = 62, u: P = [q * 0.87, q * 0.5], w: P = [-q * 0.87, q * 0.5], su = (o: P, a1: P, b1: P, s: number, m: number): P => [o[0] + a1[0] * s + b1[0] * m, o[1] + a1[1] * s + b1[1] * m], O: P = [dx, dy];
  t.spezzata([su(O, u, w, 0, 0), [dx + u[0], dy - u[1]], [dx, dy - q], [dx + w[0], dy - w[1]], O, [dx, dy + q], [dx + w[0], dy + w[1]], [dx + w[0], dy - w[1]]]).spezzata([[dx, dy + q], [dx + u[0], dy + u[1]], [dx + u[0], dy - u[1]]]);
  t.corallo(() => t.campo([O, [dx + u[0], dy - u[1]], [dx + u[0], dy + u[1]], [dx, dy + q]], 0.3));
  const punto = (c: P, e1: P, e2: P) => { const p: P[] = Array.from({ length: 14 }, (_, i) => { const g = (i / 13) * Math.PI * 2; return [c[0] + (e1[0] * Math.cos(g) + e2[0] * Math.sin(g)) * 0.1, c[1] + (e1[1] * Math.cos(g) + e2[1] * Math.sin(g)) * 0.1]; }); t.metti(p); t.campo(p, 0.9, [1, 0], 60); };
  const sopra: P[] = [[dx, dy - q], [q * 0.87, q * 0.5], [-q * 0.87, q * 0.5]], sin: P[] = [[dx + w[0], dy - w[1]], [q * 0.87, q * 0.5], [0, q]], des: P[] = [O, [q * 0.87, -q * 0.5], [0, q]];
  t.fine(() => { for (const [f, m] of [[sopra, [[0.5, 0.5]]], [sin, [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]]], [des, [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]]]] as [P[], P[]][]) for (const [s, n] of m) punto(su(f[0]!, f[1]!, f[2]!, s, n), f[1]!, f[2]!); });
  // Mattoncino: due per due, con lo stesso scorcio del dado. I bottoni davanti coprono quelli dietro.
  const m = 34, alto = 41, bot = 8, rx = m * 0.38, ry = m * 0.22, mat = (i: number, j: number, h = 0): P => [298 + (i - j) * 0.87 * m, 590 + (i + j) * 0.5 * m - h];
  for (const [i, j] of [[1.5, 1.5], [1.5, 0.5], [0.5, 1.5], [0.5, 0.5]] as P[]) {
    const [x, y] = mat(i, j, bot), fianco: P[] = [[x - rx, y], [x - rx, y + bot], ...arco(x, y + bot, rx, ry, 0.5, -0.5), [x + rx, y]];
    t.giro(x, y, rx, ry, 0).metti(fianco); t.copri(arco(x, y, rx, ry, 0, 1)); t.copri(fianco);
  }
  const giuL = mat(0, 2, -alto), giuC = mat(2, 2, -alto), giuR = mat(2, 0, -alto);
  t.spezzata([mat(0, 0), mat(2, 0), mat(2, 2), mat(0, 2), mat(0, 0)]).spezzata([mat(0, 2), giuL, giuC, giuR, mat(2, 0)]).spezzata([mat(2, 2), giuC]);
  t.corallo(() => { t.campo([mat(0, 0), mat(2, 0), mat(2, 2), mat(0, 2)], 0.2); t.campo([mat(0, 2), mat(2, 2), giuC, giuL], 0.36); t.campo([mat(2, 2), mat(2, 0), giuR, giuC], 0.62); }); t.scopri();
  // Monete
  const mx = 486; for (let i = 0; i < 4; i++) { const y = 660 + i * 17, x = mx + [0, 5, -3, 2][i]!; if (!i) { t.giro(x, y, 60, 19, 0); t.fine(() => t.giro(x, y, 47, 14, 0.2)); t.copri(arco(x, y, 60, 19, 0, 1)); } t.metti([[x - 60, y], [x - 60, y + 15], ...arco(x, y + 15, 60, 19, 0.5, -0.5), [x + 60, y]]); t.fine(() => { for (let k = 0; k < 9; k++) { const g = 0.06 + k * 0.0475, c = Math.cos(g * Math.PI * 2) * 60, s = Math.sin(g * Math.PI * 2) * 19; t.spezzata([[x + c, y + s + 3], [x + c, y + s + 12]], 0.1); } }, 1.6); t.copri([[x - 60, y], ...arco(x, y + 15, 60, 19, 0.5, -0.5), [x + 60, y]]); }
  t.scopri(); t.corallo(() => t.campo([[mx - 60, 660], ...arco(mx, 726, 60, 19, 0.5, -0.5), [mx + 60, 660], ...arco(mx, 660, 60, 19, 1, -0.5)], 0.22));
  // Tastiera e mouse: i quattro tasti per muoversi sono corallo.
  const kx = 52, ky = 776, file = [[0, ...Array<number>(11).fill(1), 1.5], [1.5, ...Array<number>(10).fill(1), 1], [1.8, ...Array<number>(9).fill(1), 1.7], [1.25, 1.25, 6.4, 1.25, 1.25, 1.1]]; file[0]!.shift();
  t.scatola(kx, ky, 398, 140, 15); t.fine(() => {
    file.forEach((f, i) => { const u = (374 - (f.length - 1) * 5) / f.reduce((c, x) => c + x, 0); let x = kx + 12; f.forEach((largo, j) => {
      const tasto = riquadro(x, ky + 12 + i * 30, largo * u, 25, 5), muove = (i === 1 && j === 2) || (i === 2 && j > 0 && j < 4); x += largo * u + 5;
      if (muove) t.corallo(() => { t.metti(tasto); t.campo(tasto, 0.55, [1, 0], 60); }); else t.metti(tasto);
    }); });
  }, 1.9);
  const topo = arco(528, 852, 38, 60, -0.25, 1); t.metti(topo); t.campo(topo, 0.12, [0, 1]); t.linea([[528, 792], [526, 774], [540, 762], [562, 764], [588, 752]]);
  t.fine(() => t.linea([[491, 842], [528, 850], [565, 842]]).spezzata([[528, 792], [528, 806]])); const rotella = riquadro(521, 808, 14, 28, 7); t.corallo(() => { t.metti(rotella); t.campo(rotella, 0.6, [0, 1], 60); });
  return t;
}

/** Le sei pagine, sinistra e destra di ogni apertura. */
export const pagine = (nome: string, mestiere: string, oggi: Date): (() => Mano)[] => [() => venezia(nome, mestiere), schizzi, () => cielo(oggi), materia, tamburi, giochi];
