# Pubblicazione su Cloudflare Pages

1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → `Lorenzo-Zuin/its-a-me-lorenzo`.
2. Framework preset: **Astro**. Build command: `npm run build`. Output: `dist`. Variabile `NODE_VERSION` = `22`.
3. Custom domains → aggiungere `lorenzozuin.com`.

Ogni push su `main` pubblica il sito. Ogni pull request ha un'anteprima con un indirizzo proprio.

## Spotify: il brano in ascolto

La cartella `functions/` viene pubblicata da Pages insieme al sito. `/api/ascolto` risponde con il brano in ascolto, oppure
con l'ultimo ascoltato. Finché mancano le tre chiavi risponde 404 e il riquadro resta nascosto.

1. Su [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) → Create app. Redirect URI:
   `http://127.0.0.1:8888/callback`. API: Web API. Le app nuove richiedono un account Premium.
2. Sul proprio computer, nella cartella del progetto: `npm run spotify`. Lo script chiede Client ID e Client Secret, mostra
   l'indirizzo per il consenso e stampa il refresh token.
3. Pages → Settings → Variables and Secrets, tre voci di tipo Secret: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`,
   `SPOTIFY_REFRESH_TOKEN`.
4. Rifare il deploy.

Il refresh token vale 180 giorni dal consenso. Quando scade il riquadro torna nascosto: vanno ripetuti i passi 2, 3 e 4.
