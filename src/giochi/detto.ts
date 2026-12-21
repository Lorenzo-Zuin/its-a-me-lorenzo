/** Legge una spesa scritta come si dice: importo, valuta, categoria, persone, luogo. */

const CATEGORIE: [string, string[]][] = [
  ['Ristorante', ['cena', 'pranzo', 'pizza', 'pizzeria', 'ristorante', 'sushi', 'trattoria', 'osteria']],
  ['Bar', ['caffè', 'caffe', 'colazione', 'spritz', 'aperitivo', 'birra', 'bar', 'gelato', 'brioche']],
  ['Spesa', ['spesa', 'supermercato', 'pane', 'frutta', 'verdura', 'mercato']],
  ['Trasporti', ['benzina', 'treno', 'autobus', 'vaporetto', 'taxi', 'parcheggio', 'biglietto', 'autostrada', 'volo']],
  ['Casa', ['affitto', 'bolletta', 'bollette', 'luce', 'gas', 'internet', 'condominio']],
  ['Svago', ['cinema', 'concerto', 'teatro', 'museo', 'gioco', 'libro', 'libri']],
];
const VALUTE: Record<string, string> = { '€': 'EUR', euro: 'EUR', eur: 'EUR', franchi: 'CHF', franco: 'CHF', chf: 'CHF', dollari: 'USD', '$': 'USD', sterline: 'GBP', '£': 'GBP' };

export interface Spesa { cosa: string; categoria: string; importo: number; valuta: string; persone: string[]; luogo: string | null }

export function leggi(frase: string): Spesa | null {
  const t = frase.trim();
  const n = t.match(/(?:([€$£])\s*)?(\d{1,6}(?:[.,]\d{1,2})?)(?!\d)\s*(€|\$|£|euro|eur|franchi|franco|chf|dollari|sterline)?/i);
  if (!n) return null;
  const importo = parseFloat(n[2]!.replace(',', '.'));
  if (!importo) return null;
  const valuta = VALUTE[(n[3] ?? n[1] ?? '€').toLowerCase()] ?? 'EUR';

  const parole = t.toLowerCase().match(/\p{L}+/gu) ?? [];
  let categoria = 'Altro', cosa = '';
  for (const [nome, chiavi] of CATEGORIE) {
    const k = parole.find((p) => chiavi.includes(p));
    if (k) { categoria = nome; cosa = k; break; }
  }
  // Le persone: i nomi con la maiuscola dopo «con», separati da virgole o «e».
  const con = t.match(/\bcon\s+((?:\p{Lu}\p{L}+)(?:(?:\s*,\s*|\s+e\s+)\p{Lu}\p{L}+)*)/u);
  const persone = con ? con[1]!.split(/\s*,\s*|\s+e\s+/) : [];
  const luogo = t.match(/(?:^|\s)(?:a|al|alla|in|da)\s+(\p{Lu}\p{L}+)/u)?.[1] ?? null;
  if (!cosa) cosa = parole.find((p) => p.length > 3 && !(p in VALUTE)) ?? 'spesa';
  return { cosa: cosa[0]!.toUpperCase() + cosa.slice(1), categoria, importo, valuta, persone, luogo };
}

const soldi = (x: number, valuta: string) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: valuta }).format(x);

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
      p.textContent = 'Manca l’importo.';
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
    pezzo('quota', quote > 1 ? `${soldi(quota, s.valuta)} a testa con ${new Intl.ListFormat('it').format(s.persone)}` : 'Spesa personale');
    esito.replaceChildren(riga);
  };

  campo.addEventListener('input', scrivi);
  for (const b of el.querySelectorAll<HTMLButtonElement>('.esempi button')) b.addEventListener('click', () => { campo.value = b.textContent!; scrivi(); });
  scrivi();
}
