# Pubblicazione su Cloudflare Pages

Il progetto Pages `lorenzozuin` è di tipo Direct Upload: il sito viene pubblicato da un computer, con wrangler. Un push o un merge su
`main` non pubblica niente. Un progetto di questo tipo non può passare a Git in seguito: per la pubblicazione automatica ne va creato
un altro.

## Pubblicare una modifica

Nella cartella del progetto, in PowerShell:

```powershell
git switch main; git pull; npm ci; npm run build
npx wrangler pages deploy dist --project-name lorenzozuin --branch main
```

I comandi vanno lanciati dalla cartella del progetto: lì wrangler trova `functions/`, che risponde per Spotify. La versione di Node è
in `.node-version`. Con un altro nome al posto di `main`, dopo `--branch`, il sito va in un'anteprima con un indirizzo proprio. Nelle
anteprime il telefono della scrivania mostra la fotografia di Bucklet: bucklet.app accetta solo `lorenzozuin.com` e
`www.lorenzozuin.com`.

## Rifare il progetto da zero

1. `npx wrangler login`, poi `npx wrangler pages project create lorenzozuin --production-branch main` e i comandi qui sopra.
2. Nella dashboard di Cloudflare, **DNS** → **Records**: vanno tolti i record A e CNAME di `lorenzozuin.com` e di `www`, se portano
   altrove. I record MX e TXT, quelli della posta e quelli degli altri sottodomini (`docs-review`, `napkin`) restano.
3. **Workers & Pages** → `lorenzozuin` → **Custom domains** → **Set up a custom domain** → `lorenzozuin.com`, poi
   `www.lorenzozuin.com`. Cloudflare crea i record nuovi.

## Spotify: il brano in ascolto

La cartella `functions/` viene pubblicata da Pages insieme al sito. `/api/ascolto` risponde con il brano in ascolto, oppure
con l'ultimo ascoltato. Il pannello della musica lo mostra sempre, la barra solo mentre suona. Finché mancano le tre
chiavi la risposta è vuota (204) e il brano non compare.

1. Con un account Spotify **Premium**, su [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) →
   **Create app**. Redirect URI: `http://127.0.0.1:8888/callback`, scritto esattamente così, poi **Add**.
2. Sul proprio computer, nella cartella del progetto: `npm run spotify`. Lo script chiede Client ID e Client Secret, mostra
   l'indirizzo per il consenso e stampa il refresh token.
3. Ogni comando chiede il valore da incollare:

   ```powershell
   npx wrangler pages secret put SPOTIFY_CLIENT_ID --project-name lorenzozuin
   npx wrangler pages secret put SPOTIFY_CLIENT_SECRET --project-name lorenzozuin
   npx wrangler pages secret put SPOTIFY_REFRESH_TOKEN --project-name lorenzozuin
   ```
4. Pubblicare di nuovo: le chiavi valgono dalla pubblicazione successiva.

Il refresh token vale sei mesi dal consenso, e l'uso non lo prolunga. Quando scade, il brano non compare più: vanno ripetuti il
passo 2, l'ultimo comando del passo 3 e il passo 4.
