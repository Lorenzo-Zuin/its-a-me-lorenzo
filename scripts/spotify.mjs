/**
 * `npm run spotify`: ottiene il refresh token da salvare nei segreti di Cloudflare Pages. Si esegue sul proprio computer.
 * Chiede Client ID e Client Secret, apre la pagina di consenso di Spotify e stampa il token. Non salva niente su disco.
 */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';

const RITORNO = 'http://127.0.0.1:8888/callback';
const riga = createInterface({ input: process.stdin, output: process.stdout });
const id = (process.env.SPOTIFY_CLIENT_ID ?? (await riga.question('Client ID: '))).trim();
const segreto = (process.env.SPOTIFY_CLIENT_SECRET ?? (await riga.question('Client Secret: '))).trim();
riga.close();
if (!id || !segreto) { console.error('Servono sia il Client ID sia il Client Secret.'); process.exit(1); }

const stato = randomBytes(12).toString('hex');
const consenso = `https://accounts.spotify.com/authorize?${new URLSearchParams({
  client_id: id, response_type: 'code', redirect_uri: RITORNO, state: stato, scope: 'user-read-currently-playing user-read-recently-played',
})}`;

const server = createServer(async (q, r) => {
  const u = new URL(q.url, RITORNO);
  if (u.pathname !== '/callback') { r.writeHead(404).end(); return; }
  const chiudi = (testo, codice) => {
    r.writeHead(codice ? 400 : 200, { 'content-type': 'text/plain; charset=utf-8', connection: 'close' }).end(testo);
    server.close(() => process.exit(codice));
  };
  if (u.searchParams.get('state') !== stato || !u.searchParams.get('code')) {
    console.error(`Spotify non ha dato il consenso: ${u.searchParams.get('error') ?? 'risposta non valida'}`);
    chiudi('Consenso non riuscito. I dettagli sono nel terminale.', 1);
    return;
  }
  const risposta = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${id}:${segreto}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: RITORNO }),
  });
  const dati = await risposta.json().catch(() => ({}));
  if (!dati.refresh_token) {
    console.error(`Spotify ha risposto ${risposta.status}: ${dati.error_description ?? dati.error ?? 'nessun token'}`);
    chiudi('Token non ricevuto. I dettagli sono nel terminale.', 1);
    return;
  }
  const scade = new Date(Date.now() + 180 * 864e5).toLocaleDateString('it-IT');
  console.log(`\nSPOTIFY_REFRESH_TOKEN (vale fino al ${scade}):\n${dati.refresh_token}\n`);
  chiudi('Fatto. Il token è nel terminale, questa pagina si può chiudere.', 0);
});
server.listen(8888, '127.0.0.1', () => console.log(`\nAprire questo indirizzo e dare il consenso:\n${consenso}\n`));
