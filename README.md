# its-a-me-lorenzo

Il sito personale di Lorenzo Zuin, per lorenzozuin.com. Ci sono due versioni, con gli stessi contenuti, ognuna in
inglese, la lingua predefinita, e in italiano:

- **`/` e `/it/`, le carte**: ogni progetto è una carta olografica. Le carte escono da una bustina, formano un ventaglio e fanno
  da menu.
- **`/desk` e `/it/scrivania`, la scrivania**: una scrivania in 3D con il logo sul muro. Ogni progetto è un oggetto con la sua
  animazione, e gli schermi mostrano i siti veri.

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
npm run carte      # ridisegna le facce delle carte in public/carte (richiede Playwright con Chromium); con «-- en» quelle in inglese
npm run ferma      # rifà le foto della scrivania per chi non vede il 3D (richiede Playwright con Chromium)
npm run marchio    # rifà icone e dorso delle carte dal logo (richiede Playwright con Chromium)
npm run spotify    # ottiene il token di Spotify da salvare su Cloudflare (vedi cloudflare/README.md)
```

## Struttura

```
src/
  pages/         gli indirizzi: index, desk, it/index, it/scrivania, 404
  pagine/        Carte e Scrivania: le due pagine, uguali per le due lingue
  testi/         lingua.ts: le lingue, i loro indirizzi e la funzione che sceglie il testo
  layouts/       Base.astro: head, dati per i motori di ricerca, scelta fra 3D e immagini
  sezioni/       una per schermata: Apertura, Bucklet, DocsReview, Zenit, Plugin, Coperta, ChiSono, Contatti; Mano (le carte in basso)
  componenti/    Carta (il posto di una carta grande), Ventaglio, Batteria, Musica (il tasto), Lingue (il selettore), Spotify
  carte/         shader, motore (WebGL2), molla, regia (chi va dove), tavolo (collega la pagina alle carte)
  giochi/        le prove dei progetti e la batteria; ognuno viene caricato quando la sua sezione è vicina
  scrivania/     scrivania (camera, tocchi, pannelli), voci (gli oggetti e le loro animazioni), palco (scheda grafica),
                 ombreggiatori, fogli (i disegni a penna), schermi (i siti veri), insegna (il logo sul muro), geometria, moto
  marchio/       il logo: segno.json (i contorni), colori.json, Marchio (il segno in pagina), Strati (i contorni, una volta sola)
  suoni/         musica.ts (la musica generata), tasto.ts (accende e spegne), spotify.ts (il riquadro del brano)
  data/          progetti.ts e persona.ts: i contenuti
scripts/carte/      il disegno delle carte e lo script che lo trasforma in WebP
scripts/scrivania/  la scena di Blender e gli script che la trasformano nei file di public/scrivania
```

## Modificare i contenuti

- **Lingue**: ogni testo è scritto nelle due lingue nello stesso punto, `t('italiano', 'inglese')`. I dati sono funzioni della lingua:
  `persona(l)`, `progetti(l)`.
- **Contatti**: `src/data/persona.ts`. Un canale compare in pagina solo se ha un indirizzo.
- **Progetti**: testi e collegamenti in `src/data/progetti.ts`, il disegno in `scripts/carte/carte.html`. Dopo aver
  cambiato il disegno vanno eseguiti `npm run carte` e `npm run carte -- en`.
- **Carta coperta**: è la quinta carta. Per scoprirla vanno disegnata la sua faccia e tolto il caso `coperta` da
  `regia.ts`, `tavolo.ts` e `Carta.astro`.

## La scrivania

La scena è modellata e illuminata in Blender. Gli script calcolano la luce una volta sola e la scrivono nelle immagini: il
browser disegna oggetti già illuminati, senza luci né ombre da calcolare. Ci sono due luci, giorno e sera, e la lampada
passa dall'una all'altra. La pagina parte con quella che corrisponde al tema del sistema.

Gli oggetti da aprire sono undici: telefono, tablet, portatile, tovagliolo, mazzo, cassa, rullante, taccuino, ciotola di
ramen, mensola con i Lego e biglietto da visita. Tazza, pianta, monete, dadi e stilo sono di scena. Ogni oggetto è una `Voce` di `voci.ts`: la funzione
`posa` riceve quanto è aperto e da quanti secondi, e calcola la posizione di tutto. Così la chiusura può partire anche a metà strada.

### Movimenti

All'arrivo ogni oggetto mostra per un attimo il suo nome. Un clic o un tocco apre un oggetto. La rotella in avanti entra
nell'oggetto sotto il puntatore, e ancora in avanti nel suo sito a tutto schermo; all'indietro esce. Quando il puntatore è sopra un
sito, dopo il primo movimento la rotella lo scorre. Con la tastiera, Tab mostra l'elenco delle voci sopra la barra: è lo stesso
elenco della pagina senza 3D.

Sul telefono la scrivania ha tre tappe, elencate in `TAPPE` di `scrivania.ts`: a riposo la vista è sempre in una delle tre, dove
gli oggetti stanno interi. Il segno sopra la barra indica quale. I gesti sono gli stessi sulla scena e sul pannello:

- di lato si va lungo la scrivania: da una tappa all'altra, oppure, con un oggetto aperto, a quello vicino;
- giù il pannello si chiude, e la camera lo segue;
- un tocco apre.

Il punto toccato resta sotto il dito. Al rilascio la vista continua con la velocità del dito fino alla tappa.

### La mensola

Il razzo e il torii sono fatti di mattoni separati, in `scripts/scrivania/mensola.py`. Ogni mattone ha la sua luce anche per le
facce che gli altri coprono, così resta corretto quando il modello è smontato. La mensola usa immagini proprie, `mensola-*.webp`:
per cambiarla sono sufficienti `prepara_mensola.py` e le cotture `mensola`, `smontata`, `libera` e `muro`.

### I siti negli schermi

ZENIT Lab è sul portatile, Docs Review sul tablet, Bucklet sul telefono e Napkin su un tovagliolo di carta. Ogni sito sta dentro
un iframe disteso sul vetro con una trasformazione CSS. «A tutto schermo» ingrandisce lo stesso iframe, senza ricaricare la pagina.

Una trasformazione 3D ingrandisce la pagina già disegnata, e il testo diventa sfocato. Per questo i vetri paralleli allo schermo
usano una trasformazione piana, e quelli inclinati ingrandiscono la pagina con `zoom`: `piana` e `nitida`, in `schermi.ts`.

Il tablet sta in orizzontale sul computer e in verticale sul telefono. A riposo mostra `docs.webp`, una schermata vera di
Docs Review; all'apertura l'app vera prende il suo posto.

I siti vengono caricati nei secondi dopo l'arrivo, uno alla volta, oppure al passaggio sull'oggetto. Finché non
sono pronti gli schermi mostrano la loro fotografia. `node scripts/scrivania/siti.mjs` rifà le fotografie; con `-en` quelle
in inglese.

Un sito può stare in uno schermo solo se lo permette con le sue intestazioni. Lo indica il campo `sito.dentro` di
`src/data/progetti.ts`; quando è falso, sullo schermo resta la fotografia. Il campo `accetta`
contiene i domini permessi, quando non sono tutti. bucklet.app accetta solo `lorenzozuin.com` e `www.lorenzozuin.com`: da altri
indirizzi, comprese le anteprime di Cloudflare Pages e il proprio computer, sul telefono c'è la fotografia.

### Il taccuino

Il taccuino ha tre aperture: lavoro, scienza e hobby. I testi del pannello stanno in `src/pagine/Scrivania.astro`, i disegni in
`src/scrivania/taccuino.ts`. Ogni disegno è un elenco di tratti nell'ordine in cui la penna li fa: `tracciato.ts` ne ricava
un'immagine che dice, punto per punto, quando arriva l'inchiostro. La stessa sequenza muove la penna.

La pagina del cielo usa la data del giorno: i pianeti sono alla loro longitudine e la luna nella sua fase.

Le lettere sono di EMS Tech, un carattere a tratto singolo. Per rifare `lettere.json` sono necessari `node scripts/scrivania/lettere.mjs` e il
file `EMSTech.svg` del pacchetto npm `hersheytext`.

### Il logo

I contorni e i colori stanno in `src/marchio`. Da lì li prendono la pagina, l'insegna sul muro, lo schermo del portatile, la tazza,
il taccuino, i biglietti da visita, il dorso delle carte e le icone. I colori delle ombre e dei riflessi nella scena sono quelli della cottura: se
cambia il colore del muro o del taccuino, la scena va rifatta. La geometria dell'insegna è in `geometria.bin`: se cambiano i
contorni va rifatta con `esporta.py`.

### Senza 3D

Quando manca WebGL2, manca JavaScript o il sistema chiede meno movimento, la pagina mostra una foto della scrivania e i
testi uno sotto l'altro.

### Rifare la scena

Sono necessari Python con `bpy`, `numpy` e `Pillow`:

```
cd scripts/scrivania
python3 scarica.py     # la pianta e i legni da Poly Haven
./tutto.sh             # scrive public/scrivania
```

Per rifare le due foto `ferma`: `npm run build` e poi `npm run ferma`.

La pianta e i legni sono di [Poly Haven](https://polyhaven.com), con licenza CC0. Gli altri oggetti sono modellati in
`scripts/scrivania/mod.py` e `mensola.py`. Le icone, e la corona sulla sterlina, sono di [Phosphor](https://phosphoricons.com), con licenza MIT.
I caratteri Archivo, Outfit ed EMS Tech hanno licenza OFL: i testi sono in `public/font`.

## Come funziona il movimento delle carte

Il CSS dispone nella pagina i posti delle carte: elementi veri, con link e bottoni. `regia.ts` legge la loro posizione e
ci porta le carte con delle molle. Lo scorrimento è quello del browser. Dopo 16 secondi senza interazioni, quando
tutto è fermo, il ciclo di disegno finisce.

Sui telefoni la tela scorre insieme alla pagina, così una carta non resta indietro rispetto al suo posto. Su schermi larghi
sta ferma, perché lì ci sono anche le carte in basso. Dopo un clic su una carta il viaggio finisce quando la pagina è
ferma. La sezione corrente viene misurata, senza IntersectionObserver: dentro una cornice di un altro sito il suo margine non vale.

Le carte diventano immagini ferme, con gli stessi link e gli stessi bottoni, in quattro casi: manca WebGL2, manca
JavaScript, il sistema chiede meno movimento, oppure la macchina non regge i fotogrammi. Nell'ultimo caso prima
scende la risoluzione della tela.
