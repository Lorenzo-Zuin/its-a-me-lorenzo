// Dal carattere a tratto singolo EMS Tech (SIL Open Font License) alle lettere che la penna scrive sul taccuino.
// uso: node scripts/scrivania/lettere.mjs <EMSTech.svg, dal pacchetto npm hersheytext>
import { readFileSync, writeFileSync } from 'node:fs';
const svg = readFileSync(process.argv[2], 'utf8'), scelte = ' abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789àèéìòù.,\'-', lettere = {};
for (const [g] of svg.matchAll(/<glyph\s[^>]*>/gs)) {
  const u = /unicode="([^"]*)"/.exec(g)?.[1], c = u?.startsWith('&#x') ? String.fromCodePoint(parseInt(u.slice(3), 16)) : u;
  if (!c || c.length > 1 && [...c].length > 1 || !scelte.includes(c)) continue;
  const d = /\sd="([^"]*)"/s.exec(g)?.[1] ?? ''; if (/[^MLZ\d\s.\-e]/.test(d)) throw new Error(`${c}: comando non previsto in ${d.slice(0, 80)}`);
  // Una riga per tratto: coppie x y, in millesimi del corpo.
  lettere[c] = [Math.round(+(/horiz-adv-x="([^"]*)"/.exec(g)?.[1] ?? 378)), ...d.split('M').filter((t) => t.trim()).map((t) => t.replaceAll('L', ' ').trim().split(/\s+/).map((n) => Math.round(+n)).join(' '))];
}
// Il carattere non ha l'apostrofo: è una virgola in alto.
lettere["'"] ??= [lettere[','][0], ...lettere[','].slice(1).map((t) => t.split(' ').map((n, i) => +n + (i % 2 ? 560 : 0)).join(' '))];
for (const c of scelte) if (!lettere[c]) console.log('manca', c);
writeFileSync(new URL('../../src/scrivania/lettere.json', import.meta.url), JSON.stringify(lettere) + '\n');
