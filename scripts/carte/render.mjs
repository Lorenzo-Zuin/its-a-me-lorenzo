/**
 * Disegna le facce delle carte (scripts/carte/carte.html) in public/carte/*.webp, e quelle inglesi in public/carte/en.
 * Da lanciare a mano quando cambia un disegno: npm run carte
 * Richiede Playwright con Chromium installato sulla macchina; il sito non ne dipende.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../..');
const uscita = join(radice, 'public/carte');
const { chromium } = createRequire(import.meta.url)('playwright');
const tipi = { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = createServer(async (req, res) => {
  const percorso = join(radice, new URL(req.url, 'http://x').pathname);
  try {
    if (!percorso.startsWith(radice)) throw new Error('fuori dal progetto');
    const dati = await readFile(percorso);
    res.writeHead(200, { 'content-type': tipi[extname(percorso)] ?? 'application/octet-stream' }).end(dati);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const progetti = ['bucklet', 'docs', 'zenit', 'plugin'];
const lavori = [
  ...progetti.flatMap((c) => [[c, 'fronte', 1, 0.86], [c, 'retro', 1, 0.86], [c, 'maschera', 0.5, 0.8]]),
  ['dorso', 'fronte', 1, 0.86], ['dorso', 'maschera', 0.5, 0.8],
  ['bustina', 'fronte', 1, 0.86], ['bustina', 'maschera', 0.5, 0.8],
].flatMap((x) => (x[0] === 'dorso' ? [[...x, 'it']] : [[...x, 'it'], [...x, 'en']])); // il dorso non ha testo
const solo = process.argv[2]; // una lingua sola: node render.mjs en

await mkdir(join(uscita, 'en'), { recursive: true });
const browser = await chromium.launch();
for (const [carta, lato, scala, qualita, lingua] of lavori) {
  if (solo && solo !== lingua) continue;
  const altezza = carta === 'bustina' ? 1160 : 1072;
  const pagina = await browser.newPage({ viewport: { width: 768, height: altezza } });
  await pagina.goto(`${base}/scripts/carte/carte.html?carta=${carta}&lato=${lato}&lingua=${lingua}`);
  await pagina.waitForSelector('body[data-pronta]');
  const png = (await pagina.screenshot()).toString('base64');
  // Chromium codifica in WebP: nessuna libreria di immagini da installare.
  const webp = await pagina.evaluate(async ([b64, s, q]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const tela = Object.assign(document.createElement('canvas'), { width: img.width * s, height: img.height * s });
    const c = tela.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, tela.width, tela.height);
    return tela.toDataURL('image/webp', q).split(',')[1];
  }, [png, scala, qualita]);
  const dati = Buffer.from(webp, 'base64');
  await writeFile(join(uscita, lingua === 'en' ? 'en' : '', `${carta}-${lato}.webp`), dati);
  console.log(lingua, `${carta}-${lato}.webp`, `${(dati.length / 1024).toFixed(0)} kB`);
  await pagina.close();
}
await browser.close();
server.close();
