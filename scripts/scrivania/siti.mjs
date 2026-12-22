/**
 * Fotografa i siti veri alla stessa misura che hanno sulla scrivania: è ciò che si vede finché l'iframe non è pronto, quindi il
 * passaggio dall'una all'altro non si nota. uso: node siti.mjs [pezzo del nome]
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const RADICE = new URL('../../', import.meta.url).pathname, DOCS = 'https://docs-review.lorenzozuin.com/', ZENIT = 'https://www.zenit-lab.it/', BUCKLET = 'https://bucklet.app/';
const solo = process.argv[2]; // un pezzo del nome, per rifarne solo alcune
const b = await chromium.launch();
// nome, indirizzo, largo, alto, definizione, quanto è alta la fotografia (in schermate), da dove riprende dopo la prima schermata (in pixel): quella di Bucklet, con il logo, c'è solo all'arrivo. Quelle in inglese finiscono con -en
await Promise.all([['docs', DOCS, 1120, 789, 1.25, 1], ['docs-alta', DOCS, 430, 611, 2, 1], ['zenit', ZENIT, 1280, 831, 1.25, 3.9], ['zenit-stretta', ZENIT, 720, 468, 1.5, 3.9], ['bucklet', BUCKLET, 390, 843, 560 / 390, 3.3, 490],
  ['docs-en', DOCS, 1120, 789, 1.25, 1], ['docs-alta-en', DOCS, 430, 611, 2, 1], ['bucklet-en', `${BUCKLET}en/`, 390, 843, 560 / 390, 3.3, 490]].filter(([n]) => !solo || n.includes(solo)).map(async ([nome, sito, l, a, d, giu, da = 0]) => {
  const c = await b.newContext({ viewport: { width: l, height: a }, deviceScaleFactor: d, locale: nome.endsWith('-en') ? 'en-GB' : 'it-IT', hasTouch: l < 800, colorScheme: 'light', reducedMotion: nome.startsWith('bucklet') ? 'reduce' : 'no-preference' }), p = await c.newPage();
  const prima = da && (await (async () => { await p.emulateMedia({ reducedMotion: 'no-preference' }); await p.goto(sito, { waitUntil: 'load' }); await p.waitForTimeout(700); const f = await p.screenshot(); await p.emulateMedia({ reducedMotion: 'reduce' }); return f; })());
  await p.goto(sito, { waitUntil: 'load' });
  for (let y = 0; y < da + a * giu; y += a / 2) { await p.evaluate((q) => scrollTo(0, q), y); await p.waitForTimeout(250); } // ciò che compare scorrendo deve essere già comparso
  if (da) await p.evaluate(() => { for (const x of document.querySelectorAll('body *')) if (getComputedStyle(x).position === 'fixed') x.style.visibility = 'hidden'; }); // la testata e il secchiello seguono chi scorre
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(2500);
  const png = giu > 1 ? await p.screenshot({ fullPage: true, clip: { x: 0, y: da, width: l, height: Math.round(a * giu) - (da && a) } }) : await p.screenshot();
  execFileSync('python3', ['-c', `import sys, io
from PIL import Image
d = sys.stdin.buffer.read(); n = int(sys.argv[2]); f = [Image.open(io.BytesIO(x)).convert('RGB') for x in (d[:n], d[n:]) if x]
t = Image.new('RGB', (f[0].width, sum(x.height for x in f))); y = 0
for x in f: t.paste(x, (0, y)); y += x.height
t.save(sys.argv[1], quality=84, method=6)`, `${RADICE}public/scrivania/${nome}.webp`, String(prima ? prima.length : 0)], { input: prima ? Buffer.concat([prima, png]) : png, maxBuffer: 1 << 26 });
}));
await b.close();
