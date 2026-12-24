/**
 * Disegna le carte (scripts/carte/carte.html) in public/carte, e quelle inglesi in public/carte/en.
 *   npm run carte            tutte
 *   npm run carte zenit      una sola
 * Per ogni carta: <id>.webp la stampa, trasparente dove si vede la lamina; <id>-retro.webp; <id>-figura.webp, uguale per le due lingue;
 * <id>-piccola.webp, la carta finita e ridotta, per la mano in basso. Stampe e figure hanno anche una misura media (-m). dorso.webp e bustina-m.webp servono
 * all'apertura; in public/carte/trame ci sono le trame delle lamine.
 * Richiede Playwright con Chromium installato sulla macchina; il sito non ne dipende.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../..'), uscita = join(radice, 'public/carte');
const { chromium } = createRequire(import.meta.url)('playwright');
const tipi = { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const chiesto = new URL(req.url, 'http://x').pathname, percorso = join(radice, chiesto.startsWith('/carte/') ? `public${chiesto}` : chiesto);
  try {
    if (!percorso.startsWith(radice)) throw new Error('fuori dal progetto');
    const dati = await readFile(percorso);
    res.writeHead(200, { 'content-type': tipi[extname(percorso)] ?? 'application/octet-stream' }).end(dati);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const base = `http://127.0.0.1:${server.address().port}/scripts/carte`;

const carte = ['bucklet', 'seasick', 'docs', 'zenit', 'napkin', 'laguna', 'plugin'], solo = process.argv[2];
const SCALA = 1.2, MEDIA = 600;
await mkdir(join(uscita, 'en'), { recursive: true }); await mkdir(join(uscita, 'trame'), { recursive: true });
const browser = await chromium.launch(), contesto = await browser.newContext({ viewport: { width: 756, height: 1056 }, deviceScaleFactor: SCALA });
const salva = async (nome, b64) => { const dati = Buffer.from(b64, 'base64'); await writeFile(join(uscita, nome), dati); console.log(nome, `${(dati.length / 1024).toFixed(0)} kB`); };
const apri = async (carta, lato, lingua, foro = '000000') => {
  const pagina = await contesto.newPage(); pagina.on('pageerror', (e) => console.error(carta, lato, e.message));
  await pagina.goto(`${base}/carte.html?carta=${carta}&lato=${lato}&lingua=${lingua}&foro=${foro}`); await pagina.waitForSelector('body[data-pronta]', { timeout: 15000 });
  return pagina;
};
/** Chromium codifica in WebP: nessuna libreria di immagini da installare. */
const codifica = (pagina, immagini, q, larga) => pagina.evaluate(async ([imm, qualita, w]) => {
  const leggi = async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); return i; };
  const [a, b] = await Promise.all(imm.map(leggi)), W = w ?? a.width, H = Math.round((a.height * W) / a.width);
  const dati = (i) => { const t = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = t.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(i, 0, 0, W, H); return [t, c]; };
  const [tela, c] = dati(a);
  if (b) { // due fotografie, con i fori neri e poi bianchi: la differenza dice quanto è coperto ogni punto
    const n = c.getImageData(0, 0, W, H), s = dati(b)[1].getImageData(0, 0, W, H).data, d = n.data;
    for (let i = 0; i < d.length; i += 4) { const o = 1 - Math.min(255, Math.max(0, (s[i] - d[i] + s[i + 1] - d[i + 1] + s[i + 2] - d[i + 2]) / 3)) / 255; for (let k = 0; k < 3; k++) d[i + k] = o > 0.004 ? Math.min(255, d[i + k] / o) : 0; d[i + 3] = o * 255; }
    c.putImageData(n, 0, 0);
  }
  return tela.toDataURL('image/webp', qualita).split(',')[1];
}, [immagini, q, larga]);
const foto = async (pagina) => (await pagina.screenshot({ omitBackground: true })).toString('base64');

if (!solo) {
  const p = await contesto.newPage(); await p.goto(`${base}/trame.html`);
  for (const t of ['cosmo', 'brillio', 'onde']) await salva(`trame/${t}.webp`, await p.evaluate((n) => window.trama(n), t));
  await p.close();
}
const stampa = async (carta, lato, lingua) => {
  const [a, b] = await Promise.all(['000000', 'ffffff'].map((f) => apri(carta, lato, lingua, f)));
  const nome = `${lingua === 'en' ? 'en/' : ''}${carta}${lato === 'retro' ? '-retro' : ''}`, due = [await foto(a), await foto(b)];
  if (carta !== 'bustina') await salva(`${nome}.webp`, await codifica(a, due, 0.84));
  if (lato !== 'retro') await salva(`${nome}-m.webp`, await codifica(a, due, 0.84, MEDIA));
  await a.close(); await b.close();
};
const lavora = async (carta) => {
  await Promise.all(['it', 'en'].flatMap((l) => (carta === 'bustina' ? [stampa(carta, 'fronte', l)] : [stampa(carta, 'fronte', l), stampa(carta, 'retro', l)])));
  if (carta === 'bustina') return;
  const f = await apri(carta, 'figura', 'it'); if (await f.evaluate(() => document.body.dataset.figura)) { const una = [await foto(f)]; await salva(`${carta}-figura.webp`, await codifica(f, una, 0.86)); await salva(`${carta}-figura-m.webp`, await codifica(f, una, 0.86, MEDIA)); } await f.close();
  for (const l of ['it', 'en']) { const p = await apri(carta, 'piena', l); await salva(`${l === 'en' ? 'en/' : ''}${carta}-piccola.webp`, await codifica(p, [await foto(p)], 0.84, 300)); await p.close(); }
};
if (!solo || solo === 'dorso') { const p = await apri('dorso', 'fronte', 'it'); await salva('dorso.webp', await codifica(p, [await foto(p)], 0.84, MEDIA)); await p.close(); }
const elenco = [...carte, 'bustina'].filter((c) => !solo || c === solo);
for (let i = 0; i < elenco.length; i += 3) await Promise.all(elenco.slice(i, i + 3).map(lavora));
await browser.close(); server.close();
