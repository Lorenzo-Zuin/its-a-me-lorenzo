/** Le immagini che la pagina disegna da sé: le carte, il biglietto da visita, il blocco schermo. */
import segno from '@/marchio/segno.json';
import colori from '@/marchio/colori.json';
import auditFix from '@phosphor-icons/core/assets/fill/seal-check-fill.svg?raw';
import flow from '@phosphor-icons/core/assets/fill/flow-arrow-fill.svg?raw';
import orchestra from '@phosphor-icons/core/assets/fill/tree-structure-fill.svg?raw';
import plancia from '@phosphor-icons/core/assets/fill/gauge-fill.svg?raw';
import recap from '@phosphor-icons/core/assets/fill/list-checks-fill.svg?raw';
import scrittura from '@phosphor-icons/core/assets/fill/pencil-line-fill.svg?raw';
import { regione } from '@/testi/lingua';
import { Tracciato, type P } from './tracciato';
const NERO = '600', TESTO = '450';
const tela = (l: number, a: number) => { const c = document.createElement('canvas'); c.width = l; c.height = a; return [c, c.getContext('2d')!] as const; };

export const caratteri = () => Promise.all([document.fonts.load(`${NERO} 80px Outfit`), document.fonts.load(`${TESTO} 40px Outfit`)]);

/** Il logo a tre strati, con il centro in x e y. `k`: pixel per unità del disegno. */
export function marchio(c: CanvasRenderingContext2D, x: number, y: number, k: number, tinte: { dietro: string; centro: string; davanti: string }) {
  for (const [n, g] of [['dietro', -4], ['centro', 4], ['davanti', 0]] as const) { c.save(); c.translate(x, y); c.scale(k, k); c.rotate((g * Math.PI) / 180); c.translate(-120, -130); c.fillStyle = tinte[n]; c.fill(new Path2D(segno[n].d), 'evenodd'); c.restore(); }
}

/** Il telefono bloccato: l'ora vera e il logo. */
export function blocco(su: HTMLCanvasElement | null) {
  const l = 512, a = 1106, c = su ?? tela(l, a)[0], x = c.getContext('2d')!, ora = new Date();
  const f = x.createLinearGradient(0, 0, l * 0.4, a); f.addColorStop(0, '#17558f'); f.addColorStop(1, colori.notte); x.fillStyle = f; x.fillRect(0, 0, l, a);
  x.fillStyle = '#f2f8fc'; x.textAlign = 'center'; x.font = `500 172px Outfit`; x.fillText(ora.toLocaleTimeString(regione(document.documentElement.lang), { hour: '2-digit', minute: '2-digit' }), l / 2, 300);
  x.font = `450 40px Outfit`; x.fillText(ora.toLocaleDateString(regione(document.documentElement.lang), { weekday: 'long', day: 'numeric', month: 'long' }), l / 2, 128);
  marchio(x, l / 2, a * 0.66, 0.98, colori.tessera);
  return c;
}

/** Le sei carte dei plugin: fondo, inchiostro e figura. Le figure vengono da Phosphor Icons (licenza MIT). */
const CARTE: Record<string, [fondo: string, inchiostro: string, figura: string]> = {
  recap: [colori.muro, colori.tessera.dietro, recap], flow: [colori.accento, colori.notte, flow], orchestra: ['#f7fafc', colori.muro, orchestra],
  plancia: [colori.tessera.centro, colori.notte, plancia], 'audit-fix': [colori.notte, colori.accento, auditFix], 'scrittura-testi': [colori.tessera.dietro, colori.muro, scrittura],
};
/** Sei facce di carta in una sola immagine, tre per riga. */
export function facce(nomi: string[]) {
  const l = 448, a = 625, [c, x] = tela(l * 3, a * 2);
  nomi.forEach((n, i) => {
    const [fondo, inchiostro, figura] = CARTE[n] ?? ['#f7fafc', colori.muro, ''];
    x.save(); x.translate((i % 3) * l, Math.floor(i / 3) * a); x.beginPath(); x.rect(0, 0, l, a); x.clip();
    x.fillStyle = fondo; x.fillRect(0, 0, l, a); x.fillStyle = inchiostro;
    let k = 62; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = `${NERO} ${k}px Outfit`; const m = x.measureText(n).width; if (m > l - 84) { k *= (l - 84) / m; x.font = `${NERO} ${k}px Outfit`; }
    x.fillText(n, 36, 86);
    // La figura è disegnata in un quadrato di 256 unità, in basso a sinistra: la carta accanto copre il bordo destro.
    x.translate(18, a - 372); x.scale(1.36, 1.36); for (const [, d] of figura.matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(d));
    x.restore();
  });
  return c;
}

export type Riquadro = [x: number, y: number, l: number, a: number];
export const BIGLIETTO = [1100, 700] as const;
/** Il lato del biglietto con i contatti, e dove sta ogni collegamento. */
export function biglietto(chi: { nome: string; mestiere: string; luogo: string }, righe: { nome: string; testo: string }[]) {
  const [l, a] = BIGLIETTO, m = 80, R = 118, [c, x] = tela(l, a), riquadri: Riquadro[] = [];
  x.fillStyle = '#f7fafc'; x.fillRect(0, 0, l, a);
  x.fillStyle = colori.muro; x.font = `${NERO} 112px Outfit`; x.fillText(chi.nome, m - 6, m + 86);
  x.fillStyle = '#35566f'; x.font = `${TESTO} 48px Outfit`; x.fillText(`${chi.mestiere}, ${chi.luogo}`, m, m + 164);
  righe.forEach((r, i) => {
    const y = a - m - 6 - (righe.length - 1 - i) * R, prima = i ? 0 : 24, ultima = i < righe.length - 1 ? 0 : 24; // la zona da toccare è alta quanto un dito anche sul telefono
    x.fillStyle = colori.muro; x.font = `${NERO} 62px Outfit`; x.fillText(r.nome, m, y); const w = x.measureText(r.nome).width + 26;
    x.font = `${TESTO} 62px Outfit`; x.fillStyle = '#14697d'; x.fillText(r.testo, m + w, y); const t = x.measureText(r.testo).width; x.fillRect(m + w, y + 13, t, 4);
    riquadri.push([m - 28, y - 80 - prima, w + t + 56, R + prima + ultima]);
  });
  marchio(x, l - m - 84, a - m - 88, 0.7, colori.chiaro);
  return { c, riquadri };
}

/** I colori di Napkin: la carta e la penna. Il suo sito è chiaro anche con il sistema in modalità scura. */
export const NAPKIN = { carta: '#ffb9cc', penna: '#1f35c7' };
/** Il segno di Napkin, cinque tratti di penna. Rosso: il momento in cui passa la penna; blu: l'inchiostro. */
export function napkin() {
  const L = 512, t = new Tracciato(L, L, 40), g = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const d of ['M9.4 7.2C8.7 15 9 24.5 8.1 34.2', 'M17.3 5.8c-.1 9.4-.9 18.2-.7 27.6', 'M25.2 7.4c-.7 8.8-.4 17.6-1.3 26.4', 'M33 6.2c-.3 9-1 18-1.1 27.8', 'M2.8 29.4C14.5 23.8 27 16.8 39.6 11']) {
    g.setAttribute('d', d); const n = g.getTotalLength(), p: P[] = []; for (let i = 0; i <= 8; i++) { const q = g.getPointAtLength((n * i) / 8); p.push([(q.x - 21.2) * 11 + L / 2, (q.y - 20) * 11 + L / 2]); }
    t.linea(p, 0);
  }
  return t.immagine();
}
