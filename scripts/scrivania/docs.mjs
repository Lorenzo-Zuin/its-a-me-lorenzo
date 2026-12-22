/** Fotografa Docs Review con il documento già annotato: è ciò che il tablet mostra a riposo. Dopo `npm run build`. uso: node docs.mjs */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const RADICE = new URL('../../', import.meta.url).pathname, dati = JSON.parse(readFileSync(`${RADICE}dist/scrivania/index.html`, 'utf8').match(/id="dati"[^>]*>(.*?)<\/script>/s)[1]);
const b = await chromium.launch();
await Promise.all([['docs', 1120, 789, 1.25], ['docs-alta', 430, 611, 2]].map(async ([nome, l, a, d]) => {
  const c = await b.newContext({ viewport: { width: l, height: a }, deviceScaleFactor: d, locale: 'it-IT', hasTouch: l < 600 }), p = await c.newPage();
  await p.goto(dati.siti.docs.pagina, { waitUntil: 'load' }); await p.getByText('La moka si lava').first().waitFor(); await p.waitForTimeout(6500); // l'avviso di apertura se ne va da solo
  const png = await p.screenshot(); execFileSync('python3', ['-c', 'import sys, io; from PIL import Image; Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB").save(sys.argv[1], quality=86, method=6)', `${RADICE}public/scrivania/${nome}.webp`], { input: png });
}));
await b.close();
