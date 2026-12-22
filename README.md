# its-a-me-lorenzo

Il sito personale di Lorenzo Zuin, per lorenzozuin.com. Una pagina sola: ogni progetto è una carta olografica, le carte
escono da una bustina, si aprono a ventaglio e fanno da menu.

- **Astro** genera HTML statico. In pagina ci sono solo moduli TypeScript, senza librerie grafiche o di animazione.
- **WebGL2** disegna le carte su un'unica tela trasparente (`src/carte`).
- **Web Audio API** genera la musica di sottofondo e i suoni della batteria, senza file audio.
- **Spotify**: una funzione di Cloudflare Pages (`functions/api/ascolto.js`) restituisce il brano in ascolto.

## Comandi

```
npm install
npm run dev        # http://localhost:4321
npm run build      # produce dist/
npm run preview    # serve dist/
npm run check      # controllo dei tipi
npm run carte      # ridisegna le facce delle carte in public/carte (richiede Playwright con Chromium)
npm run spotify    # ottiene il token di Spotify da salvare su Cloudflare (vedi cloudflare/README.md)
```

## Struttura

```
src/
  pages/         index, 404
  layouts/       Base.astro: head, dati per i motori di ricerca, scelta fra 3D e immagini
  sezioni/       una per schermata: Apertura, Bucklet, DocsReview, Zenit, Plugin, Coperta, ChiSono, Contatti; Mano (le carte in basso)
  componenti/    Carta (il posto di una carta grande), Ventaglio, Batteria, Musica (il tasto), Spotify
  carte/         shader, motore (WebGL2), molla, regia (chi va dove), tavolo (collega la pagina alle carte)
  giochi/        le prove dei progetti e la batteria; ognuno si carica quando la sua sezione si avvicina
  suoni/         musica.ts (la musica generata), tasto.ts (accende e spegne), spotify.ts (il riquadro del brano)
  data/          progetti.ts e persona.ts: i contenuti
scripts/carte/   il disegno delle carte e lo script che lo trasforma in WebP
```

## Modificare i contenuti

- **Contatti**: `src/data/persona.ts`. Un canale compare in pagina solo se ha un indirizzo.
- **Progetti**: testi e collegamenti in `src/data/progetti.ts`, il disegno in `scripts/carte/carte.html`. Dopo aver
  cambiato il disegno si esegue `npm run carte`.
- **Carta coperta**: è la quinta carta. Per scoprirla si disegna la sua faccia e si toglie il caso `coperta` da
  `regia.ts`, `tavolo.ts` e `Carta.astro`.

## Come funziona il movimento

Il CSS dispone nella pagina i posti delle carte: elementi veri, con link e bottoni. `regia.ts` legge dove si trovano e
porta le carte lì con delle molle. Lo scorrimento è quello del browser. Il ciclo di disegno si spegne da solo quando
tutto è fermo, dopo 16 secondi senza interazioni.

Sui telefoni la tela scorre insieme alla pagina, così una carta non resta indietro rispetto al suo posto. Su schermi larghi
sta ferma, perché lì ci sono anche le carte in basso. Dopo un clic su una carta il viaggio finisce quando la pagina si
ferma. La sezione corrente si misura, senza IntersectionObserver: dentro una cornice di un altro sito il suo margine non vale.

Le carte diventano immagini ferme, con gli stessi link e gli stessi bottoni, in quattro casi: manca WebGL2, manca
JavaScript, il sistema chiede meno movimento, oppure la macchina non regge i fotogrammi. Nell'ultimo caso prima si
abbassa la risoluzione della tela.
