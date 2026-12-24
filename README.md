# its-a-me-lorenzo

Il sito personale di Lorenzo Zuin, per lorenzozuin.com: una scrivania in 3D con il logo sul muro. Ogni progetto e ogni hobby è un
oggetto con la sua animazione. Gli schermi mostrano i siti veri. Chi non vede il 3D trova le stesse cose su sette carte da collezione.
L'inglese, la lingua predefinita, è in `/`; l'italiano in `/it/`.

Con che cosa è fatto:

- **Astro** genera HTML statico. In pagina ci sono solo moduli TypeScript.
- **WebGL2**, con la piccola libreria `ogl`, disegna la scena (`src/scrivania`). La luce è calcolata prima, in Blender.
- **Web Audio API** per il volume della musica di sottofondo, i coni della cassa, i suoni degli oggetti e la batteria.
- **Spotify**: una funzione di Cloudflare Pages (`functions/api/ascolto.js`) restituisce il brano in ascolto. Compare nel pannello
  della musica e, mentre suona, anche nella barra.

Per pubblicarlo: [cloudflare/README.md](cloudflare/README.md).

## Comandi

```
npm install
npm run dev        # http://localhost:4321
npm run build      # produce dist/
npm run preview    # serve dist/
npm run check      # controllo dei tipi
npm run ferma      # rifà le foto della scena: anteprima dei collegamenti, 404 (richiede Playwright con Chromium)
npm run carte      # ridisegna le carte della pagina senza 3D (richiede Playwright con Chromium)
npm run marchio    # rifà icone e dorso delle carte dal logo (richiede Playwright con Chromium)
npm run spotify    # ottiene il token di Spotify da salvare su Cloudflare (vedi cloudflare/README.md)
```

## Struttura

```
src/
  pages/         gli indirizzi: index, it/index, 404, it/404, sitemap.xml
  pagine/        Sito (sceglie fra scrivania e carte), Scrivania (i testi e i pannelli) e NonTrovata (la 404): uguali per le due lingue
  testi/         lingua.ts: le lingue, i loro indirizzi e la funzione che sceglie il testo
  layouts/       Base.astro: head, colori del logo, dati per i motori di ricerca
  componenti/    Batteria, Musica (il tasto), Lingue (il selettore), Spotify (il riquadro del brano), InAscolto (il brano nella barra)
  scrivania/     scrivania (camera, tocchi, pannelli), voci (gli oggetti e le loro animazioni), palco (scheda grafica),
                 ombreggiatori, fogli (i disegni a penna), schermi (i siti veri), insegna (il logo sul muro), geometria, moto
  carte/         la pagina senza 3D: una sezione per carta, carte.ts (i dati), lamine.css (le olografie), tavolo.ts (il movimento)
  officina/      ciò che si muove con la fisica o nasce dal codice: razzo, lampada, cielo, orto, dadi, papera, bottiglia, caffè, raggi X, epoche, segreti
  giochi/        la batteria e le prove accanto alle carte; ognuno viene caricato quando la sua sezione è vicina
  marchio/       il logo: segno.json (i contorni), colori.json, Marchio (il segno in pagina), Strati (i contorni, una volta sola)
  suoni/         musica.ts (i brani di sottofondo e i suoni degli oggetti), tasto.ts (accende, spegne, sceglie), spotify.ts (chiede e mostra il brano)
  data/          progetti.ts e persona.ts: i contenuti
scripts/cielo.mjs   prepara le stelle
scripts/suoni/      prepara i suoni
scripts/scrivania/  la scena di Blender e gli script che la trasformano nei file di public/scrivania
scripts/carte/      il disegno delle carte, da cui vengono i file di public/carte
functions/          la funzione di Cloudflare per Spotify
```

## Modificare i contenuti

- **Lingue**: ogni testo è scritto nelle due lingue nello stesso punto, `t('italiano', 'inglese')`. I dati sono funzioni della lingua:
  `persona(l)`, `progetti(l)`.
- **Contatti**: `src/data/persona.ts`. Un canale compare in pagina solo se ha un indirizzo.
- **Progetti**: nomi, indirizzi e siti in `src/data/progetti.ts`; i testi dei pannelli in `src/pagine/Scrivania.astro`,
  quelli delle carte in `src/carte`. Ciò che è scritto sulle carte è disegnato: sta in `scripts/carte/carte.html` e va rifatto con `npm run carte`.

## Le carte

Sono sette, una per progetto. Ognuna riprende un tipo di carta conosciuto, con la sua lamina olografica, senza marchi né cornici copiate:

| Carta | Tipo | Lamina |
| --- | --- | --- |
| Bucklet | mostri da allenare | bolle e stelle sul bordo |
| Seasick | pirati | onde incise e granelli |
| Docs Review | magie | tutta la carta è uno specchio colorato |
| ZENIT Lab | tarocchi | oro a caldo |
| Napkin | carte francesi | argento a freddo |
| Ocio | illustrazione intera | cerchi incisi attorno alla luna |
| Plugin | duelli | righe incrociate |

Una carta è fatta a strati, come quelle di cartone. Sotto c'è la lamina, un elemento con più sfondi fusi fra loro; sopra la stampa, un'immagine
trasparente dove la lamina si deve vedere; davanti la figura, staccata di qualche millimetro, e il lucido. `render.mjs` ricava le parti
trasparenti disegnando ogni carta due volte, con la lamina nera e con la lamina bianca. La luce è un punto, `--x` e `--y`: la muovono il
puntatore, lo scorrimento o, sul telefono, l'inclinazione. Su iPhone il sensore richiede un permesso che la pagina non chiede: lì vale lo scorrimento.

Nella frase dell'apertura cambia una parola, «un'app», «un sito», «un gioco», «un plugin»: è `parola.ts`. Quando si indica una carta del ventaglio
la parola dice che cos'è quella. Con meno movimento resta «un progetto».

Le carte si girano con un clic, dalla tastiera o trascinandole. Si muovono con delle molle, in `tavolo.ts`, con un solo ciclo di fotogrammi acceso
finché qualcosa si muove. Con la preferenza di sistema per meno animazioni girano all'istante e niente si muove da solo.

## La scrivania

La scena è modellata e illuminata in Blender. Gli script calcolano la luce una volta sola e la scrivono nelle immagini: il
browser disegna oggetti già illuminati, senza luci né ombre da calcolare. Ci sono due luci, giorno e sera, e la lampada
passa dall'una all'altra. La pagina parte con quella che corrisponde al tema del sistema.

Gli oggetti da aprire sono tredici: telefono, tablet, portatile, tovagliolo, papera, bottiglia, mazzo, cassa, rullante, taccuino, ciotola di
ramen, mensola con i Lego e biglietto da visita. La lampada cambia la luce, la pianta grassa è di scena; tazza, dadi e vasetto
dei pomodori fanno qualcosa sul posto. Ogni oggetto
è una `Voce` di `voci.ts`: la funzione `posa` riceve quanto è aperto e da quanti secondi, e calcola la posizione di tutto.
La chiusura può quindi partire anche con l'oggetto aperto a metà.

### Come capire che cosa aprire

Ogni oggetto da aprire ha un alone corallo e un gesto proprio: il portatile accende lo schermo e la luce sotto i tasti, le
bacchette battono sul rullante, lo stilo cerchia il titolo sul tablet, il mazzo apre un ventaglio, la papera salta, il razzo decolla e torna.

- Dopo 18 secondi senza aprire niente (`PAUSA` in `scrivania.ts`) un oggetto fa il suo gesto e mostra il suo nome. Poi un altro ogni 18 secondi, prima quelli
  non ancora aperti. Sul telefono, solo quelli della tappa in vista.
- L'oggetto sotto il puntatore, o con il fuoco della tastiera, fa subito il suo gesto, e lo ripete dopo otto secondi.
- Quando il puntatore è in movimento, o dopo un tocco in un punto vuoto, l'alone è visibile su tutti.

Con un oggetto aperto i gesti sono fermi. Il gesto è `cenno` di ogni `Voce` in `voci.ts`, la sequenza è in `scrivania.ts`, l'alone in
`alone.ts`. Gli oggetti fermi da accendere sono ritagliati dalla geometria al caricamento: `separa`, in `palco.ts`. Con la
preferenza di sistema per meno animazioni il 3D non viene caricato, se non su richiesta.

### Movimenti

Un clic o un tocco apre un oggetto. La rotella in avanti entra nell'oggetto sotto il puntatore, e ancora in avanti nel suo
sito a tutto schermo; all'indietro esce. Quando il puntatore è sopra un sito, dopo il primo movimento la rotella lo scorre.
Con la tastiera, Tab mostra l'elenco delle voci sopra la barra.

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

### La papera

Rimanda a «Seasick», `seasick.lorenzozuin.com`. Il gioco non accetta di stare dentro un'altra pagina
(`frame-ancestors 'none'`): sulla scrivania non c'è uno schermo ma una sua nave. È in `papera.ts` e non passa da Blender. La forma è scritta
come distanza da una superficie, ellissoidi fusi fra loro, e `scultura.ts` la trasforma in triangoli al caricamento. Aperta, sotto di
lei cresce un tondo di mare: le onde sono calcolate con la stessa formula nell'ombreggiatore e nel codice, che ne ricava altezza e inclinazione
della papera. Un tocco sull'acqua spara un colpo; senza tocchi ne cade uno ogni 2,6 secondi.

### La bottiglia

Rimanda a «Ocio», `ocio.lorenzozuin.com`, che come l'altro gioco non accetta di stare dentro una pagina. È in
`bottiglia.ts`. Trascinandola si inclina e l'acqua resta in piano: per ogni sezione del vetro l'ombreggiatore calcola dove passa il pelo
dell'acqua e disegna la superficie e la parete bagnata. Un tocco sul vetro dà gas al barchino.

### Il ramen

Dal pannello si sceglie un ingrediente e le bacchette lo prendono: le fette fra una bacchetta sopra e una sotto, l'uovo dai lati, il
cipollotto a ciuffo, gli spaghetti a cavallo delle due. Le prese sono in `prese`, dentro `giappone` di `voci.ts`. Gli ingredienti si guardano da vicino e
usano immagini proprie, `ramen-*.webp`: per cambiarli sono sufficienti gli ultimi passi di `tutto.sh`, quelli con `ramen.py`.

### Il lancio del razzo

Nel pannello dei Lego «Lancia il razzo» fa decollare il razzo; il booster torna sulla mensola guidato da una rete neurale. La rete
ha sei ingressi, otto neuroni e due uscite, 74 numeri in tutto: `rete.ts`. Parte da numeri casuali e impara nel browser, per
evoluzione: dopo ogni lancio si allena per dieci generazioni. Il pannello disegna la rete com'è in quel momento e dice quante volte su
100 atterra in simulazione. In una prova con otto partenze diverse, dopo 30 generazioni atterrava fra 91 e 100 volte su 100
in sette casi, 28 in uno; dopo 40 generazioni almeno 91 in tutti.

Se si schianta, i mattoni cadono sulla scrivania. La fisica dei corpi rigidi è in `fisica.ts`, senza librerie: la usano anche i dadi e i cocci
della lampada.

### I raggi X

La lente mostra i triangoli di cui è fatto ogni oggetto e dice quanti sono e se la luce è cotta in Blender o calcolata sul momento. I
numeri sono contati sulla geometria caricata. Il comando compare quando i segreti sono stati trovati tutti: nella barra, o sul telefono nel
riquadro dei segreti.

### I segreti

Sono otto. Dopo il primo trovato compare nella barra il contatore, che apre un riquadro con un indizio per ognuno; i testi sono in `src/pagine/Scrivania.astro`.

| Segreto | Come |
| --- | --- |
| Cielo aperto | Otto clic veloci sulla lampada la rompono. Sul muro compare il cielo vero |
| Kintsugi | La lampada rotta si ripara, un coccio alla volta o con «Ripara». Le crepe restano d'oro |
| Raccolto | La pianta di pomodori cresce a ogni innaffiata, e di un passo al giorno fra una visita e l'altra |
| Troppo caffè | Quattro sorsi: per nove secondi va tutto al doppio della velocità |
| Doppio | Due dadi uguali |
| Carta rara | Una carta olografica che ogni tanto esce dal mazzo dei plugin |
| Toc toc | Con la batteria aperta, il ritmo di «ammazza la vecchia» battuto sul rullante, o scritto nella sua riga della griglia (caselle 1, 3, 4, 5 e 7). Dopo cinque colpi a caso e una pausa lo suggeriscono le bacchette |
| Cinquant'anni di grafica | Il codice Konami: ↑ ↑ ↓ ↓ ← → ← → B A, oppure le stesse strisciate sulla barra e due tocchi |

I segreti trovati, la pianta e l'oro della lampada sono ricordati nel browser, in `localStorage`. Niente viene inviato.

Il cielo usa 1860 stelle, le linee delle costellazioni, i cinque pianeti visibili a occhio nudo e la luna, alle loro posizioni sopra Venezia:
adesso se è sera, altrimenti alle 22 dello stesso giorno. Dopo undici secondi il cielo scorre fino alla prima sera in cui lo Scorpione è alto a sud alle 23,
fra fine giugno e inizio luglio. I conti sono in `astri.ts`. `scripts/cielo.mjs` rifà `stelle.json` dai dati
di [d3-celestial](https://github.com/ofrohn/d3-celestial), con licenza BSD-3, presi dal catalogo Hipparcos.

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

Dallo schermo solo i siti con `mio: true` possono scaricare file. Quello di ZENIT Lab è di terzi e non può. Un sito nuovo parte senza
questo permesso.

### Il taccuino

Il taccuino ha tre aperture: lavoro, scienza e hobby. I testi del pannello stanno in `src/pagine/Scrivania.astro`, i disegni in
`src/scrivania/taccuino.ts`. Ogni disegno è un elenco di tratti nell'ordine in cui la penna li fa: `tracciato.ts` ne ricava
un'immagine che indica, punto per punto, quando arriva l'inchiostro. La stessa sequenza muove la penna.

La pagina del cielo usa la data del giorno: i pianeti sono alla loro longitudine e la luna nella sua fase.

Le lettere sono di EMS Tech, un carattere a tratto singolo. Per rifare `lettere.json` sono necessari `node scripts/scrivania/lettere.mjs` e il
file `EMSTech.svg` del pacchetto npm `hersheytext`.

### Il logo

I contorni e i colori stanno in `src/marchio`. Da lì li prendono la pagina, l'insegna sul muro, lo schermo del portatile, la tazza,
il taccuino, i biglietti da visita, il dorso delle carte e le icone. I colori delle ombre e dei riflessi nella scena sono quelli della cottura: se
cambia il colore del muro o del taccuino, la scena va rifatta. La geometria dell'insegna è in `geometria.bin`: se cambiano i
contorni va rifatta con `esporta.py`.

### Senza 3D

Quando manca WebGL2, manca JavaScript o il sistema chiede meno movimento, al posto della scrivania ci sono le carte. Per vederle da un
browser qualsiasi: `/it/?carte`, che è anche l'indirizzo del tasto «Carte» nella barra della scrivania. Il tasto porta alla carta
dell'oggetto aperto. Nell'apertura una riga dice perché, e il tasto «Apri in 3D» riprova. Il motivo è in `data-ferma`, su `<html>`:

- `scheda`: la scheda grafica non risponde, o il sistema l'ha ripresa. La pagina riparte da sola, sullo stesso oggetto.
- `file`: un file o un programma della scena non è arrivato. La pagina riparte da sola.
- `lenta`: dopo 20 secondi la scena non è pronta. Il tasto la riapre, e da lì in poi aspetta quanto serve.
- `movimento`: il sistema chiede meno animazioni. Il tasto apre il 3D e la scelta resta nel browser.
- `scelta`: l'indirizzo contiene `?carte`.
- `assente`: il browser non ha quello che è necessario. Non c'è il tasto.

La pagina riparte da sola al massimo tre volte per scheda del browser, mai due in un minuto. Il codice è in testa a
`pagine/Sito.astro` e in `scrivania/ripiego.ts`.

Scrivania e carte sono nello stesso HTML ma non si toccano. Ognuna ha il suo foglio di stile e in pagina ce n'è una sola: la scrivania
sta in un `<template>` finché non serve, e le carte escono dal documento quando la scrivania prende il loro posto. Con il 3D il browser
non scarica nessuna immagine delle carte, e viceversa.

### La pagina 404

Ce n'è una per lingua, e Cloudflare Pages usa quella della cartella più vicina all'indirizzo sbagliato: `404.html` o `it/404.html`. La
seconda viene spostata al suo posto a fine build, in `astro.config.mjs`. La papera e il mare sono due foto della scena, `papera.webp` e `mare.webp`.

### Rifare la scena

Sono necessari Python con `bpy`, `numpy` e `Pillow`:

```
cd scripts/scrivania
python3 scarica.py     # la pianta e i legni da Poly Haven
./tutto.sh             # scrive public/scrivania
```

Per rifare le foto: `npm run build` e poi `npm run ferma`. Con `npm run ferma -- anteprima` o `npm run ferma -- naufragio` si rifà solo un
gruppo. L'anteprima contiene testi: va rifatta quando cambiano il mestiere, il luogo, i contatti, i plugin o le fotografie dei siti.

La pianta e i legni sono di [Poly Haven](https://polyhaven.com), con licenza CC0. Gli altri oggetti sono modellati in
`scripts/scrivania/mod.py` e `mensola.py`. Le icone, e la corona sulla sterlina, sono di [Phosphor](https://phosphoricons.com), con licenza MIT.
La musica di sottofondo è di [Kevin MacLeod](https://incompetech.com), con licenza
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): «Cool Vibes», «Smooth Lovin», «Nile's Blues» e «Drankin Song», in
`public/musica`. I file sono ricodificati e hanno tutti lo stesso volume, -20 LUFS. La licenza chiede il nome dell'autore: è nel
pannello della musica. Per cambiare i brani: `src/data/brani.ts`.
I suoni degli oggetti, in `public/suoni`, vengono da [SFX Kit di Wyzowl](https://github.com/wyzowl/sfx-kit), con licenza CC0: ogni oggetto ha il
suono del suo materiale; quattro, come il vetro che si rompe, sono composti da più strati. `scripts/suoni/prepara.py` li rifà, con meno acuti e tutti allo stesso volume.
I caratteri Outfit, Archivo ed EMS Tech hanno licenza OFL: i testi sono in `public/font` e in `scripts/scrivania/font`. Anche quelli usati
solo per disegnare le carte, Vollkorn, Alegreya, Alegreya SC, Abril Fatface e Forum, hanno licenza OFL: `scripts/carte/caratteri/OFL.txt`.
