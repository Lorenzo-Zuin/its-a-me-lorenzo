import { dice, lingua, regione } from '../testi/lingua';

/** Legge una spesa scritta come si dice: importo, valuta, categoria, persone, luogo. */

const CATEGORIE: [string, string[]][] = [
  ['Ristorante', ['cena', 'pranzo', 'pizza', 'pizzeria', 'ristorante', 'sushi', 'trattoria', 'osteria']],
  ['Bar', ['caffè', 'caffe', 'colazione', 'spritz', 'aperitivo', 'birra', 'bar', 'gelato', 'brioche']],
  ['Spesa', ['spesa', 'supermercato', 'pane', 'frutta', 'verdura', 'mercato']],
  ['Trasporti', ['benzina', 'treno', 'autobus', 'vaporetto', 'taxi', 'parcheggio', 'biglietto', 'autostrada', 'volo']],
  ['Casa', ['affitto', 'bolletta', 'bollette', 'luce', 'gas', 'internet', 'condominio']],
  ['Svago', ['cinema', 'concerto', 'teatro', 'museo', 'gioco', 'libro', 'libri']],
];
const CATEGORIES: typeof CATEGORIE = [
  ['Restaurants', ['dinner', 'lunch', 'pizza', 'restaurant', 'sushi', 'ramen', 'takeaway']],
  ['Bars', ['coffee', 'breakfast', 'spritz', 'drinks', 'beer', 'bar', 'pub']],
  ['Groceries', ['groceries', 'supermarket', 'bread', 'fruit', 'vegetables', 'market']],
  ['Transport', ['petrol', 'fuel', 'train', 'bus', 'ferry', 'taxi', 'parking', 'ticket', 'tickets', 'flight']],
  ['Home', ['rent', 'bill', 'bills', 'electricity', 'gas', 'internet']],
  ['Leisure', ['cinema', 'concert', 'theatre', 'museum', 'game', 'book', 'books']],
];
const VALUTE: Record<string, string> = { '€': 'EUR', euro: 'EUR', eur: 'EUR', franchi: 'CHF', franco: 'CHF', chf: 'CHF', dollari: 'USD', '$': 'USD', sterline: 'GBP', '£': 'GBP', euros: 'EUR', franc: 'CHF', francs: 'CHF', dollar: 'USD', dollars: 'USD', pound: 'GBP', pounds: 'GBP' };
const inglese = lingua(document.documentElement.lang) === 'en', t = dice(document.documentElement.lang);

export interface Spesa { cosa: string; categoria: string; importo: number; valuta: string; persone: string[]; luogo: string | null }

export function leggi(detta: string): Spesa | null {
  const frase = detta.trim();
  const n = frase.match(/(?:([€$£])\s*)?(\d{1,6}(?:[.,]\d{1,2})?)(?!\d)\s*(€|\$|£|euros?|eur|franchi|francs?|franco|chf|dollari|dollars?|sterline|pounds?)?/i);
  if (!n) return null;
  const importo = parseFloat(n[2]!.replace(',', '.'));
  if (!importo) return null;
  const valuta = VALUTE[(n[3] ?? n[1] ?? '€').toLowerCase()] ?? 'EUR';

  const parole = frase.toLowerCase().match(/\p{L}+/gu) ?? [];
  let categoria = t('Altro', 'Other'), cosa = '';
  for (const [nome, chiavi] of inglese ? CATEGORIES : CATEGORIE) {
    const k = parole.find((p) => chiavi.includes(p));
    if (k) { categoria = nome; cosa = k; break; }
  }
  // Le persone: i nomi con la maiuscola dopo «con», separati da virgole o «e». In inglese «with» e «and».
  const con = frase.match(/\b(?:con|with)\s+((?:\p{Lu}\p{L}+)(?:(?:\s*,\s*|\s+(?:e|and)\s+)\p{Lu}\p{L}+)*)/u);
  const persone = con ? con[1]!.split(/\s*,\s*|\s+(?:e|and)\s+/) : [];
  const luogo = frase.match(/(?:^|\s)(?:a|al|alla|in|da|at)\s+(\p{Lu}\p{L}+)/u)?.[1] ?? null;
  if (!cosa) cosa = parole.find((p) => p.length > 3 && !(p in VALUTE)) ?? t('spesa', 'expense');
  return { cosa: cosa[0]!.toUpperCase() + cosa.slice(1), categoria, importo, valuta, persone, luogo };
}

const soldi = (x: number, valuta: string) => new Intl.NumberFormat(regione(document.documentElement.lang), { style: 'currency', currency: valuta }).format(x);

export default function detto(el: HTMLElement) {
  const campo = el.querySelector('input')!, esito = el.querySelector<HTMLElement>('[data-esito]')!;
  let prima = '';

  const scrivi = () => {
    const s = leggi(campo.value);
    const firma = JSON.stringify(s);
    if (firma === prima) return; // la riga si muove solo quando cambia qualcosa
    prima = firma;
    if (!s) {
      const p = document.createElement('p');
      p.className = 'vuota';
      p.textContent = t('Quanto hai speso?', 'How much did you spend?');
      esito.replaceChildren(p);
      return;
    }
    const riga = document.createElement('div');
    riga.className = 'riga';
    const pezzo = (classe: string, testo: string) => { const x = document.createElement('span'); x.className = classe; x.textContent = testo; riga.append(x); };
    const quote = s.persone.length + 1, quota = Math.round((s.importo / quote) * 100) / 100;
    pezzo('cosa', s.cosa);
    pezzo('quanto', soldi(s.importo, s.valuta));
    pezzo('dove', s.luogo ? `${s.categoria}, ${s.luogo}` : s.categoria);
    pezzo('quota', quote > 1 ? `${soldi(quota, s.valuta)} ${t('a testa con', 'each, with')} ${new Intl.ListFormat(document.documentElement.lang).format(s.persone)}` : t('Spesa personale', 'Personal expense'));
    esito.replaceChildren(riga);
  };

  campo.addEventListener('input', scrivi);
  for (const b of el.querySelectorAll<HTMLButtonElement>('.esempi button')) b.addEventListener('click', () => { campo.value = b.textContent!; scrivi(); });
  scrivi();
}
