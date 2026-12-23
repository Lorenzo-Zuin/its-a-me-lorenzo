# Pubblicazione su Cloudflare Pages

## Prima volta

1. Dashboard di Cloudflare → **Workers & Pages** → **Create application** → **Continue to Pages** (o **Get started**) →
   **Import an existing Git repository** → `Lorenzo-Zuin/its-a-me-lorenzo` → **Begin setup**.
2. Production branch: `main`. Framework preset: **Astro**. Build command: `npm run build`. Build output directory: `dist`. Poi
   **Save and Deploy**. La versione di Node è in `.node-version`.
3. Il dominio `lorenzozuin.com` è già su Cloudflare e a dicembre 2026 porta a Firebase App Hosting, dove non c'è nessuna app. In
   **DNS** → **Records** vanno tolti i record di `lorenzozuin.com` e di `www` che portano lì. I record degli altri sottodomini
   (`docs-review`, `napkin`) e quelli della posta restano.
4. Nel progetto Pages: **Custom domains** → **Set up a custom domain** → `lorenzozuin.com` → **Continue**. Lo stesso per
   `www.lorenzozuin.com`. Cloudflare crea da solo i record nuovi.

Ogni push su `main` pubblica il sito. Ogni pull request ha un'anteprima con un indirizzo proprio. Nelle anteprime il telefono della
scrivania mostra la fotografia di Bucklet: bucklet.app accetta solo `lorenzozuin.com` e `www.lorenzozuin.com`.

## Spotify: il brano in ascolto

La cartella `functions/` viene pubblicata da Pages insieme al sito. `/api/ascolto` risponde con il brano in ascolto, oppure
con l'ultimo ascoltato. Finché mancano le tre chiavi la risposta è vuota (204) e il riquadro resta nascosto.

1. Con un account Spotify **Premium**, su [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) →
   **Create app**. Redirect URI: `http://127.0.0.1:8888/callback`, scritto esattamente così. Se il modulo chiede quale API, è la
   Web API.
2. Sul proprio computer, nella cartella del progetto: `npm run spotify`. Lo script chiede Client ID e Client Secret, mostra
   l'indirizzo per il consenso e stampa il refresh token.
3. Workers & Pages → il progetto → **Settings** → **Variables and Secrets** → **Add**, tre voci, ognuna con **Encrypt**:
   `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN`.
4. Rifare il deploy: le chiavi valgono dal deploy successivo.

Il refresh token vale sei mesi dal consenso, e l'uso non lo prolunga. Quando scade il riquadro torna nascosto: vanno ripetuti i
passi 2, 3 e 4.
