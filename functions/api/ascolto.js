/**
 * Cloudflare Pages Function: GET /api/ascolto restituisce il brano in ascolto su Spotify, o l'ultimo ascoltato.
 * Le chiavi stanno nei segreti del progetto Pages (vedi cloudflare/README.md) e non arrivano mai al browser.
 */
const DURA = 20; // secondi: quante volte al minuto si interroga Spotify non dipende da quante persone aprono il sito
const PAUSA = 30; // secondi senza richieste a Spotify dopo un errore: un guasto non diventa una raffica
let chiave = { valore: '', scade: 0 };

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET || !env.SPOTIFY_REFRESH_TOKEN) return new Response(null, { status: 204 }); // Spotify non è ancora collegato
  const memoria = caches.default, voce = new Request(new URL('/api/ascolto', request.url)), guasto = new Request(new URL('/api/ascolto/guasto', request.url));
  const pronta = await memoria.match(voce);
  if (pronta) return pronta;
  if (await memoria.match(guasto)) return rispondi({ errore: 'non disponibile' }, 503);
  try {
    const r = rispondi(await brano(env), 200);
    waitUntil(memoria.put(voce, r.clone()));
    return r;
  } catch (e) {
    console.error('Spotify:', e.message);
    waitUntil(memoria.put(guasto, new Response('guasto', { headers: { 'cache-control': `public, max-age=${PAUSA}` } })));
    return rispondi({ errore: 'non disponibile' }, 503);
  }
}

const rispondi = (dati, status) => new Response(JSON.stringify(dati), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? `public, max-age=${DURA}` : 'no-store' },
});

async function brano(env) {
  const headers = { authorization: `Bearer ${await accesso(env)}` };
  const ora = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers });
  if (ora.status === 200) {
    const d = await ora.json();
    if (d?.item?.type === 'track' && d.is_playing) return riassunto(d.item, true, d.progress_ms);
  } else if (ora.status !== 204) throw new Error(`currently-playing ${ora.status}`);
  const prima = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=1', { headers });
  if (!prima.ok) throw new Error(`recently-played ${prima.status}`);
  const ultimo = (await prima.json()).items?.[0]?.track;
  if (!ultimo) throw new Error('nessun ascolto');
  return riassunto(ultimo, false, 0);
}

const riassunto = (t, inAscolto, posizione) => ({
  inAscolto, titolo: t.name, artista: (t.artists ?? []).map((a) => a.name).join(', '),
  copertina: (t.album?.images ?? []).filter((i) => i.width >= 200).at(-1)?.url, url: t.external_urls?.spotify, durata: t.duration_ms, posizione,
});

async function accesso(env) {
  if (Date.now() < chiave.scade) return chiave.valore;
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { authorization: `Basic ${btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.SPOTIFY_REFRESH_TOKEN }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const d = await r.json();
  if (d.refresh_token && d.refresh_token !== env.SPOTIFY_REFRESH_TOKEN) console.warn('Spotify ha emesso un refresh token nuovo: rifare `npm run spotify` e aggiornare il segreto.');
  chiave = { valore: d.access_token, scade: Date.now() + (d.expires_in - 60) * 1000 };
  return chiave.valore;
}
