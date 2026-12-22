/**
 * Fotografa la scrivania in 3D: public/scrivania/ferma.webp e ferma-alta.webp, per chi non vede il 3D.
 * Da lanciare a mano dopo aver rifatto la scena: npm run build; npm run ferma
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
  const strada = new URL(req.url, 'http://x').pathname, percorso = join(dist, strada === '/scrivania' ? 'scrivania/index.html' : strada);
  try {
    if (!percorso.startsWith(dist)) throw new Error('fuori dal progetto');
    let dati = await readFile(percorso);
    if (strada === '/scrivania') dati = dati.toString().replace('<html', '<html data-prova');
    res.writeHead(200, { 'content-type': tipi[extname(percorso)] ?? 'application/octet-stream' }).end(dati);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [nome, width, height, pan] of [['ferma', 1920, 1200, 0], ['ferma-alta', 1080, 1080, 0.06]]) {
  const pagina = await browser.newPage({ viewport: { width, height } });
  await pagina.goto(`http://127.0.0.1:${server.address().port}/scrivania`);
  await pagina.waitForFunction(() => window.scrivania);
  const foto = await pagina.evaluate(([quadra, pan]) => {
    window.requestAnimationFrame = () => 0;
    const { palco, avanza } = window.scrivania, { camera } = palco;
    avanza(6);
    palco.nome.vernice.value = 0; // il titolo è già scritto nella pagina
    camera.viewOffset = undefined;
    camera.perspective({ fov: quadra ? 30 : 28, aspect: innerWidth / innerHeight });
    if (quadra) { camera.position.set(pan, 1.4, 1.62); camera.lookAt([pan, 0.09, -0.06]); }
    else { camera.position.set(0, 1.27, 2.12); camera.lookAt([0, 0.13, -0.05]); }
    palco.renderer.render({ scene: palco.scena, camera, frustumCull: false });
    return palco.gl.canvas.toDataURL('image/webp', 0.86);
  }, [height === width, pan]);
  await writeFile(join(radice, `public/scrivania/${nome}.webp`), Buffer.from(foto.split(',')[1], 'base64'));
  await pagina.close();
}
await browser.close();
server.close();
