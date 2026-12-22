# its-a-me-lorenzo

Il sito personale di Lorenzo Zuin, per lorenzozuin.com. Ci sono due versioni, con gli stessi contenuti:

- **`/`, le carte**: ogni progetto è una carta olografica. Le carte escono da una bustina, si aprono a ventaglio e fanno
  da menu.
- **`/scrivania`, la scrivania**: una scrivania in 3D con il logo sul muro. Ogni progetto è un oggetto che si apre con
  un'animazione sua, e sul portatile si aprono i siti veri.

Con che cosa è fatto:

- **Astro** genera HTML statico. In pagina ci sono solo moduli TypeScript.
- **WebGL2** disegna le carte su un'unica tela trasparente (`src/carte`), senza librerie. La scrivania (`src/scrivania`) usa
  `ogl`, una libreria piccola, caricata solo in quella pagina.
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
npm run ferma      # rifà le foto della scrivania per chi non vede il 3D (richiede Playwright con Chromium)
npm run marchio    # rifà icone e dorso delle carte dal logo (richiede Playwright con Chromium)
npm run spotify    # ottiene il token di Spotify da salvare su Cloudflare (vedi cloudflare/README.md)
```

## Struttura

```
src/
  pages/         index (le carte), scrivania, 404
  layouts/       Base.astro: head, dati per i motori di ricerca, scelta fra 3D e immagini
  sezioni/       una per schermata: Apertura, Bucklet, DocsReview, Zenit, Plugin, Coperta, ChiSono, Contatti; Mano (le carte in basso)
  componenti/    Carta (il posto di una carta grande), Ventaglio, Batteria, Musica (il tasto), Spotify
  carte/         shader, motore (WebGL2), molla, regia (chi va dove), tavolo (collega la pagina alle carte)
  giochi/        le prove dei progetti e la batteria; ognuno si carica quando la sua sezione si avvicina
  scrivania/     scrivania (camera, tocchi, pannelli), voci (gli oggetti e le loro animazioni), palco (scheda grafica),
                 ombreggiatori, fogli (i disegni a penna), schermi (i siti veri), insegna (il logo sul muro), geometria, moto
  marchio/       il logo: segno.json (i contorni), colori.json, Marchio (il segno in pagina), Strati (i contorni, una volta sola)
  suoni/         musica.ts (la musica generata), tasto.ts (accende e spegne), spotify.ts (il riquadro del brano)
  data/          progetti.ts e persona.ts: i contenuti; moka.ts: il documento aperto in Docs Review
scripts/carte/      il disegno delle carte e lo script che lo trasforma in WebP
scripts/scrivania/  la scena di Blender e gli script che la trasformano nei file di public/scrivania
```

## Modificare i contenuti

- **Contatti**: `src/data/persona.ts`. Un canale compare in pagina solo se ha un indirizzo.
- **Progetti**: testi e collegamenti in `src/data/progetti.ts`, il disegno in `scripts/carte/carte.html`. Dopo aver
  cambiato il disegno si esegue `npm run carte`.
- **Carta coperta**: è la quinta carta. Per scoprirla si disegna la sua faccia e si toglie il caso `coperta` da
  `regia.ts`, `tavolo.ts` e `Carta.astro`.

## La scrivania

La scena è modellata e illuminata in Blender. Gli script calcolano la luce una volta sola e la scrivono nelle immagini: il
browser disegna oggetti già illuminati, senza luci né ombre da calcolare. Ci sono due luci, giorno e sera, e la lampada
passa dall'una all'altra. La pagina parte con quella che corrisponde al tema del sistema.

Gli oggetti che si aprono sono otto: telefono, tablet, portatile, mazzo, cassa, bacchette, taccuino e biglietto da
visita. Tazza, pianta, dadi e stilo sono di scena. Ogni oggetto è una `Voce` di `voci.ts`: la funzione
`posa` riceve quanto è aperto e da quanti secondi, e calcola la posizione di tutto. Così si può chiudere a metà strada.

### I siti negli schermi

ZENIT Lab si apre sul portatile e Docs Review sul tablet, dentro un iframe disteso sul vetro con una trasformazione CSS: si
leggono e si usano da lì. «A tutto schermo» ingrandisce lo stesso iframe, senza ricaricare la pagina.

Il tablet sta in orizzontale sul computer e in verticale sul telefono. A riposo mostra `docs.webp`, una schermata vera di
Docs Review; quando si apre, l'app prende il suo posto con lo stesso documento, già annotato, che riceve nell'indirizzo. Le
due schermate si rifanno con `npm run build` e poi `node scripts/scrivania/docs.mjs`.

Un sito si può mostrare solo se lo permette con le sue intestazioni. Lo dice il campo `sito.dentro` di
`src/data/progetti.ts`; quando è falso, sullo schermo resta l'immagine. Oggi bucklet.app lo vieta. Per aprirlo sul telefono,
nel file `_headers` di quel sito:

- `frame-ancestors 'none'` diventa `frame-ancestors 'self' https://lorenzozuin.com https://www.lorenzozuin.com`;
- si toglie la riga `X-Frame-Options: DENY`.

Poi qui si scrive `dentro: true`.

### Il logo

I contorni e i colori stanno in `src/marchio`. Da lì li prendono la pagina, l'insegna sul muro, lo schermo del portatile, la tazza,
il taccuino, i biglietti da visita, il dorso delle carte e le icone. I colori delle ombre e dei riflessi nella scena sono quelli della cottura: se
cambia il colore del muro o del taccuino, la scena va rifatta. La geometria dell'insegna è in `geometria.bin`: se cambiano i
contorni si rifà con `esporta.py`.

### Senza 3D

Quando manca WebGL2, manca JavaScript o il sistema chiede meno movimento, la pagina mostra una foto della scrivania e i
testi uno sotto l'altro.

### Rifare la scena

Servono Python con `bpy`, `numpy` e `Pillow`:

```
cd scripts/scrivania
python3 scarica.py     # la pianta e il legno da Poly Haven
./tutto.sh             # scrive public/scrivania
```

`bucklet.webp` è una schermata dell'app e si sostituisce a mano. Le due foto `ferma` si rifanno con `npm run build` e poi
`npm run ferma`.

La pianta e il legno sono di [Poly Haven](https://polyhaven.com), con licenza CC0. Gli altri oggetti sono modellati in
`scripts/scrivania/mod.py`.
I caratteri Archivo e Outfit hanno licenza OFL (`public/font/archivo-OFL.txt`, `public/font/outfit-OFL.txt`).

## Come funziona il movimento delle carte

Il CSS dispone nella pagina i posti delle carte: elementi veri, con link e bottoni. `regia.ts` legge dove si trovano e
porta le carte lì con delle molle. Lo scorrimento è quello del browser. Il ciclo di disegno si spegne da solo quando
tutto è fermo, dopo 16 secondi senza interazioni.

Sui telefoni la tela scorre insieme alla pagina, così una carta non resta indietro rispetto al suo posto. Su schermi larghi
sta ferma, perché lì ci sono anche le carte in basso. Dopo un clic su una carta il viaggio finisce quando la pagina si
ferma. La sezione corrente si misura, senza IntersectionObserver: dentro una cornice di un altro sito il suo margine non vale.

Le carte diventano immagini ferme, con gli stessi link e gli stessi bottoni, in quattro casi: manca WebGL2, manca
JavaScript, il sistema chiede meno movimento, oppure la macchina non regge i fotogrammi. Nell'ultimo caso prima si
abbassa la risoluzione della tela.
