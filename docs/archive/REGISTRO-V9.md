# Registro del giro v9 — 3 dicembre 2026

> **Versione di gioco 3.3.0 → 3.9.1.** Una voce per fix: stato attuale, cosa
> cambia, come si prova a mano. Il piano è
> `docs/fix/RIEPILOGO-DEFINITIVO-2026-12-03-v9.md`.

## T-6 — Rumore da slot sui rulli [T-6]

**Stato attuale.** `rollSlot` in `game.component.ts` faceva scorrere i nomi ogni
90 ms fissi ed era **muto**: nessun tick, nessuno stop, nessun jingle. Il rullo
serve a categorie del Quiz, estrazione del tema Musica, Ultima spiaggia e
Timeline (tutti i mode con `requiresBubbles`); Cavallo e Azzardo non hanno rullo.

**Cosa cambia.** Tre suoni nuovi resi in casa (`scripts/audio/render-slot.mjs`):
`slotSpin` (tick meccanico), `slotStop` (clack), `slotWin` (jingle breve). La
cadenza è in `slot-roll.ts`: parte a 45 ms e rallenta fino a 320 ms, con tetto a
90 tick. La TV suona un tick a ogni cambio di nome, lo stop una volta sola, il
jingle 140 ms dopo. In pausa tace, alla ripresa riprende la cadenza. Catalogo,
m4a, manifesto (57 effetti, 77 file) e FONTI allineati.

**Come si prova a mano.** TV con `?audiodebug=1`, round Quiz e round Musica: i
tick rallentano col nastro, il clack coincide con la scelta, il jingle non è
quello del bonus; mettere in pausa a metà rullo e riprendere. Test:
`slot-roll.spec.ts` (4 verdi: numero di tick e ritmo).

**Prova E2E.** `e2e/tv-telefoni.spec.ts` › «T-6: il rullo da slot suona»
(`@smoke`): spia su `AudioService.play` della TV vera, round Quiz della scaletta
simulata. Il nastro parte con «ESTRAZIONE IN CORSO», i tick si contano, in pausa
non ne parte più nessuno e alla ripresa la cadenza riprende; allo stop un solo
`slotStop`, 140 ms dopo un solo `slotWin`, nessun tick dopo lo stop e nessun
`tick` della classifica. **Verde in 30,7 s** con backend e `ng serve` veri.

## T-5 — Musica «Colonne sonore»: la domanda è l'opera [T-5]

**Stato attuale.** Il tema aveva 18 brani in `music-themes.json` e la rivelazione
mostrava solo titolo, artista e anno: «Time» era una canzone, non «Inception».

**Cosa cambia.** Ogni brano del tema ha `work` e `workKind` (`film` / `serie` /
`cartone`), aggiunti da `scripts/banche/work-colonne-sonore.mjs` (idempotente);
negli altri temi i campi non esistono. La domanda del tema diventa «Da quale
film, serie o cartone?» e il kicker dice «COLONNE SONORE»; il reveal mostra
l'opera in grande e canzone/artista sotto, col timbro «DAL FILM / DALLA SERIE /
DAL CARTONE». Due brani della stessa opera non escono nello stesso round.
`work`/`workKind` vengono tolti dai payload dei telefoni (TV, WebSocket,
reliability). `audit-banche --ci` controlla che i 18 abbiano un'opera e che
nessun altro tema la porti.

**Come si prova a mano.** Round Musica sul tema Colonne sonore: la TV chiede
l'opera e la svela grande; aprire un telefono e ispezionare il payload
(`?diag=1`): né `work` né `workKind` né il titolo. Test: `music-work.spec.ts`
(3), `audit-musica.test.mjs` (7), `musica-temi.test.mjs` (5).

## T-2 — Il vinile della Musica [T-2]

**Stato attuale.** Il disco era piatto (due box-shadow), il braccio una barretta
che si inclinava di 7° con la sola classe `playing`, la rotazione 3 s a giro e
nessun suono di testina.

**Cosa cambia.** Solchi in SVG (anelli pieni, nessuna sfumatura), riflesso a
spicchio fisso a bande, foro al centro, bordo con anello e ombra a offset.
Rotazione a **33 giri reali** (1,82 s/giro) scritta dal componente su un solo
livello, con **stop in 0,6 s** in decelerazione (`vinyl.ts`, provato a parte).
Braccio con perno e testina: si abbassa in 0,8 s, avanza verso il centro in
proporzione al tempo ascoltato (0/50/100%), si solleva in pausa e a fine
ascolto, anche nei 4 s e nei 12 s. Due suoni nuovi (`musicaScratchIn`,
`musicaScratchOut`, resi da `scripts/audio/render-vinyl.mjs`, volume basso,
1,5 s di distanza minima; l'attacco non si ripete al secondo ascolto). Cinque
anelli sonori SVG attorno al disco, solo transform/opacity, ampiezza e velocità
dall'`AnalyserNode` sul canale musica, fermi in pausa e statici con
`prefers-reduced-motion`. Il layer del blur della copertina non è stato toccato
(`will-change: filter; transform: translateZ(0)` restano).

**Come si prova a mano.** TV su un round Musica: il braccio parte dal bordo e a
metà ascolto è a metà corsa, in pausa risale, alla ripresa riscende; gli anelli
si fermano in pausa. Build dell'area verde; test `vinyl.spec.ts` (4).

## Caccia, residui [B8 · B10 · B12]

**Stato attuale.** In regia i punti della caccia partivano **accesi**
(`assegnaPunti = signal(true)`); telefoni e ritorno erano link manuali aperti dal
pannello; l'estratto OSM di Palata (1,2 MB) e le sue quote erano versionati.

**Cosa cambia.** B10: punti **spenti** all'avvio e avviso «PUNTI IN CLASSIFICA»
sulla riga PUNTI quando li si accende. B12: `CacciaService` pubblica
`CACCIA_NAV` (`PLAY` all'AVVIA, `BACK` alla FINE) sul canale pubblico, sui canali
dei giocatori e sul canale della partita; il telefono su `/play` ricorda la
pagina e va su `/caccia/play`, quello dentro la caccia torna alla pagina di
prima (`sessionStorage.cacciaReturn`, ripiego `/play`). I link manuali restano.
B8: `palata.osm` e `rilievo.json` escono dal repo (`.gitignore` con la ragione) e
si rigenerano con `npm run caccia:palata`; `luoghi.json` resta perché è scritto a
mano.

**Come si prova a mano.** Regia Caccia: i punti sono OFF e l'avviso compare solo
accendendoli. Telefono su `/play`: all'AVVIA salta da solo a `/caccia/play`,
alla FINE torna a `/play`. Build frontend e test backend `CacciaServiceTest` +
`CacciaMapLoaderTest` verdi.
## TV della Caccia [C-7]

**Stato attuale.** La mappa TV aveva ombreggiatura e curve ogni 5 m ma senza
quote, edifici con ombra corta e identica per tutti, una sola texture per tutta
la vegetazione; i concorrenti erano un omino 14x3 px (la barra), il nome in
inchiostro senza fondo e una X nera con etichetta: su piazza e prato il nero si
perdeva, venti omini vicini diventavano una macchia.

**Cosa cambia.** Generatore: ombreggiatura più incisiva (contrasto 64-182),
direttrici ogni 25 m spesse 3 px e **quotate** ogni ~420 px con fondo carta e
anti-collisione; ombra degli edifici a due strati (lontana chiara, vicina scura,
sole più basso); vegetazione per classi — bosco, macchia, oliveto/frutteto a
file, vigneto a righe, seminativo a righe larghe — con i nuovi tag `natural` e
`landuse` in `osm_source.py` e le aree coltivate calpestabili in `scene.py`. TV:
anello del colore della squadra con contorno in inchiostro, ombra ellittica ai
piedi, targhetta piena (carta, bordo 2 px, barra colore, 15 px mono, corona alla
squadra in testa) **in cache** per squadra, impulso di 0,9 s al tesoro, ventaglio
a 8 direzioni quando due omini si sovrappongono, X bianca con bordo del colore
della squadra, ombra piena e punti accanto senza etichette sovrapposte.

**Come si prova a mano.** `npm run caccia:palata`: PASS, poi guardare
`docs/screens/caccia/tv-palata.png` (quote sulle curve) e `vicoli-palata.png`
(ombra lunga). In TV a 720p i nomi si leggono su prato, strada e tetto, la X
bianca resta visibile, l'omino che prende il tesoro pulsa. Build frontend e
`npm run caccia:test` (8) verdi.

**D2 — budget frame (4 dicembre 2026).** `e2e/caccia-frame.spec.ts` era
`test.fixme`: venti omini, 10 s, 1280×720 a CPU 4×, e il primo giro dava 430
frame con 7 oltre i 50 ms (50-83). La cache delle targhette di C-7 ha portato a
un solo frame al limite; poi il resto: ombra, anello, personaggio e targhetta
**composti in un canvas per squadra** (un `drawImage` per omino, ricostruito
solo se cambiano nome, colore, corona, direzione, tema o mappa), fondo (carta,
mappa, bordo) su un **canvas statico separato** con lo strato degli omini
trasparente pulito con `clearRect`, e nessun ridisegno quando posizioni, punti,
direzioni e tesori non cambiano (si ridisegna a ogni frame solo durante
l'impulso di 0,9 s). La scena è ferma perché il passo degli omini in regia è 0:
ridisegnarla 60 volte al secondo teneva occupato il raster senza cambiare un
pixel. Misura dopo il taglio: **602, 614 e 611 frame** da solo, massimo **17, 17
e 33 ms**, zero oltre 50. Nella corsa piena il primo giro è però caduto (592
frame, 3 oltre 50, il peggiore 150 ms): il controllo a ogni frame componeva
ancora una chiave **stringa** con venti nomi, abbastanza spazzatura da svegliare
il GC. Ora la firma è numerica (`Math.imul`, nessuna allocazione) e due giri
completi della suite `@frame` danno **613 e 601 frame**, massimo **17 ms**,
zero oltre 50. Lo spec resta fuori dagli shard (`@frame`) e gira sul build di
sviluppo.
## Telefono della Caccia a tessere [C-6]

**Stato attuale.** Il telefono riceveva `map-tv.png` rimpicciolita a 4 px/m e la
mostrava ingrandita: i poligoni delle case diventavano pixel giganti con i bordi
a scalini, la strada aveva un contorno a gradini e il terreno era beige piatto.
La barra in alto si mangiava il 18% dell'altezza, bussola e AIUTO coprivano due
angoli, il footer era fisso e il personaggio era una cella 24×32 fuori scala.

**Cosa cambia.** Nuovo `scripts/caccia/render_phone.py`: griglia semantica di
tessere da 16 px = 2 m a 8 px/m ricavata dalla scena vettoriale (strada, tetto,
parete, porta, prato, bosco, macchia, orto, vigneto, campo, acqua, piazza, campo
sportivo). I bordi si disegnano per diferenza col vicino (autotiling), i tetti
hanno un colore per edificio e il fronte a sud ha parete, finestre e una porta.
Le tessere sono pre-cotte in pezzi PNG da 1024 px (`publish.py`), niente disegno
nel ciclo. HUD in una barra sottile trasparente dentro lo schermo, bussola e AIUTO
in due pastiglie piccole agli angoli, footer rimosso. Personaggio **32×32**
disegnato a pixel (`caccia-omino.ts`) con contorno, ombra ellittica, quattro passi
e due generi, usato sia in `/caccia/play` sia in `/caccia/prova`.

**Come si prova a mano.** `npm run caccia:palata` (PASS, 170 pezzi, 2,7 MB) e
`python scripts/caccia/anteprime.py`: le tre immagini `docs/screens/caccia/c6-*`
mostrano El Rancho, la piazza e la strada nel verde. In `/caccia/prova` il campo
di gioco prende tutto lo schermo, l'omino ha l'ombra e il nome a pixel, la barra
in alto è sottile e non c'è footer. Build frontend, `tsc` e `npm run caccia:test`
(8) verdi. Non fatto: decorazioni da `natural=tree`, panchine e fontane (non sono
nella scena) e i test E2E (restano al §6).
## Temi, toni e gradienti [T-1 · B7 = sì]

**Stato attuale.** Gli 8 temi avevano i colori base ma nessun tono intermedio;
la scena usava sempre il colore pieno e `DESIGN.md`, `AGENTS.md` e
`docs/IMPECCABLE.md` vietavano i gradienti senza eccezioni.

**Cosa cambia.** `scripts/temi-toni.mjs` genera per ognuno degli 8 temi la rampa
`--tone-1`…`--tone-7` (dal fondo alla carta, interpolata in luce lineare) e tre
gradienti statici: `--grad-bg` (bg-1 → bg-0), `--grad-surface` (paper-hi → tono 6),
`--grad-accent` (accento ±10% di luminosità). Il fondo dell'applicazione usa
`--grad-bg`. I tre documenti di stile hanno **l'eccezione scritta**: due stop,
≤12% di luminosità, statici, solo su fondi e superfici, mai su testo. `npm test`
esegue `check:temi`, che verifica tutti i token e il contrasto carta/inchiostro
≥ 4,5:1 su ogni tema; `node scripts/temi-toni.mjs --check` è idempotente.

**Come si prova a mano.** `npm run check:temi` (8 temi completi), cambiare tema in
TV e telefono: il fondo è una sfumatura appena percettibile, testo e card restano
pieni. Build frontend e `audit:design` senza nuove violazioni (restano solo gli
avvisi storici su radius e bounce).
## Karaoke: testi con un comando e controllo che avvisa [N-09 · B3]

**Stato attuale.** `npm run check:karaoke` usciva 1 quando mancavano clip o testi,
quindi il controllo era rosso in ogni corsa; i testi si generano già con
`node scripts/bonus/scarica-testi.mjs` (LRCLIB), la demo `?karaoke-demo=1` esiste
e il bonus non parte senza testi.

**Cosa cambia.** Il controllo ha due modalità: senza argomenti **avvisa** (elenca
cosa manca e ricorda il comando che genera i testi, uscita 0), con `--require`
**fallisce** con uscita 1: è la modalità della serata, quando un buco nei media
non deve arrivare in TV. La documentazione del bonus dice quale usare quando.

**Come si prova a mano.** `npm run check:karaoke` → elenco e uscita 0;
`npm run check:karaoke -- --require` → uscita 1 (oggi mancano clip e testi);
`node scripts/bonus/scarica-testi.mjs --check` → controllo senza scrivere.
## Sette e mezzo a punti, senza scritta sullo sticker [B1 · B11 · B2]

**Stato attuale.** Il Sette e mezzo aveva già le regole pure con 250/500 punti,
ma il bonus TV passava `points: 0`: la mano valeva solo il premio del bar. Lo
sticker era già il solo logo tondo. Il quinto difficile di Pop e Latino resta
com'è (B2 = b: niente codice).

**Cosa cambia (B1 = ★ opzione 1).** `SETTE_E_MEZZO_WIN = 500`,
`SETTE_E_MEZZO_NATURAL_WIN = 1000` (la sconfitta resta −250 nel gioco singolo,
zero nel bonus). Il bonus TV emette `(result)` con i punti della mano, una volta
sola per mano (la ripresa non paga due volte), e la TV li somma alla classifica
come per gli altri bonus. `BONUS_SCORING` e il test allineati; manuale, demo,
PUNTEGGI e presentazione leggono la stessa tabella. **B11 = no scritta:** lo
sticker resta il logo tondo, nessun «BATTI IL BANCO» nel codice.

**Come si prova a mano.** TV su Sette e mezzo (`?bonus=SETTE_E_MEZZO` o demo):
una mano vinta dà +500, un naturale +1000, sconfitta e pareggio zero. Sticker:
solo il tondo. Build frontend e `tsc` verdi; i test delle regole restano validi
perché leggono le costanti.

## Selfie del tavolo e poster della serata [N-52]

**Stato attuale.** Dopo i premi il telefono non aveva un modo per lasciare una
foto: il poster non esisteva e la regia non vedeva i tavoli.

**Cosa cambia.** `PhotoStoreService` salva JPEG/PNG/WebP sotto
`data/photos/<partita>` (max 8 MB, tipo riconosciuto dai byte, nome ridotto a
slug), `PhotoController` espone upload, elenco, file e cancellazione. Sul
telefono la pagina `/selfie` apre la fotocamera davanti, mostra l'anteprima e
invia con la sessione della squadra; la TV `/selfie-tv` si aggiorna ogni 2,5 s;
la regia ha foto, cancellazione, apertura poster e diploma.

**Come si prova a mano.** Regia → 📷 FOTO, POSTER, DIPLOMI → 📱 PAGINA SELFIE dal
telefono, scatta e invia: la foto appare in 📺 SELFIE TIME e nel 🖼 POSTER; la ✕
la toglie. Backend: `PhotoStoreServiceTest` (6 test).

**Prova E2E.** `e2e/tv-telefoni.spec.ts` › «N-52: il selfie del tavolo»
(`@smoke`): il telefono carica un PNG generato nel test (multipart vero), la
regia lo vede con «1 FOTO», SELFIE TIME mostra un'immagine con
`naturalWidth > 0`, il poster prende la foto al posto delle iniziali — le altre
due squadre restano con le iniziali — e la ✕ della regia la toglie, con SELFIE
TIME che torna vuoto.

**Difetto trovato dalla prova.** La ✕ cancellava un **401**: `DELETE
/games/{id}/photos/{team}` è una rotta di regia (`SessionAuthenticationFilter`
lascia pubblico solo il `POST` del telefono) e `PhotoService.remove`/`removeAll`
non mandavano `X-Session-Token`, quindi il server rifiutava e la foto restava a
schermo. Ora il token si legge dalla memoria della regia
(`pubgame.session.<partita>.ADMIN`, poi `TV`) e viaggia nell'header; senza
sessione la richiesta parte come prima e a rifiutarla è il server. Test:
`photo.service.spec.ts` (3) — token in `remove`, in `removeAll`, TV abbinata e
partita diversa senza header inventato.

## Il Quiz ha una demo sola, a tre schede [N-53]

**Stato attuale.** Ogni modalità aveva un copione da quattro a sei scene, con
testo piccolo e cinque secondi per scena: in sala nessuno lo leggeva.

**Cosa cambia.** Il copione del Quiz scende a tre schede (OBIETTIVO, COME SI
GIOCA, PUNTI) che durano sei secondi, con testo da 28 px in su; regia e TV
aprono solo la demo del Quiz (più l'introduzione). Le altre modalità non partono
più, i copioni restano per riferimento. Catture in `docs/screens/demo` a
1920×1080 e 1280×720.

**Come si prova a mano.** `/tv?sim=1&demo=QUIZ`: tre schede, AVANTI/INDIETRO,
RIPETI e SALTA; in regia il riquadro demo mostra solo introduzione e Quiz.

## Diploma stampabile per ogni squadra [N-55]

**Stato attuale.** La serata finiva con la classifica in TV: niente da portare a
casa.

**Cosa cambia.** `/diplomi` impagina un A4 per squadra con nome, posizione,
punti, titolo scelto in modo deterministico, foto del tavolo se c'è e firma del
presentatore; stampa o PDF dal browser. La classifica arriva dal server
(`GET /games/{id}/leaderboard`) con ripiego sul browser della regia.

**Come si prova a mano.** Regia → 🎓 DIPLOMI → STAMPA / SALVA PDF: un diploma
per pagina, A4.
## Suite E2E piena: tre corse e i richiami stantii [C-4 · B1 · B10]

**Stato attuale.** `e2e:full` era documentata ma mai eseguita dopo l'ultimo giro
di fix. Tre corse hanno dato 54/4/1, 57/1/0 e 54/4/1 (passati/rossi/saltati);
la fase `@frame` parte solo con tutti gli shard verdi, quindi non è mai partita.

**Cosa cambia.** `e2e/sette-mezzo.spec.ts` controlla il premio di B1 (mano vinta
500 punti, naturale 1000) invece di pretendere «nessun punto»; `e2e/caccia-c4.spec.ts`
accende PUNTI in regia prima di AVVIA (B10 parte spento) e aspetta 120 s la
classifica del server. Il difetto vero era in TV: `salvaClassifica` partiva solo
dal case `TREASURE_FOUND`, così un tesoro già dentro lo snapshot non arrivava mai
al server; ora `applica()` salva gli id di `state.found` non ancora salvati, con
la stessa guardia `scoreSalvati` (test in `caccia-tv.component.spec.ts`).

**Come si prova a mano.** `npm run e2e:full`; da soli
`npx playwright test e2e/caccia-c4.spec.ts --workers=1`. Restano rossi sotto
carico M-01 del Sette e Mezzo, N-07 della Musica e B5/N-23 di Timeline.
## T-5 — round «Colonne sonore» e prove da carico isolate [T-5 · N-07 · M-01 · B5/N-23]

**Stato attuale.** Il tema della Musica lo sceglie il server a caso, quindi il
`@smoke` di T-5 avrebbe avuto un round su «Colonne sonore» una volta su dieci.
N-07 (Musica), M-01/M-02 (Sette e Mezzo) e B5/N-23 a 4 squadre erano verdi da
soli ma rossi nelle corse piene: sotto carico il reveal della TV slitta, il
tavolo rifrescato non ridisegna il banco e la serata più corta sfora il limite.

**Cosa cambia.** `MusicThemePin` legge `PUBGAME_MUSIC_THEME` (binding
`pubgame.music.theme`): vuoto di default, in produzione un tema fissato ferma
l'avvio (`MusicThemePinTest`). Con il pin attivo `MusicRoundService` mette quel
tema in testa al sacchetto, senza cambiare la regola dei brani nuovi. Il nuovo
`e2e/musica-colonne-sonore.spec.ts` chiede l'opera (`.song-title`), controlla il
reveal (`.reveal-work` grande, `.reveal-stamp` DAL FILM/DALLA SERIE/DAL CARTONE,
`.reveal-title-small` sotto) e verifica che il telefono non contenga mai l'opera,
né durante la manche né dopo. `parallelo.mjs` ora isola nella fase tranquilla
qualsiasi unità dichiarata, non solo ingressi: N-07, M-01/M-02, B5/N-23 a 4
squadre e il T-5 (con il pin nel solo backend di quel processo).

**Come si prova a mano.** `PUBGAME_MUSIC_THEME="Colonne sonore" npx playwright
test e2e/musica-colonne-sonore.spec.ts --workers=1`: la TV chiede «Da quale
film, serie o cartone?» e svela l'opera; il telefono mostra solo il brano.
## T-2 — il giradischi suona nei test, senza media nel repo [T-2]

**Stato attuale.** `previewUrl` punta a `/media/music/<brano>.m4a`, ma
`apps/backend/src/main/resources/static/media/` è ignorata da git e in un clone
pulito non esiste: `audio.play()` viene rifiutata, `isPlaying` resta falso e
disco, braccio e anelli non si muovono. Il `@smoke` di T-2 non poteva esistere
senza media, e copiare le clip nel repo era escluso.

**Cosa cambia.** `e2e/musica-vinile.spec.ts` intercetta `**/media/music/*.m4a`
con `page.route` e risponde con una clip **già versionata** e lunga abbastanza
(`apps/frontend/public/assets/audio/loop/gioco-casino.m4a`, 117 s). Un click
sulla scena sblocca l'`AudioContext`; al secondo ascolto la prova misura il
disco (transform che avanza di oltre 20° in 0,9 s), il braccio (da 12° verso 3°,
in avanti di oltre mezzo grado), gli anelli (`--ring-speed` scritta dal brano) e
poi lo stop fisico: `.tonearm.lifted`, `rings-on` via, disco fermo entro 0,5°.
Chiude con zero `Play error` in console. Nessun media nuovo, nessun codice di
produzione; la prova sta nella fase tranquilla di `parallelo.mjs`, perché con
altri shard i frame scattano.

**Come si prova a mano.** `npx playwright test e2e/musica-vinile.spec.ts
--workers=1`: la TV apre la Musica, il disco gira e il braccio scende. Il file
del brano vero non è richiesto.
## N-07 — il reveal della Musica può essere l'opera [N-07 · T-5]

**Stato attuale.** N-07 era rossa «a caso» nelle corse piene (una volta su
dieci) con `locator('.song-reveal .reveal-title')` non trovato. La causa non era
il carico: quando il server sorteggia il tema «Colonne sonore» il reveal mostra
l'opera in `.reveal-work` e il brano in `.reveal-title-small`, quindi
`.reveal-title` non esiste. L'isolamento nella fase tranquilla riduceva il
rumore ma non il dado.

**Cosa cambia.** `e2e/musica-5-manche.spec.ts` aspetta `.song-reveal`, poi usa
`.reveal-title-small` se c'è `.reveal-work`, altrimenti `.reveal-title`. Provata
da sola due volte: senza pin (tema qualunque) e con
`PUBGAME_MUSIC_THEME="Colonne sonore"` per forzare il ramo dell'opera.

**Come si prova a mano.** `PUBGAME_MUSIC_THEME="Colonne sonore" npx playwright
test e2e/musica-5-manche.spec.ts --workers=1`: cinque manche con l'opera in
grande, tutte verdi.

La stessa sovrapposizione ha colpito T-5: il controllo «il brano non è l'opera»
era rosso per i quattro brani in cui titolo e opera coincidono davvero
(Ghostbusters, Footloose, Kiss Me Licia, Occhi di gatto, 4 su 18 del tema). Ora
la prova verifica che sotto l'opera ci siano brano e artista, senza confrontare
le due stringhe per disuguaglianza.
## C-4b — il refresh non riporta il telefono alla partenza [C-4b]

**Stato attuale.** Nella corsa piena #8, con cinque shard in parallelo, C-4b è
rossa: dopo il refresh la posizione x del telefono è 0 contro 796,5. Non è un
drift: `caricaMappa` è asincrona e al ritorno rifaceva `body = newBody(start)`,
sovrascrivendo la posizione appena dettata dal server (`correggi`). Con la mappa
in cache la promessa risolveva prima e l'ordine era giusto; sotto carico la
posizione privata arrivava prima e la mappa la cancellava. Il telefono
ricaricato sarebbe ripartito dal via, non dal checkpoint.

**Cosa cambia.** `caccia-play.component.ts` tiene un flag `posizioneDalServer`
(alzato da `correggi`): il caricamento della mappa non riporta più il corpo alla
partenza e la camera si ricentra sul corpo. Il flag si azzera solo quando cambia
la mappa.

**Come si prova a mano.** `npx playwright test e2e/caccia-c4.spec.ts --grep
"C-4b" --workers=1`: TV e telefono si ricaricano a metà caccia e il telefono
ritrova punti, tesori e posizione.
## N-41 — i quattro livelli si toccano insieme [N-41]

**Stato attuale.** Nella corsa piena #9, con cinque shard, N-41 è rossa: la TV
mostra tre righe `bad` invece di quattro. La fase LEVEL dura 12 s e passa a
QUESTION quando tutti hanno scelto; la prova toccava i quattro telefoni uno
alla volta e sotto carico l'ultimo tocco cadeva dopo la chiusura della fase.

**Cosa cambia (prova).** I quattro tocchi partono insieme (`Promise.all`)
appena i pulsanti sono abilitati; poi la prova legge `ultimaSpiaggiaLevel()` dal
componente di ogni telefono e ritocca solo quelli che non hanno registrato la
scelta. Lo spec sta anche nella fase tranquilla di `parallelo.mjs`.

**La causa vera.** Anche da sola, nella fase tranquilla della corsa #10, la
prova è caduta con il poll a 8 s: il frame del telefono mostrava 200 selezionato
e il server aveva già `used: [200]`, ma `ultimaSpiaggiaLevel()` leggeva `null`.
Nel trace la TV pubblica il primo stato `LEVEL` e solo dopo annuncia
`START_VOTING` (avvia la modalità, poi il via); il telefono, arrivato il via,
rifaceva `onStartVoting('ULTIMA_SPIAGGIA')` che azzerava livello, stato e chiave.
Un tocco nel mezzo era già stato registrato dal server ma spariva dal telefono,
che mostrava il livello come «usato» e non selezionato; la prova non poteva più
leggere la scelta e la penalità restava a tre.

**Cosa cambia (app).** `remote.component.ts`, ramo `ULTIMA_SPIAGGIA` di
`onStartVoting`: non si azzerano più `ultimaSpiaggiaLevel` e la chiave
dell'occorrenza; si azzera solo lo stato e la risposta. Il livello si azzera
quando cambia davvero l'occorrenza, in `applyUltimaSpiaggiaState` (chiave
sull'`occurrenceId`). Due prove unitarie nuove in `remote.component.spec.ts`:
un `START_VOTING` in ritardo non cancella il livello; una nuova occorrenza lo
riazzera. Il file passa 170/170.

**Come si prova a mano.** `npx playwright test e2e/ultima-penalita.spec.ts
--workers=1`: quattro telefoni, quattro livelli, quattro penalità piene,
nessun overflow. Due corse da solo dopo il fix: 55,7 s e 53,2 s, verdi.

**Ritorno nella corsa #12 (4 dicembre 2026).** La stessa prova è caduta di
nuovo, da sola, con il poll a 8 s: le quattro domande erano già state servite
ai telefoni, quindi il server aveva i quattro livelli, ma un telefono leggeva
`null`. Un annuncio `LEVEL` può arrivare con una chiave nuova (ripresa,
refresh, annuncio ripetuto) **dopo** il tocco: `applyUltimaSpiaggiaState`
azzerava il livello e non lo rileggeva mai dalla riga della squadra. Ora ogni
stato `LEVEL` riadotta il livello che il server riporta in `rows[].level`, così
un tocco già registrato non sparisce dal telefono. Una prova unitaria in più
(`remote.component.spec.ts`, 171/171) e tre corse E2E da solo verdi (1,1, 1,0
e 1,0 min).
