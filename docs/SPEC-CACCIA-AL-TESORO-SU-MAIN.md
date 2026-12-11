# quizzOne — SPEC «Caccia al tesoro» su `main` · v1 · 01/12/2026

> **Versione di gioco 4.0.0 — 5 dicembre 2026.**

Riferimento: branch `feature/treasure-hunt-godot` fino a `c7d7f1d` (30/11 20:03) e `main` a `b1df2d4f` (01/12 15:52, VERSION 3.2.0).
Obiettivo: portare il gioco su `main` **come gioco a sé stante, con le sue route**, lanciabile da **admin** in modalità **PROVA**, **fuori dalla scaletta dei 40 round e dei 5 bonus**, finché non convince. Paese **dinamico**: la mappa si genera per qualunque paese scelto da me (oggi Palata, CB).
Regole di lavoro (invariate): **un passo = un commit con test**, `feat|fix|chore(caccia): <cosa> [C-xx]`, causa/stato nel registro, **nessun tag**, nessun merge dei fix F dentro questo lavoro, nessun cambio al resto del gioco oltre ai punti di contatto elencati al §3.5. Segui `AGENTS.md`, `DESIGN.md`, token di `styles.css`. **Dove una regola non è decisa (§2) l'AI si ferma e chiede.**

---

## 0. Cosa c'è nel branch (letto, non provato) e cosa NON si porta

| Nel branch | Stato | Nota |
|---|---|---|
| `experiments/treasure-hunt-godot/tools/*.py` (OSM→griglia, atlas, sprite, strade lisce, render PNG, campo sportivo) + 5 test Python | Funziona **solo per Palata** (`palata_*`, `data/pois.json`) | Da generalizzare (§4) |
| `features/treasure-hunt/treasure-hunt-game.component.ts` (1204 righe, TV+telefono in un solo componente), `treasure-roads.ts`, `treasure-map.ts` (registro con una sola voce) | Canvas 2D, griglia a celle da 32 px sul telefono, **passo a mezza cella ogni 100 ms** | Il passo a scatti è la causa dello stuttering (§6): si riscrive il movimento |
| `features/bonus/caccia/*` + `BonusType.CACCIA`, canali `CACCIA_STATE`/`CACCIA_ACTION`, 90 s, +50 a moneta, **stato nella TV** | Integrato **nel motore dei bonus** | **NON si porta così**: qui è fuori dal flusso e lo stato sta nel **server** (lezione M-01/N-07: scena nella TV + telefono che ricostruisce = bug di riallineamento) |
| Asset generati in `apps/frontend/public/assets/treasure-hunt/` | **Ignorati da git** (ODbL) | Restano ignorati; si rigenerano con un comando (§4) |
| `godot/`, `viewer/` | Legacy | Non si portano |

Metodo di porting: **non fare merge del branch** (base `df268e98`, storia del remoto riscritta il 30/11). Crea da `main` un branch `feature/caccia-su-main` e porta **solo i file che servono** con `git checkout origin/feature/treasure-hunt-godot -- <percorsi>`, poi riscrivili secondo questa spec. Non toccare il branch originale.

## 1. Cosa voglio (decisioni già prese da me)
1. **Route proprie**, gioco separato dal flusso; **pulsante in admin** per provarlo, finché non convince.
2. **TV:** mappa del paese con i luoghi rilevanti segnati; i giocatori si muovono sulla mappa; dove un concorrente trova un tesoro compare una **X**. **Tesoro = punti bonus cumulabili** che fanno scalare la classifica.
3. **Telefono:** ogni giocatore ha il **suo personaggio**, **maschio o femmina**, con i **colori dei vestiti del tema scelto a inizio partita**. Partenza **uguale per tutti**; ognuno gira dove vuole per un **tempo fissato**, su tutte le parti calpestabili, per trovare più tesori possibile.
4. **Paese dinamico:** tutto generato; il paese lo decido io, ogni volta.
5. **Grafica/sensazione:** telefono **molto più «Game Boy»**; **personaggio che segue il joystick il più fedelmente possibile**; **camera fluida, senza stuttering**; **orizzontale**, con **joystick per il pollice** nei colori del tema; **case coerenti** da vicino (zona **El Rancho**, con le case a spigoli, da sistemare); **TV più chiara, con un po' di rilievo**; personaggio più carino.
6. **Suoni nuovi in m4a** (stile Nintendo/Game Boy, resi come gli altri): selezione personaggio, passi, tesoro trovato, ecc.; consigliare librerie open source.

## 2. Decisioni che servono a me (l'AI NON le prende; proposta in grassetto)
| # | Domanda | Proposta |
|---|---|---|
| **D1** | Come si avvia: la regia lancia e **TV e telefoni si spostano da soli** sulle route della caccia (e tornano a fine prova), oppure si aprono a mano | **Regia lancia → TV e telefoni navigano da soli**; deep link `/caccia` e `/caccia/play` come ripiego |
| **D2** | «Giocatore» = squadra (un telefono per squadra, come in tutto quizzOne) | **Sì: un telefono = una squadra** |
| **D3** | Tesori: quanti e quanto valgono | **N = min(40, max(3, 2 × squadre))** (doppio dei partecipanti, dall'11/12/2026); quattro taglie: **50 / 100 / 200 / 300** per quartili di lontananza dai luoghi nominati (famoso = meno, sperduto = più), sparsi su tutta la mappa, solo su terreno calpestabile, **distanza minima** tra loro e dalla partenza |
| **D4** | Tetto ai punti per non stravolgere la classifica | **Max +600 a squadra per caccia** (modificabile in admin) |
| **D5** | In PROVA i punti vanno in classifica? | **No**: interruttore «ASSEGNA PUNTI» **spento** di default |
| **D6** | Durata | **3 minuti** (regolabile 1–10 in admin), con paese grande 4–5 |
| **D7** | Partenza | **Il luogo «piazza»** scelto in automatico (place=square, poi municipio, poi centro dell'abitato) con 20 posti di partenza a spirale attorno, così 20 squadre non si sovrappongono |
| **D8** | Trovare un tesoro | **Per contatto** (raggio 1,5 m), con suono e timbro «+100»; «cerca/scava» solo in una seconda versione |
| **D9** | Aiuti | Fase 1: **nessuno**. Fase 2 opzionale: **segnale a «caldo/freddo»** con il suono (bip più veloce se vicino) e/o bussola a fasce, mai la posizione esatta |
| **D10** | Temi | Le **8 palette degli sticker** (`scripts/stickers/temi.json`: Sunset Pop, Premium Gold, Editorial Acid, Neon Cyberpunk, K-pop, Arctic Noir, Deep Ocean, Desert Heritage) come **unica fonte di colore**; il tema si sceglie **in admin a inizio partita** e vale per TV, joystick e vestiti |

## 3. Architettura

### 3.1 Route
- `/caccia` → **TV** (schermata mappa; come `/tv`, guard desktop). `/caccia/play` → **telefono** (guard mobile; **riusa sessione e token esistenti**, nessun secondo login: se manca la sessione porta a `/play`).
- Lazy-load dedicato (un chunk **solo** per la caccia): la TV normale non scarica nulla in più.
- Pagina di prova senza server: `/caccia/prova?mappa=<slug>` (TV + telefono affiancati, 4 squadre finte) per sviluppare e per vedere la grafica **senza admin**.

### 3.2 Admin
Pannello «CACCIA AL TESORO · PROVA» (come i bonus): **paese** (da `index.json`), **tema**, **durata**, **numero tesori** (auto), **assegna punti** (spento), **tetto**; **AVVIA / PAUSA / FERMA**; elenco squadre collegate con il personaggio scelto. Il pulsante vive in admin con un **blocco di avvertimento** («fuori scaletta, solo prova»).

### 3.3 Server autorevole (Spring)
`CacciaService` + controller dedicato, **non** il relay generico (`GameWebSocketController` rilancia status ripuliti: aggiungere una voce alla lista di `WebSocketConfig` **non basta**).
- **Stato:** fase (`LOBBY → INTRO → PLAY → PAUSA → FINE`), timer, mappa e tema, giocatori (personaggio, posizione), **tesori nascosti (restano nel server)**, punti, X dei tesori trovati. **Checkpoint** in H2: refresh TV o telefono **riprendono dallo stato del server**.
- **Movimento fluido senza round-trip:** il telefono simula il movimento **in locale** (§6) e invia la posizione **~10 volte al secondo** (`CACCIA_POS`: x, y, direzione, numero di sequenza). Il server **non si fida**: controlla **velocità massima plausibile**, che la posizione sia **calpestabile** (maschera) e che la fase sia `PLAY`; se non lo è, **corregge** la posizione (il telefono si riallinea con uno scatto morbido).
- **Tesoro:** il server decide il contatto (distanza dal tesoro ≤ raggio) sulla posizione validata, assegna punti, segna la **X**, pubblica l'evento. **Il telefono non invia mai** tesori raccolti, punti o esiti.
- **Pubblicazione:** snapshot posizioni a ~5/s per la TV (interpolati sul client), eventi (`TREASURE_FOUND`, `PHASE`) a parte; ripresa completa a ogni connessione. Il telefono riceve **solo** il necessario (la sua posizione corretta, i punti, gli eventi): **mai** le posizioni dei tesori nascosti.
- **Punti:** voce di registro «CACCIA» nel servizio punteggi esistente, **solo se «assegna punti» è acceso**, con tetto D4. **Nessun malus.**
- **Test (JUnit):** velocità impossibile → rifiutata; cella non calpestabile → corretta; tesoro non visibile nei payload dei telefoni (ispezione dei frame); ripresa dopo riavvio; pausa ferma timer e raccolta; tetto rispettato; punti non assegnati in PROVA; un client non può far rilanciare una posizione altrui.

### 3.4 Flusso della prova
1. Admin sceglie paese/tema/durata e preme **AVVIA** → TV e telefoni vanno sulle route.
2. **Lobby (telefono):** scelta **UOMO/DONNA** e, se serve, colore squadra del tema; anteprima del personaggio che cammina; suono di selezione. TV: elenco con personaggi.
3. **Intro 3-2-1** (TV mostra la mappa intera 3 s; telefono, orizzontale pronto).
4. **PLAY** per la durata; TV: mappa, omini che si muovono, nomi corti, timer, **classifica live a tesori/punti**, **X** dove si trova un tesoro (colore squadra, +punti), tesori rimasti.
5. **FINE:** tabellone (tesori, punti, tempo del primo/ultimo), **tutte le X** sulla mappa, poi **torna alla route precedente**. In PROVA niente punti (D5).

### 3.5 Punti di contatto con il resto del gioco (tutto il resto NON si tocca)
`app.routes.ts` (2 route lazy) · `ws-action.ts` e `WebSocketConfig` (nuove azioni `CACCIA_*`, **allow-list esplicita**) · `admin.component` (un pannello) · servizio punteggi (una sola chiamata, dietro l'interruttore) · `scripts/` (generatore) · `AGENTS`/docs (una pagina). **Non** si aggiunge `BonusType.CACCIA`, non si tocca la scaletta né `planBonusSlots`.

## 4. Generatore dinamico del paese
Comando unico: `npm run caccia:genera -- "Palata, Campobasso" [--centro 41.8905,14.7853] [--raggio 700] [--slug palata]`.
1. **Geocodifica** del nome (Nominatim: 1 richiesta, con User-Agent e cache) → centro e confini; il ritaglio è centrato sull'**abitato** (densità di edifici), non sul confine amministrativo (a Palata l'amministrativo è ~95% vuoto).
2. **Scarica OSM** (Overpass con mirror di riserva, oppure file `.osm` passato con `--osm`): edifici, strade, aree (prato, parco, campo sportivo, acqua) e **luoghi** (chiesa, municipio, bar, scuola, campo sportivo, piazza, monumento, farmacia…). **Cache** grezza locale `.cache/osm/<slug>.json` con data; **nessun `.osm` nel repo**.
3. **Costruisce la scena vettoriale** (§5.1): coordinate locali in metri; **luoghi automatici** classificati per importanza, etichette corte (≤14 caratteri, maiuscolo); **override scritti a mano** in `data/caccia/<slug>/luoghi.json` (nome, posizione, etichetta, punto di partenza): **questi si versionano** (sono fatti pubblici, non dati OSM).
4. **Produce** in `apps/frontend/public/assets/treasure-hunt/<slug>/` (ignorata da git): `scene.json`, `walk.bin` (maschera calpestabile), `map-tv.png` (2×), `phone/` (pezzi da 512 px), `manifest.json` (nome, bbox, m/px, attribuzione, data, hash, checksum) e aggiorna `index.json`.
5. **Controlli automatici** (falliscono il comando): partenza **raggiungibile** da ogni luogo e da ogni tesoro potenziale (riempimento); nessun luogo su cella non calpestabile; area calpestabile **connessa ≥ 90%**; avviso se il paese ha **< 200 edifici** o **< 5 luoghi**.
6. **Licenza:** «© OpenStreetMap contributors» nei crediti e **sulla mappa TV in basso**; asset generati restano fuori da git; il comando stampa la nota ODbL. (Non sono un legale: verifica su openstreetmap.org/copyright.)
7. **Deploy:** il PC della serata lancia il generatore **una volta** (`docs/SETUP-LOCALE.md`); l'admin legge `index.json` e mostra solo i paesi generati.
Strumenti: Python con **`shapely`** (semplificazione, ortogonalizzazione, buffer) e **Pillow**; aggiungili a `requirements.txt` con versione fissata. Se preferisci Node, la via è `osmtogeojson` + `@turf/turf`: l'AI sceglie una sola strada e la motiva.

## 5. Grafica

### 5.1 Una sola fonte: la scena vettoriale (risolve El Rancho)
Oggi gli edifici sono **celle** (`B`) e le strade diagonali diventano gradini: le case a spigoli ne escono a pezzi. Nuova regola: **tutto si disegna dalla geometria**, e **anche la collisione deriva dalla stessa geometria**.
- **Edifici:** poligoni OSM **semplificati e ortogonalizzati** (Douglas–Peucker + riallineamento degli angoli a 90°/45°, rettangolo minimo orientato per i piccoli; edifici sotto i 6 m² scartati; **mai spigoli a dente di sega**). Se l'ortogonalizzazione sposta il muro oltre 1,5 m, **resta il poligono semplificato**.
- **Strade:** polilinee con larghezza per tipo, **bordo/cordolo** e linea centrale tratteggiata sulle principali; incroci puliti.
- **Aree:** prato, parco, campo sportivo (righe del campo), acqua.
- **Maschera di calpestabilità:** si **cuoce** dalla stessa scena (strade e aree sì, edifici e acqua no, **margine di 0,3 m** dai muri). Così il personaggio non entra mai in un angolo di casa e non resta incastrato dove il disegno mostra uno spazio.
- **Test:** (a) fixture OSM inventata con edifici obliqui e una **fila di case a spigoli tipo El Rancho** → nessuna cella calpestabile dentro un poligono di edificio, nessun poligono a denti; (b) screenshot di riferimento di **El Rancho, Piazza, vicoli, strada nel verde** con soglia di differenza.

### 5.2 TV: più chiara e con rilievo
- Palette **più chiara** del tema (sfondo quasi carta, ombre morbide), **non più il verde scuro**.
- **Rilievo 2,5D economico:** gli edifici hanno **tetto spostato in alto-sinistra** e **parete in ombra** (poligoni, niente texture pesanti); strade con **cordolo**, campo sportivo con righe; **luoghi con icona e targhetta** leggibili da 3 m.
- Si pre-renderizza **una volta** in PNG (2×, nitido), la TV disegna **solo gli omini** (con `transform`, nessun layout in animazione). **X** dei tesori come sprite grande con bordo pieno, ombra offset, colore squadra.
- **Budget frame della TV (N-10b):** `framesOver50 === 0` a 1280×720, CPU 4×, **con 20 omini**; misurato in un test.

### 5.3 Telefono: «Game Boy»
- **Risoluzione logica bassa** (altezza ~120 px, larghezza dal rapporto dello schermo, **scala intera** nearest-neighbor): look a pixel veri. Vista da vicino ≈ **60×28 m**: si leggono le case e gli spigoli.
- **Palette a 4 toni del tema** per mappa e omino (con 1–2 colori d'accento per vestiti e joystick); **niente sfumature**; ombre a dither; **un solo filtro LCD discreto opzionale** (griglia sottile, spento di default: AGENTS.md vieta gli effetti decorativi che peggiorano la lettura).
- **Mappa del telefono = pezzi PNG da 512 px** pre-cotti dal generatore, caricati a richiesta e tenuti in cache (nessun ridisegno di vettori nel ciclo); il livello statico non si ridisegna mai, solo gli sprite.
- **Personaggio:** **uomo e donna**, **4 direzioni × 4 frame di camminata + fermo**, 24–32 px, contorno scuro, **vestiti con i colori del tema** (maglia/cappello/scarpe dalla palette), ombra sotto i piedi, **leggero rimbalzo** nel passo; nome corto sopra in piccolo; **originale** (nessuno sprite di altri giochi). Sprite generati da `palata_sprites.py` generalizzato (`personaggi.py`) per **tutte e 8 le palette × 2 generi**, in un foglio per tema.
- **Joystick per il pollice (HUD):** **mobile e flottante nella metà sinistra** (compare dove atterra il pollice; rientra al rilascio), base e manopola **nei colori del tema**, bordo a pixel, zona morta ~12%, **intensità analogica**; nessun tasto d'azione necessario in D8. Eventi `pointerdown/move/up/cancel`, `touch-action: none`, multi-touch sicuro (un solo dito comanda).
- **Orizzontale:** richiesta di schermo intero al primo tocco + `screen.orientation.lock('landscape')` dove supportato; **su iPhone non si può forzare**: in verticale compare un pannello **«GIRA IL TELEFONO»** e il gioco resta in pausa locale. Il layout nasce orizzontale (HUD: timer, tesori, punti, minimappa **no**).

## 6. Movimento e camera senza stuttering
Cause nel codice attuale: passo discreto `STEP_CELLS = 0.5` ogni `STEP_MS_REMOTE = 100`, movimento legato a un `setInterval`, camera a salti.
- **Ciclo `requestAnimationFrame` con tempo fisso (es. 120 Hz di fisica) e rendering interpolato.** Velocità **continua** (m/s) = vettore del joystick × **velocità massima** (costante tarata: attraversare l'abitato in **60–80 s**); **accelerazione/frenata brevi** (≈90 ms) per un movimento morbido ma fedele; **sliding** contro i muri (assi separati) sulla maschera.
- **Il personaggio segue il joystick:** direzione sprite = **quartile del vettore con isteresi** (niente flicker agli angoli); animazione di camminata **proporzionale alla velocità**, fermo quando il vettore è < zona morta.
- **Camera:** segue il personaggio con **smorzamento critico** (indipendente dal frame rate: `1 - exp(-k·dt)`), **arrotondata al pixel logico** (niente tremolio da sub-pixel), con **look-ahead** leggero nella direzione di marcia e **clamp** ai bordi della mappa.
- **Rendering:** niente allocazioni nel ciclo; `getContext('2d', { alpha: false, desynchronized: true })`; pezzi mappa pre-cotti; un solo `drawImage` per pezzo visibile; sprite su canvas logico poi scalato; **dt limitato** (se la scheda va in background non teletrasporta).
- **Rete:** la posizione parte a ~10/s, il telefono **non aspetta** il server; la correzione del server **si fonde in 150 ms**, mai a scatto. Su TV, interpolazione tra snapshot con **ritardo di 100–150 ms**.
- **Misure obbligatorie** (nel registro, tabella prima/dopo): tempo medio e massimo di frame su telefono medio (o emulazione CPU 4×), **frame > 20 ms su 60 s di camminata**, **deviazione della posizione della camera** vs ideale. Obiettivo: **frame medio < 8 ms, nessun frame > 25 ms**.

## 7. Suoni (m4a, resi come gli altri)
Pipeline esistente: `scripts/audio/*.mjs` (rendering costruito con ffmpeg, riga in `FONTI.txt`, tabella in `docs/MANIFESTO-AUDIO.md`, evento in `audio-catalog.ts`, `AudioService.play(id)` con `minIntervalMs`, bus `phone`/`tv`). Nuovo script `scripts/audio/render-caccia.mjs`: **onde quadre/impulso a 4 voci stile Game Boy**, 8 bit, resi **deterministici** (seme fisso) e codificati in **m4a**:
| Evento (`id`) | Dove | Descrizione |
|---|---|---|
| `caccia-scelta` / `caccia-conferma` | telefono | blip di selezione e jingle di conferma personaggio |
| `caccia-passo` | telefono | tick corto, **2 varianti alternate**, solo mentre ci si muove (`minIntervalMs` ≈ 220) |
| `caccia-muro` | telefono | colpetto leggero quando si striscia (limitato) |
| `caccia-tesoro` (3 varianti: 50/100/200) | telefono + TV | arpeggio ascendente, più lungo per la taglia |
| `caccia-x` | TV | tonfo + «ta-da» breve quando compare la X |
| `caccia-via` / `caccia-ultimi10` / `caccia-fine` | TV + telefono | 3-2-1, tic accelerato negli ultimi 10 s, fanfara di fine |
| `caccia-caldo` (fase 2) | telefono | bip il cui ritmo cresce con la vicinanza |
| `caccia-bed` | TV | loop leggero di sottofondo (**opzionale**, spento se disturba) |
Volumi bilanciati con A2 (nessuno copre i bed), **un solo proprietario del canale** (non rompere le regole dell'audio manager), `?audiodebug=1` senza canali doppi. **Test:** il catalogo contiene tutti gli id, i file esistono, durata massima per evento, loop senza click. **Non** usare musica o jingle di giochi esistenti: tutto originale.

## 8. Librerie e strumenti open source (consigli; l'AI ne sceglie il minimo e lo motiva)
| Scopo | Scelta consigliata | Alternative |
|---|---|---|
| **Gioco a runtime** | **Canvas 2D + codice proprio** (il movimento e le mappe pre-cotte non ne hanno bisogno; zero dipendenze, già nel build) | **PixiJS** (MIT, WebGL, sprite/tilemap veloci) **solo se** il telefono medio non regge i 60 fps |
| Collisioni/indice spaziale | `rbush` (MIT) solo per la ricerca dei luoghi/tesori vicini | `flatbush` |
| Joystick | **Proprio** (già nel branch; serve il colore tema e la mobilità) | `nipplejs` (MIT) |
| Geometria (generatore) | **`shapely`** (Python, BSD) + **Pillow** | `@turf/turf` + `osmtogeojson` (Node) |
| Dati OSM | Overpass API / Nominatim (con cache e User-Agent) | estratti Geofabrik (`osmium`) |
| Mappa a tile e atlanti | **Tiled** (editor, GPL, solo per disegnare i tileset a mano) | Aseprite/LibreSprite per gli sprite |
| Sprite pixel art | Generati da script (originali) + ritocco a mano in LibreSprite | OpenGameArt (CC0/CC-BY, **attribuzione** in `CREDITI`) |
| Suoni | Rendering con ffmpeg come gli altri; **jsfxr/sfxr** (open source) per **provare** i suoni | `ZzFX` (MIT, 1 KB) |
| Prova sul telefono | Playwright con emulazione touch/orizzontale | — |
**Non usare Godot nel gioco** (il branch lo conferma: la TV mostra un PNG e il resto è Canvas).

## 9. Test
- **Python:** i 5 test esistenti + ortogonalizzazione, maschera ↔ edifici, raggiungibilità, luoghi su celle calpestabili, geocodifica **mock**, **fixture inventata** (non dati OSM veri nel repo).
- **Frontend (unit):** joystick (zona morta, isteresi direzioni), fisica (sliding, velocità massima, dt limitato), camera (smorzamento indipendente dal frame rate, clamp), scelta tema/personaggio, formattazione.
- **Backend (JUnit):** §3.3.
- **Playwright (TV + 3 telefoni, **orizzontale**, touch):** admin avvia → navigano da soli; scelta personaggio; camminata con joystick simulato (pointer events); raccolta di un tesoro con **X sulla TV** e punti nel tabellone; **refresh TV e refresh telefono** a metà partita riprendono; pausa ferma tutto; **fine** → ritorno alla route; con **4, 8, 14, 20** squadre; **nessun tesoro nei payload dei telefoni**; **budget frame TV** verde; misura del frame del telefono.
- **Immagini di riferimento** di El Rancho, Piazza, vicoli, strada nel verde, TV intera (soglia di differenza).
- **Il test guida la UI vera**, non solo le funzioni (stessa regola dei fix di serata).

## 10. Fasi e commit (ogni fase si ferma per il mio OK con immagini/misure)
| Fase | Contenuto | Uscita da mandarmi |
|---|---|---|
| **C-0** | Branch `feature/caccia-su-main`; porting minimo; generatore **generalizzato** (`caccia:genera`) con scena vettoriale, ortogonalizzazione, maschera, controlli, `index.json`; Palata rigenerata | Immagini TV (chiara, rilievo) e **El Rancho prima/dopo**, tabella dei controlli |
| **C-1** | Pagina `/caccia/prova`: telefono Game Boy (landscape, joystick tema, personaggio M/F, camera fluida) **senza server**; misure frame | Video/GIF o screenshot in sequenza + tabella misure |
| **C-2** | Suoni m4a + catalogo audio | File audio e tabella |
| **C-3** | Server autorevole + STOMP + checkpoint + test JUnit | Test verdi, schema dei messaggi |
| **C-4** | TV `/caccia` (mappa, omini, X, classifica), punti dietro interruttore, pannello admin, navigazione automatica | Playwright TV + 3 telefoni verde |
| **C-5** | Rifiniture: caldo/freddo, bussola, cronaca, 20 squadre, crediti, manuale `docs/` | Prova in sala |
Mai due fasi nello stesso commit; **non** passare alla successiva senza il mio OK.

## 11. Rischi
- **Telefoni vecchi/Wi‑Fi del locale:** pochi messaggi, nessuna attesa del server per muoversi, pezzi mappa piccoli, nessun ridisegno dei vettori; piano B PixiJS misurato.
- **Un paese «povero» di dati OSM** (pochi edifici/luoghi): il generatore avvisa e accetta `luoghi.json` a mano.
- **iPhone e orientamento:** non si blocca; pannello «GIRA IL TELEFONO».
- **20 omini sulla stessa piazza:** partenza a spirale (D7), nomi corti, forma+numero (con palette a 4 toni il colore non basta).
- **Punti che spostano la classifica:** tetto D4, interruttore D5, **mai** punti in PROVA di default.
- **Merge:** il lavoro dei fix F continua in `main`: questo resta in un branch e tocca solo i punti del §3.5; si fonde **dopo** che F è verde e dopo una prova in sala.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi docs/SPEC-CACCIA-AL-TESORO-SU-MAIN.md (copialo lì), AGENTS.md, DESIGN.md e docs/ROADMAP-CACCIA-AL-TESORO.md del branch feature/treasure-hunt-godot (solo lettura: non fare merge del branch, non toccarlo). Crea da main il branch feature/caccia-su-main e porta SOLO i file necessari con git checkout origin/feature/treasure-hunt-godot -- <percorsi>, poi riscrivili secondo la spec: la caccia è un gioco a sé stante con route proprie (/caccia TV, /caccia/play telefono, /caccia/prova senza server), lanciabile dal pannello admin in modalità PROVA, FUORI dalla scaletta e dai bonus (NON aggiungere BonusType.CACCIA, non toccare planBonusSlots), con stato AUTOREVOLE NEL SERVER (CacciaService + controller dedicato, non il relay generico, allow-list esplicita) e tesori mai nei payload dei telefoni. Regole: un passo = un commit con test, feat|fix|chore(caccia): <cosa> [C-xx], nessun tag, nessun fix collaterale, nessun merge dei fix F. Esegui SOLO la fase C-0 del §10: generatore dinamico "npm run caccia:genera -- "<paese>"" (geocodifica, OSM con cache, scena vettoriale con edifici ortogonalizzati, maschera di calpestabilità cotta dalla stessa geometria, luoghi automatici + override a mano, controlli di raggiungibilità, index.json, manifest), Palata rigenerata, TV più chiara con rilievo 2,5D, El Rancho sistemato (fixture OSM inventata con case a spigoli), test Python e screenshot di riferimento. Poi FERMATI e mandami le immagini (TV, El Rancho prima/dopo, piazza, vicoli) e la tabella dei controlli. Le decisioni D1-D10 non si implementano finché non rispondo; non committare .osm né asset generati (restano ignorati). Per il telefono Game Boy, camera fluida e suoni si procede solo dopo il mio OK alla C-0.
```
