/**
 * Dal logo (src/marchio/segno.json) alle immagini che ne derivano: icone del sito e dorso delle carte della scrivania.
 * Da lanciare a mano quando cambiano il logo o i colori: npm run marchio
 * Richiede Playwright con Chromium installato sulla macchina; il sito non ne dipende.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '..');
const segno = JSON.parse(await readFile(join(radice, 'src/marchio/segno.json'), 'utf8'));
const { chiaro, scuro, tessera } = JSON.parse(await readFile(join(radice, 'src/marchio/colori.json'), 'utf8'));
const strati = (c, gira = 4) => [['dietro', -gira], ['centro', gira], ['davanti', 0]]
  .map(([k, g]) => `<path d="${segno[k].d}" fill="${c[k]}"${g ? ` transform="rotate(${g} 120 130)"` : ''}/>`).join('');

// Nella linguetta il segno va da bordo a bordo, senza fondo: i colori seguono il tema del sistema.
const classi = (c) => `.a{fill:${c.dietro}}.b{fill:${c.centro}}.c{fill:${c.davanti}}`;
await writeFile(join(radice, 'public/favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 2 256 256"><style>${classi(chiaro)}@media(prefers-color-scheme:dark){${classi(scuro)}}</style>`
  + `<path class="a" transform="rotate(-4 120 130)" d="${segno.dietro.d}"/><path class="b" transform="rotate(4 120 130)" d="${segno.centro.d}"/><path class="c" d="${segno.davanti.d}"/></svg>\n`);

const icona = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="-60 -50 360 360"><rect x="-60" y="-50" width="360" height="360" fill="${tessera.fondo}"/>${strati(tessera)}</svg>`;

// Dorso: 63 x 88 mm. Una trama di segni a un solo inchiostro, il segno a tre strati al centro.
const L = 756, A = 1056, passo = 84, righe = [];
for (let r = -1; r < 14; r++) for (let c = -1; c < 10; c++) {
  const x = 42 + c * passo + (r % 2 ? passo / 2 : 0), y = 24 + r * passo, dx = Math.abs(x - L / 2), dy = Math.abs(y - A / 2);
  if (dx < 215 && dy < 215) continue;
  righe.push(`<path transform="translate(${x} ${y}) rotate(${(r + c) % 2 ? 180 : 0}) scale(.2) translate(-120 -130)" d="${segno.davanti.d}"/>`);
}
const dorso = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}"><defs><clipPath id="d"><rect x="30" y="30" width="${L - 60}" height="${A - 60}" rx="26"/></clipPath></defs>
<rect width="${L}" height="${A}" fill="#f7fafc"/><g clip-path="url(#d)"><rect width="${L}" height="${A}" fill="${tessera.fondo}"/><g fill="${tessera.trama}">${righe.join('')}</g></g>
<g transform="translate(${L / 2} ${A / 2}) scale(1.36) translate(-120 -130)">${strati(tessera)}</g></svg>`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const [svg, l, a, dove] of [[icona, 180, 180, 'public/apple-touch-icon.png'], [dorso, L, A, 'public/scrivania/dorso.webp']]) {
  const pagina = await browser.newPage({ viewport: { width: l, height: a } });
  await pagina.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  let dati = await pagina.screenshot();
  if (dove.endsWith('.webp')) dati = Buffer.from(await pagina.evaluate(async (b) => {
    const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode();
    const t = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }); t.getContext('2d').drawImage(i, 0, 0); return t.toDataURL('image/webp', 0.9).split(',')[1];
  }, dati.toString('base64')), 'base64');
  await writeFile(join(radice, dove), dati); console.log(dove, `${(dati.length / 1024).toFixed(0)} kB`);
}
await browser.close();
