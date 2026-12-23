/**
 * Fotografa la scrivania in 3D. Le foto finiscono in public/scrivania:
 *   ferma-*, ferma-alta-*   la scrivania intera, di giorno e di sera, per chi non vede il 3D
 *   foto-*                  i tredici oggetti aperti, di giorno e di sera, per la stessa pagina
 *   anteprima*.jpg          accompagna il collegamento quando si condivide la pagina, una per lingua
 *   mare.webp, papera.webp  la pagina 404
 * Da lanciare a mano dopo aver rifatto la scena, o dopo aver cambiato il mestiere o i contatti: npm run build; npm run ferma
 * Richiede Playwright con Chromium installato sulla macchina; il sito non ne dipende.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../..'), dist = join(radice, 'dist');
const { chromium } = createRequire(import.meta.url)('playwright');
const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  let strada = new URL(req.url, 'http://x').pathname; if (strada.endsWith('/')) strada += 'index.html';
  const percorso = join(dist, strada);
  try {
    if (!percorso.startsWith(dist)) throw new Error('fuori dal progetto');
    let dati = await readFile(percorso);
    // Negli schermi va la fotografia dei siti: quelli veri stanno sopra la tela, e nella foto non ci sarebbero.
    if (strada.endsWith('.html')) dati = dati.toString().replace('<html', '<html data-prova').replaceAll('"dentro":true', '"dentro":false');
    res.writeHead(200, { 'content-type': tipi[extname(percorso)] ?? 'application/octet-stream' }).end(dati);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));

const [quale, uno] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const salva = async (nome, foto) => { const dati = Buffer.from(foto.split(',')[1], 'base64'); await writeFile(join(radice, 'public/scrivania', nome), dati); console.log(nome, `${(dati.length / 1024).toFixed(0)} kB`); };
/** La pagina in 3D, ferma: da qui in poi il tempo passa solo con `avanza`. */
async function apri(width, height, lingua, ora) {
  const pagina = await browser.newPage({ viewport: { width, height }, colorScheme: ora === 'sera' ? 'dark' : 'light' });
  await pagina.goto(`http://127.0.0.1:${server.address().port}${lingua === 'it' ? '/it/' : '/'}`);
  await pagina.waitForFunction(() => window.scrivania);
  await pagina.evaluate(() => { window.requestAnimationFrame = () => 0; });
  return pagina;
}

/** La scrivania intera, con il nome sul muro. */
async function intera(nome, width, height, ora) {
  const pagina = await apri(width, height, 'en', ora);
  await salva(nome, await pagina.evaluate((alta) => {
    const { palco, avanza, calma, schermi } = window.scrivania, { camera, insegna } = palco;
    calma(); schermi.portatile.sveglio = true; avanza(6); // nessun oggetto a metà del suo gesto, e il portatile acceso
    camera.viewOffset = undefined; camera.perspective({ fov: alta ? 30 : 24, aspect: innerWidth / innerHeight });
    if (alta) { insegna.metti(-0.25, 0.6, 0.00088); insegna.passo(0, 9, 0); camera.position.set(0.05, 1.24, 2.16); camera.lookAt([0.05, 0.235, -0.06]); }
    else { camera.position.set(0, 1.27, 2.3); camera.lookAt([0, 0.2, -0.05]); }
    palco.renderer.render({ scene: palco.scena, camera, frustumCull: false });
    return palco.gl.canvas.toDataURL('image/webp', 0.86);
  }, width < height));
  await pagina.close();
}

/** Gli oggetti, aperti. `dopo`: i secondi dall'apertura. `vicino`: meno di 1 stringe. `riga`: da dove si vede la fotografia del sito, in parti della sua altezza. `alta`: i pixel in verticale.
 * `alza`: di quanti metri la vista sta più su dell'oggetto. */
const OGGETTI = [
  { id: 'bucklet', testo: true, riga: 0.3 }, { id: 'docs', testo: true }, { id: 'zenit', riga: 0 }, { id: 'napkin' }, { id: 'seasick' }, { id: 'laguna', muro: false }, { id: 'plugin' },
  { id: 'chi-sono', testo: true, dopo: 40 }, { id: 'giappone' }, { id: 'lego', alta: 1300, muro: false, vicino: 1.16, alza: 0.075 }, { id: 'batteria', vicino: 0.8 }, { id: 'musica' }, { id: 'contatti', testo: true },
];
async function oggetti(lingua, ora) {
  const pagina = await apri(880, 550, lingua, ora);
  for (const o of OGGETTI) {
    if (uno && uno !== o.id) continue;
    if (lingua === 'en' && !o.testo) continue; // senza testo la foto vale per le due lingue
    await pagina.setViewportSize({ width: 880, height: o.alta ?? 550 }); await pagina.waitForFunction((a) => window.scrivania.palco.gl.canvas.height === a, o.alta ?? 550, { polling: 50 });
    await salva(`foto-${o.id}-${ora}${lingua === 'en' ? '-en' : ''}.webp`, await pagina.evaluate(async ({ id, dopo = 4.5, vicino = 1, alza = 0, riga, muro = true }) => {
      const { palco, avanza, calma, schermi, vai, voci, pronte } = window.scrivania, { camera, insegna, pezzi } = palco;
      calma(); vai(null); avanza(1.5); vai(id); await pronte.get(id); avanza(dopo);
      const vetro = { bucklet: schermi.telefono, zenit: schermi.portatile }[id];
      if (vetro) { const c = vetro.foto.uniforms.uCampo; c.value = [c.value[0], riga, c.value[2], c.value[3]]; }
      const dove = insegna.dove; if (!muro) { insegna.metti(-3, 0.4, 0.001); insegna.passo(0, 9, 0); }
      const { mira: [x, sotto, z], angolo, alto, largo, alta } = voci.find((v) => v.id === id).vista, aspect = innerWidth / innerHeight, tang = Math.tan(Math.PI / 10), y = sotto + alza;
      const d = Math.max(alta / 2 / tang, largo / 2 / (tang * aspect)) * 1.12 * vicino;
      camera.position.set(x + d * Math.cos(alto) * Math.sin(angolo), y + d * Math.sin(alto), z + d * Math.cos(alto) * Math.cos(angolo));
      camera.lookAt([x, y, z]); camera.perspective({ fov: 36, aspect }); camera.projectionMatrix[8] = camera.projectionMatrix[9] = 0; camera.updateMatrixWorld();
      palco.renderer.render({ scene: palco.scena, camera, frustumCull: false });
      const foto = palco.gl.canvas.toDataURL('image/webp', 0.82); insegna.metti(...dove); insegna.passo(0, 9, 0); return foto;
    }, o));
  }
  await pagina.close();
}

/** L'immagine dei collegamenti condivisi: si legge anche piccola, quindi il nome è grande e sotto c'è il mestiere. */
async function anteprima(nome, lingua) {
  const pagina = await apri(1200, 630, lingua, 'giorno');
  await salva(nome, await pagina.evaluate(async () => {
    const { palco, avanza, calma, schermi } = window.scrivania, { camera, insegna, gl } = palco, { persona } = JSON.parse(document.querySelector('#dati').textContent);
    calma(); schermi.portatile.sveglio = true; avanza(6); await document.fonts.load('500 60px Outfit');
    const X = -0.5, Y = 0.625, S = 0.00132; insegna.metti(X, Y, S); insegna.passo(0, 9, 0);
    camera.viewOffset = undefined; camera.perspective({ fov: 25, aspect: innerWidth / innerHeight }); camera.position.set(0, 0.86, 2.24); camera.lookAt([0, 0.322, -0.05]); camera.updateMatrixWorld();
    palco.renderer.render({ scene: palco.scena, camera, frustumCull: false });
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), x = c.getContext('2d'); x.drawImage(gl.canvas, 0, 0);
    // Il mestiere è dipinto sul muro: segue la stessa prospettiva del nome. Misure nelle unità del disegno del logo.
    const m = camera.projectionViewMatrix, punto = (a, b) => { const p = [X + a * S, Y + b * S, -0.47], [q, r, , w] = [0, 1, 2, 3].map((i) => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12]); return [(q / w + 1) * 600, (1 - r / w) * 315]; };
    const [o, dx, dy] = [punto(146, -86), punto(246, -86), punto(146, -186)];
    x.setTransform((dx[0] - o[0]) / 100, (dx[1] - o[1]) / 100, (dy[0] - o[0]) / 100, (dy[1] - o[1]) / 100, o[0], o[1]);
    x.font = '500 45px Outfit'; x.fillStyle = '#9fd9e0'; x.fillText(`${persona.mestiere}, ${persona.luogo}`, 0, 0);
    return c.toDataURL('image/jpeg', 0.88);
  }));
  await pagina.close();
}

/** Per la 404: il tondo di mare con un colpo a vuoto, e la papera da sola, su fondo trasparente. */
async function naufragio() {
  const pagina = await apri(1200, 750, 'en', 'giorno');
  const foto = await pagina.evaluate(async () => {
    const { palco, avanza, calma, vai, voci } = window.scrivania, { gl, camera, renderer, scena } = palco, papera = voci.find((v) => v.id === 'seasick');
    calma(); vai('seasick'); avanza(3); papera.colpo(0.036, 0.036); avanza(0.95);
    const mare = scena.children.find((m) => m.program?.uniforms.uPapera), tutta = papera.pezzi[0].parent.parent, [x, , z] = papera.vista.mira;
    const aspect = innerWidth / innerHeight, alto = (24 * Math.PI) / 180, d = 0.3; camera.position.set(x, 0.032 + d * Math.sin(alto), z + d * Math.cos(alto)); camera.lookAt([x, 0.026, z]);
    camera.perspective({ fov: 24, aspect }); camera.projectionMatrix[8] = camera.projectionMatrix[9] = 0; camera.updateMatrixWorld();
    const L = gl.canvas.width, A = gl.canvas.height;
    // Il fondo trasparente si ricava da due foto uguali, una sul nero e una sul bianco: dove sono diverse si vede il fondo.
    const ritaglia = (disegna) => {
      const [nero, bianco] = [0, 1].map((f) => { gl.clearColor(f, f, f, 1); disegna(); const p = new Uint8Array(L * A * 4); gl.readPixels(0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; });
      const c = Object.assign(document.createElement('canvas'), { width: L, height: A }), t = c.getContext('2d'), i = t.createImageData(L, A);
      for (let r = 0; r < A; r++) for (let k = 0; k < L; k++) { const q = ((A - 1 - r) * L + k) * 4, w = (r * L + k) * 4, a = 255 - (bianco[q + 1] - nero[q + 1]); for (let j = 0; j < 3; j++) i.data[w + j] = a ? Math.min(255, (nero[q + j] * 255) / a) : 0; i.data[w + 3] = a; }
      t.putImageData(i, 0, 0); return c.toDataURL('image/webp', 0.86);
    };
    const vede = (s, clear) => renderer.render({ scene: s, camera, frustumCull: false, clear, update: true });
    const soloPapera = ritaglia(() => { vede(mare, true); gl.clear(gl.COLOR_BUFFER_BIT); vede(tutta, false); }); // il mare copre la parte sott'acqua, ma non si vede
    return { mare: ritaglia(() => vede(mare, true)), papera: soloPapera };
  });
  await salva('mare.webp', foto.mare); await salva('papera.webp', foto.papera); await pagina.close();
}

// Con un nome dopo il comando si rifanno solo quelle: intera, oggetti, anteprima, naufragio. Con `oggetti` e il nome di un oggetto, solo quello.
const gruppi = {
  intera: () => Promise.all(['giorno', 'sera'].flatMap((o) => [intera(`ferma-${o}.webp`, 2000, 1000, o), intera(`ferma-alta-${o}.webp`, 1080, 1200, o)])),
  oggetti: () => Promise.all(['giorno', 'sera'].flatMap((o) => [oggetti('it', o), oggetti('en', o)])),
  anteprima: () => Promise.all([anteprima('anteprima.jpg', 'en'), anteprima('anteprima-it.jpg', 'it')]), naufragio,
};
for (const [nome, fa] of Object.entries(gruppi)) if (!quale || quale === nome) await fa();
await browser.close();
server.close();
