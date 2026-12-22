# its-a-me-lorenzo

Il sito personale di Lorenzo Zuin, per lorenzozuin.com. Ci sono due versioni, con gli stessi contenuti, ognuna in
italiano e in inglese:

- **`/` e `/en/`, le carte**: ogni progetto è una carta olografica. Le carte escono da una bustina, si aprono a ventaglio e fanno
  da menu.
- **`/scrivania` e `/en/desk`, la scrivania**: una scrivania in 3D con il logo sul muro. Ogni progetto è un oggetto che si apre con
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
npm run carte      # ridisegna le facce delle carte in public/carte (richiede Playwright con Chromium); con «-- en» quelle in inglese
npm run ferma      # rifà le foto della scrivania per chi non vede il 3D (richiede Playwright con Chromium)
npm run marchio    # rifà icone e dorso delle carte dal logo (richiede Playwright con Chromium)
npm run spotify    # ottiene il token di Spotify da salvare su Cloudflare (vedi cloudflare/README.md)
```

## Struttura

```
src/
  pages/         gli indirizzi: index, scrivania, en/index, en/desk, 404
  pagine/        Carte e Scrivania: le due pagine, uguali per le due lingue
  testi/         lingua.ts: le lingue, i loro indirizzi e la funzione che sceglie il testo
  layouts/       Base.astro: head, dati per i motori di ricerca, scelta fra 3D e immagini
  sezioni/       una per schermata: Apertura, Bucklet, DocsReview, Zenit, Plugin, Coperta, ChiSono, Contatti; Mano (le carte in basso)
  componenti/    Carta (il posto di una carta grande), Ventaglio, Batteria, Musica (il tasto), Lingue (il selettore), Spotify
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

- **Lingue**: ogni testo è scritto nelle due lingue nello stesso punto, `t('italiano', 'inglese')`. I dati sono funzioni della lingua:
  `persona(l)`, `progetti(l)`.
- **Contatti**: `src/data/persona.ts`. Un canale compare in pagina solo se ha un indirizzo.
- **Progetti**: testi e collegamenti in `src/data/progetti.ts`, il disegno in `scripts/carte/carte.html`. Dopo aver
  cambiato il disegno si eseguono `npm run carte` e `npm run carte -- en`.
- **Carta coperta**: è la quinta carta. Per scoprirla si disegna la sua faccia e si toglie il caso `coperta` da
  `regia.ts`, `tavolo.ts` e `Carta.astro`.

## La scrivania

La scena è modellata e illuminata in Blender. Gli script calcolano la luce una volta sola e la scrivono nelle immagini: il
browser disegna oggetti già illuminati, senza luci né ombre da calcolare. Ci sono due luci, giorno e sera, e la lampada
passa dall'una all'altra. La pagina parte con quella che corrisponde al tema del sistema.

Gli oggetti che si aprono sono dieci: telefono, tablet, portatile, tovagliolo, mazzo, cassa, rullante, taccuino, ciotola di
ramen e biglietto da visita. Tazza, pianta, monete, dadi e stilo sono di scena. Ogni oggetto è una `Voce` di `voci.ts`: la funzione
`posa` riceve quanto è aperto e da quanti secondi, e calcola la posizione di tutto. Così si può chiudere a metà strada.

### Come ci si muove

Un clic o un tocco apre un oggetto. Con la rotella in avanti si entra nell'oggetto sotto il puntatore, e ancora in avanti nel suo
sito a tutto schermo; all'indietro si torna. Appena il puntatore si sposta sopra un sito, la rotella lo scorre. Con la tastiera, Tab
mostra l'elenco delle voci sopra la barra: è lo stesso elenco che si vede quando manca il 3D.

### I siti negli schermi

ZENIT Lab si apre sul portatile e Docs Review sul tablet, dentro un iframe disteso sul vetro con una trasformazione CSS: si
leggono e si usano da lì. «A tutto schermo» ingrandisce lo stesso iframe, senza ricaricare la pagina.

Il tablet sta in orizzontale sul computer e in verticale sul telefono. A riposo mostra `docs.webp`, una schermata vera di
Docs Review; quando si apre, l'app vera prende il suo posto. Napkin si apre sul tovagliolo di carta.

I siti si preparano nei secondi dopo l'arrivo, uno alla volta, e al passaggio sull'oggetto. Finché non
sono pronti si vede la loro fotografia. Le fotografie si rifanno con `node scripts/scrivania/siti.mjs`; con `-en` quelle
in inglese.

Un sito si può mostrare solo se lo permette con le sue intestazioni. Lo dice il campo `sito.dentro` di
`src/data/progetti.ts`; quando è falso, sullo schermo resta la fotografia. Il campo `accetta`
contiene i domini permessi, quando non sono tutti. bucklet.app accetta solo `lorenzozuin.com` e `www.lorenzozuin.com`: da altri
indirizzi, comprese le anteprime di Cloudflare Pages e il proprio computer, sul telefono si vede la fotografia.

### Il taccuino

Il taccuino ha tre aperture: lavoro, scienza e hobby. I testi del pannello stanno in `src/pagine/Scrivania.astro`, i disegni in
`src/scrivania/taccuino.ts`. Ogni disegno è un elenco di tratti nell'ordine in cui la penna li fa: `tracciato.ts` ne ricava
un'immagine che dice, punto per punto, quando arriva l'inchiostro. La stessa sequenza muove la penna.

La pagina del cielo si disegna con la data del giorno: i pianeti sono alla loro longitudine e la luna nella sua fase.

Le lettere sono di EMS Tech, un carattere a tratto singolo. `lettere.json` si rifà con `node scripts/scrivania/lettere.mjs` e il
file `EMSTech.svg` del pacchetto npm `hersheytext`.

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
python3 scarica.py     # la pianta e i legni da Poly Haven
./tutto.sh             # scrive public/scrivania
```

Le due foto `ferma` si rifanno con `npm run build` e poi
`npm run ferma`.

La pianta e i legni sono di [Poly Haven](https://polyhaven.com), con licenza CC0. Gli altri oggetti sono modellati in
`scripts/scrivania/mod.py`. Le icone, e la corona sulla sterlina, sono di [Phosphor](https://phosphoricons.com), con licenza MIT.
I caratteri Archivo, Outfit ed EMS Tech hanno licenza OFL: i testi sono in `public/font`.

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
