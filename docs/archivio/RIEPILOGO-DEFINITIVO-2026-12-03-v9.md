# quizzOne — PIANO DEFINITIVO v9 (03/12/2026) · tutti i fix mancanti, da fare di fila, test e versione alla fine

> **Questo file è autosufficiente: una chat nuova parte da qui.** Sostituisce v3…v8 (tienili in `docs/archive/`). Riferimento: `main` a `9bca33d0` (03/12 15:16), VERSION **3.3.0**, tag solo `v1.0.0` e `v2.4.0`.
> **Priorità assoluta: finire TUTTI i fix.** I test, i rossi e il versionamento si fanno **alla fine, una volta sola** (§6). La **Caccia al tesoro resta chiamabile solo dall'admin** (route `/caccia`, `/caccia/play`, `/caccia/prova`): **non** entra nella scaletta né nei bonus; se la vorrò nella serata lo dirò io.

---

## 1. Contesto (per chi parte da zero)

**quizzOne** (ex PubGame): gioco a squadre da pub/casa. **Frontend** Angular 22 con tre schermate: `/tv` (proiettata, 1280×720), `/play` (telefoni, uno per squadra), `/admin` (regia). **Backend** Spring Boot 4.1 / Java 25, STOMP WebSocket, H2. Repo: `psiep8/quizzOne` (cartella locale `pub_game_fe`). Lingua dell'interfaccia: **italiano**.
**Struttura della serata:** 40 round in 5 atti da 8; 5 bonus a posto fisso (Sette e mezzo, Cavallo di battaglia, Casino, Karaoke e Celebrità: vedi `docs/DESCRIZIONE-GIOCO.md`); classifica flash dopo i round 4/12/20/28/36, dettagliata a fine atto, «film» dopo le Arene (24 e 40). **Nulla nel gioco coinvolge denaro**: i premi sono del bar.
**Giochi:** Quiz (4 manche ±1000/round), Musica (4 round × 5 manche, 10 temi), Ruota (2 manche ±500), Time Buzzer, Indovina chi (4 manche ±500), Timeline (4/6/8 opzioni), Speed Rush, Ultima spiaggia (penalità = premio), Azzardo (8 manche, punta tutte le fiches), Biglie, Tennis (al meglio di 3 game, killer point sul 40-40), Arena (±10 a risposta), Bomba.
**Dove guardare:** `docs/ROADMAP-SECONDA-SERATA.md` (registro delle cause), `docs/STATUS-2026-12-03.md` (stato), `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md` (testi storici N-xx), `docs/SETUP-LOCALE.md` (§10: comandi di test), `DESIGN.md`/`AGENTS.md`/`docs/IMPECCABLE.md` (linguaggio grafico), `docs/CACCIA-C0…C5-*.md` e `docs/SPEC-CACCIA-AL-TESORO-SU-MAIN.md` (Caccia), `docs/AUDIO-CATALOGO.md`, `docs/MANIFESTO-AUDIO.md`, `scripts/audio/*.mjs` (pipeline dei suoni m4a).

## 2. Regole di lavoro v9 (cambiano rispetto a prima)

1. **Velocità sopra tutto.** Si lavora **in sequenza sui fix** senza fermarsi a stabilizzare i test. **Non** si lancia più la suite E2E dopo ogni fix e **non** si perde tempo su un rosso di carico: **V-1 è chiusa** (così com'è: 27 min, rossi da carico noti).
2. **Dopo ogni fix:** solo `ng build`/`tsc` dell'area (o il test unitario che si scrive in 1 minuto) per non rompere la build. Niente Playwright, niente riprova di test lenti.
3. **Test E2E e rossi: tutto alla fine** (§6), **una corsa piena in background**; i rossi si sistemano in blocco.
4. Un fix = **un commit**, `fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx]`, con **3 righe nel registro** (stato attuale con file e valori / cosa cambia / come lo si prova a mano). **Nessun tag fino al §6.** Niente fix collaterali. Non riscrivere la storia di `main` (niente `push --force`).
5. **Vincoli che restano veri:** `framesOver50 === 0` sulla TV a 1280×720 CPU 4× (N-10b: **non** toccare il layer del blur della copertina in `song.component`); **un solo proprietario di ogni canale audio**; nessuna soluzione nei payload dei telefoni; testi e punteggi letti da `scoring-rules.ts`; niente effetti decorativi che peggiorano la lettura a 3 m.
6. **Se una regola non è decisa** (§3) l'AI **usa la proposta in grassetto**, lo scrive nel registro e va avanti: **non si ferma ad aspettare** (eccezione: C-6, vedi §5.F).

---

## 3. 🟦 SEZIONE DA COMPILARE DA PARTE MIA (decisioni per l'AI)

Scrivo la lettera/valore nello spazio. Se lascio **vuoto**, l'AI applica la **proposta** (riga con ★).

| # | Decisione | Opzioni | La mia scelta |
|---|---|---|---|
| **B1** | Banco del Sette e mezzo (oggi la squadra vince il 37,7%) | **(1★)** tieni la regola e **alza i punti a 500/1000** (EV +68,8 a mano) · (2) pareggio alla squadra (41,7%) · (3) banco fermo da 6 (44,6%, banco «cieco») | `____` |
| **B2** | Musica: Pop e Latino hanno **1 solo brano difficile** | **(a★)** il quinto difficile si pesca da un altro tema (codice) · (b) aggiungo io i brani (servono i file) · (c) accetto la ripetizione | `____` |
| **B3** | `check:karaoke` rosso (mancano `lyrics-bonus-it.json` e 64 clip) | **(a★)** salta con avviso se i media mancano, fallisce con `--require` in serata · (b) i media entrano nel repo | `____` |
| **B7** | Gradienti (T-1): `DESIGN.md`/`AGENTS.md`/`IMPECCABLE.md` li vietano | **(sì★)** eccezione scritta: solo sfondi e superfici, sottili (≤ ~12% di luminosità), statici, **mai su testo, mai glow/blur/vetro** · (no) non si fa | `____` |
| **B8** | `data/caccia/palata/palata.osm` (1,2 MB) e `rilievo.json` nel repo pubblico | **(a★)** restano con `LICENZA-DATI.md` (ODbL 1.0, attribuzione, fonte quote) · (b) escono dal repo e si rigenerano | `____` |
| **B10** | Caccia, regia: i punti partono **accesi** (`assegnaPunti = signal(true)`) | **(spenti★)** + avviso «PUNTI IN CLASSIFICA» quando li accendo · (accesi) | `____` |
| **B11** | Sticker Sette e mezzo: oggi solo il logo tondo | **(sì★)** aggiungi «BATTI IL BANCO» come seconda riga sotto il logo · (no) | `____` |
| **B12** | Caccia: telefoni e ritorno | **(sì★)** all'AVVIA i telefoni vanno da soli sulla route e tornano alla pagina precedente alla FINE · (no) link manuali | `____` |
| **D1** | Sticker: quale tappa (SPEC-STICKER) | **(★)** solo quelli già approvati; niente nuovi senza mio OK | `____` |
| **V** | Versione finale (§6) | **(4.0.0★)** «prima bozza dell'applicativo» · (3.4.0) · altro: `____` | `____` |
| **TAG** | A fine giro creo il tag e il backup | **(sì★)** crea `vX.Y.Z` annotato in locale e **non** fare push; io faccio push · (no) solo il comando pronto | `____` |
| **REN** | Rename tecnico (package Java, Maven, volumi, DB, env, chiavi `localStorage`, nome cartella) | **(no★)** solo il piano aggiornato · (sì) eseguilo dopo il tag, con backup e migrazione dei dati | `____` |
| **N-36** | Cavallo: 8 manche × 30 s con categorie (2 storia, 2 geografia, 2 musica, 2 celebrità) | **(sì★)** · (no) com'è | `____` |
| **TMP** | Tenere il rosso singolo «da carico» (V-1) senza correggerlo | **(sì★)** · (no) correggilo a fine giro | `____` |

---

## 4. Stato al 03/12 (verificato sui commit)

**Chiuso (non riaprire):** Quiz 4 manche e quote, Indovina chi (categorie, 4 manche, indizi), Ruota, Bomba (banca, scoppio, solo bombe), Azzardo (dodici fiches, copertura), Biglie/Arena (±10, salti proporzionali), Casino, Cavallo base, Timeline 4/6/8, Time Buzzer, riepiloghi, lobby a 20 squadre, N-33/N-46, N-10b (flusso vero), **T-3** (Speed Rush e Arena a telefono), **T-4** (Tennis: il killer point chiude con un solo punto), Sette e mezzo (formattatore «E MEZZO», matta, regola del banco nei testi), rinomina del Blackjack, versione unica `VERSION`, `check:docs`, `check:versione`, STATUS e CHANGELOG, **V-1** (tag `@smoke/@frame/@lungo`, shard, tempo accelerato solo E2E: suite 27m26s).
**Caccia (C-0…C-5) in main, solo da admin.** D2 fatto in parte: TV a 20 omini misurata **7 frame oltre 50 ms su 430** (era 36): lo spec `e2e/caccia-frame.spec.ts` è `fixme`.

**Da fare in questo giro (tutto nel §5):** T-6 slot · T-5 Colonne sonore · T-2 vinile · T-1 temi con gradienti (assorbe N-54) · C-6 telefono Caccia a tessere · C-7 TV Caccia · D2 residui Caccia · N-36 Cavallo · N-09 Karaoke · N-52 selfie e poster · N-53 demo · N-55 diploma · N-07b/N-42/N-43 (solo diagnostica) · B1/B2/B3 secondo §3 · poi §6.

---

## 5. SPECIFICHE COMPLETE DEI FIX MANCANTI (in ordine di esecuzione)

### 5.A — T-6 · Rumore da slot sui rulli di categorie e temi (**importantissimo**)
**Stato:** il rullo esiste in `features/tv/game.component.ts` (`rollSlot`, ~righe 1607–1640): i nomi delle categorie scorrono per `durationMs` (default 5000), poi il nastro si ferma sulla scelta; è usato dopo che «le bolle girano sul tabellone». È **muto** o riusa suoni non adatti.
**Cosa fare:**
1. **Mappa dei rulli** nel registro: elenca **tutti** i punti con un rullo o un'estrazione (categorie del Quiz, **estrazione del tema Musica a ogni round**, Cavallo, Azzardo, Ultima spiaggia, bonus) con file, riga e se oggi hanno un suono.
2. **Tre suoni nuovi in m4a**, con la pipeline `scripts/audio/render-*.mjs` (rendering deterministico con ffmpeg, riga in `FONTI.txt`, voce in `MANIFESTO-AUDIO.md`, evento in `audio-catalog.ts` con `minIntervalMs`, bus giusto): `slotSpin` (**tick** meccanici il cui ritmo **segue il rullo**: veloce all'inizio, rallenta fino allo stop), `slotStop` (**clack** secco quando si ferma), `slotWin` (breve jingle sulla scelta, **diverso** da `bonusEntrance`).
3. **Un tick per ogni cambio di nome** (con un tetto per non saturare), lo **stop** una sola volta alla fine, `slotWin` subito dopo. Se il rullo dura `durationMs`, la coda dei tick si allunga fino a lì. **Sincronia:** il suono parte con l'animazione, non prima.
4. **Pausa** = silenzio, **ripresa** = riparte coerente; **un solo proprietario del canale**; nessuna sovrapposizione con l'ingresso del round o con la musica; `?audiodebug=1` mostra gli eventi.
5. Prova a mano (e un test unitario del numero di tick) con rullo Quiz e rullo temi Musica.

### 5.B — T-5 · Musica «Colonne sonore»: titolo dell'**opera**, non della canzone
**Stato:** il tema ha 18 brani in `apps/backend/src/main/resources/questions/music-themes.json` (campi: `title`, `artist`, `year`, `difficulty`, `theme`, `era`…). La rivelazione mostra il titolo del brano.
**Cosa fare:**
1. Aggiungi ai brani del tema `work` e `workKind` (`film` / `serie` / `cartone`); negli altri temi i campi restano **assenti** e nulla cambia. **Tabella proposta, da verificare brano per brano (se un abbinamento non è certo, l'AI lo segnala e non lo scrive):**

| Brano | Opera |
|---|---|
| (I've Had) The Time of My Life | Dirty Dancing (film) |
| My Heart Will Go On | Titanic (film) |
| Kiss Me Licia | Kiss Me Licia (cartone) |
| Occhi di gatto | Occhi di gatto (cartone) |
| Circle of Life | Il re leone (film) |
| We Don't Talk About Bruno | Encanto (film) |
| The Good, the Bad and the Ugly | Il buono, il brutto, il cattivo (film) |
| Time | Inception (film) |
| Axel F | Beverly Hills Cop (film) |
| Let It Go | Frozen – Il regno di ghiaccio (film) |
| Flashdance… What a Feeling | Flashdance (film) |
| Footloose | Footloose (film) |
| Game of Thrones Theme | Il Trono di Spade (serie) |
| You've Got a Friend in Me | Toy Story (film) |
| Ghostbusters | Ghostbusters (film) |
| Eye of the Tiger | Rocky III (film) |
| I'll Be There for You | Friends (serie) |
| I Will Always Love You | The Bodyguard (film) |
2. **Domanda:** nel tema Colonne sonore diventa «**Da quale film, serie o cartone?**». **Rivelazione in TV:** l'**opera in grande**, canzone e artista più piccoli sotto. Il **telefono non riceve l'opera prima della fine** (stesso controllo ricorsivo `cleanValue` dei payload).
3. Punteggi, tempi (4 s / 12 s / 8 s), mix hit/medio/difficile **invariati**; due brani della stessa opera **non** escono insieme nello stesso round.
4. `audit-banche --ci` aggiornato (le 18 voci hanno un'opera).

### 5.C — T-2 · Vinile della Musica: più curato, braccio vero, scratch, onde sonore
**Stato:** `features/games/song/song.component.html` (`.vinyl-stage`, `.vinyl-disc`, `.tonearm`) e `.css` (`.tonearm` ~247–290): il disco è piatto («cartonato»), il braccio è una barretta con la sola classe `playing`.
**Cosa fare:**
1. **Disco:** solchi fini disegnati in **SVG** (anelli concentrici con zone più chiare/scure), **riflesso a spicchio fisso a bande** (non sfumature), etichetta centrale con copertina sfocata come oggi e **foro**, bordo con spessore e ombra a offset; **rotazione continua a 33 giri/min** reali (≈1,8 s a giro) con `transform: rotate` su **un solo livello**; ferma con decelerazione di ~0,6 s. **Non toccare il layer proprio del blur della copertina** (`will-change: filter; transform: translateZ(0)`, fix N-10b).
2. **Braccio con movimento reale:** perno in alto a destra e testina. Stati: **riposo → abbassamento** (~0,8 s, ease morbido) sul bordo esterno a inizio brano; **avanzamento lento verso il centro in proporzione al tempo** (angolo da `currentTime/duration`, fino a ~60% del raggio), **non** un'animazione fissa; **sollevamento e ritorno a riposo** a fine brano; **pausa** = solleva, **ripresa** = abbassa. Vale anche per gli ascolti brevi (4 s e 12 s): la testina cade e si alza a fine ascolto.
3. **Scratch (m4a nuovi, pipeline audio):** `musicaScratchIn` (needle drop: tonfo + crepitio + breve scratch) all'inizio e `musicaScratchOut` (solco finale a tic-tic + sollevamento) alla fine; opzionale `musicaCrackle` leggerissimo, **spento di default**. Nel catalogo, con `minIntervalMs`, **non coprono il brano** né la finestra di ascolto, rispettano il malus del secondo ascolto.
4. **Onde sonore attorno al vinile (TV):** **4–6 anelli concentrici** SVG, tratto sottile del colore del tema, che si **espandono e svaniscono** a ritmo di musica. Se il brano passa da Web Audio usa un **`AnalyserNode`** sul canale musica (energia → ampiezza e velocità); altrimenti ritmo fisso (~1,2 s o `bpm` se noto). **Solo `transform` e `opacity`**, niente filtri/blur/glow, **massimo 6 elementi animati**, fermi in pausa, `prefers-reduced-motion` = anelli statici sottili.
5. Prova a mano: angolo del braccio a 0/50/100% del brano, pausa, ripresa, ascolto breve; TV in pausa → anelli fermi. Un test unitario sull'angolo.

### 5.D — T-1 · Temi con più sfumature e **gradienti** (assorbe N-54) — dopo B7
**Conflitto da risolvere per scritto:** `DESIGN.md` (righe 51, 197), `AGENTS.md` (31, 37, 62) e `docs/IMPECCABLE.md` vietano gradienti, vetro, blur, glow. La richiesta è **esplicita**: se B7 = sì, aggiorna i tre documenti con **un'eccezione motivata e circoscritta**; se B7 = no, **salta T-1** e chiudi solo la parte «contrasto» di N-54.
**Cosa fare (B7 = sì):**
1. **Rampa di 7 toni per ognuno degli 8 temi** (`editorial-acid`, `desert-heritage`, `arctic-noir`, `deep-ocean`, `kpop-aesthetic`, `neon-cyberpunk`, `sunset-pop`, `premium-gold`): `--tone-1` (più scuro) … `--tone-7` (più chiaro), stessi nomi in tutti i temi, **contrasto testo/superficie ≥ 4,5:1** (≥ 3:1 per testo grande).
2. **3 gradienti per tema** come token: `--grad-bg` (fondo scena), `--grad-surface` (card/pannelli), `--grad-accent` (tasti, fasce). **Regole d'uso:** sottili (variazione di luminosità ≤ ~12%, 2–3 stop), **statici**, **mai su testo**, **mai glow/blur/`backdrop-filter`/vetro**, **nessuna animazione del gradiente**; per i pannelli piccoli è ammessa la variante **a bande** (gradiente a gradini) se più coerente col linguaggio carta/inchiostro.
3. **Dove si applica (tutto l'applicativo):** sfondi di scena TV e telefono, header e ledger, classifiche (righe leggibili), tasti e risposte, ingressi dei bonus, tabelloni finali, lobby, regia/admin, **Caccia** (HUD, joystick, personaggi, TV), sticker/PDF dove usano la palette. **`scripts/stickers/temi.json` è la fonte unica dei colori**: genera da lì le rampe o allinea le due liste.
4. **Sostituisci** la violazione già nota: testo a gradiente in `leaderboard-detailed.component.css` → colore pieno.
5. **Selettore tema** invariato (TV, telefono, regia); resta il tema del vincitore del round.
6. Un test unitario che ogni tema definisce tutti i token e che il contrasto ≥ 4,5:1; screenshot di controllo delle scene principali nei **8 temi** (a 1280×720) fatti **a fine giro**.

### 5.E — C-7 · Caccia, TV: rilievo, vegetazione, concorrenti (fare **prima** di C-6: è più rapida)
**Stato (dagli screen del 02/12):** concorrenti minuscoli («C4-3» nero, quasi invisibili sulla piazza); rilievo (curve di livello) troppo tenue; vegetazione ridotta a due macchie verdi; X nera che si confonde con le etichette. Sul piano frame: **7 su 430 frame > 50 ms** con 20 omini a CPU 4×; il costo residuo sono **20 sprite e 20 targhette ridisegnate a ogni frame**.
**Cosa fare:**
1. **Concorrenti ben visibili:** omino **≥ 28 px a 720p**; **anello del colore squadra**, **ombra**, **nome su targhetta piena** (bordo a pixel, testo ≥ 14 px, contrasto AA); **impulso** quando prende un tesoro; **corona/stella** alla squadra in testa; sovrapposizioni con **offset a ventaglio** e **forma + numero** (con palette a pochi toni il solo colore non basta).
2. **Frame:** **cache delle targhette** (un canvas fuori schermo per squadra, ridisegnato solo quando cambia nome o colore) e **atlante degli sprite**; mappa precomposta resta com'è. Obiettivo `framesOver50 === 0`; poi togli il `fixme` da `e2e/caccia-frame.spec.ts` **a fine giro**.
3. **Rilievo leggibile ma in stile «carta e inchiostro»:** ombreggiatura (hillshade, luce da nord-ovest, contrasto moderato) + **curve di livello ogni 5 m, ogni 25 m più spessa e quotata** (es. `500`); **ombra proiettata** degli edifici più morbida e lunga; niente glow. Strumenti consigliati (nel generatore Python, `scripts/` della Caccia): **GDAL `gdaldem hillshade`** (o `numpy`+`scipy`), `scikit-image find_contours`/`contourpy`; le quote restano quelle già in `rilievo.json`.
4. **Vegetazione leggibile a 3 m**, per classi: **bosco** (alberi a pallino ombreggiati), **macchia/cespugli**, **oliveto/frutteto** (file di punti), **vigneto** (righe), **seminativo** (campi a righe in due toni), **prato**. Fonte: OSM (`natural=wood/scrub`, `landuse=forest/orchard/vineyard/farmland/meadow`) e, dove OSM non ha dati, un raster libero di copertura del suolo (**ESA WorldCover, CC BY 4.0**, attribuzione in `/crediti`). **Mai inventare**: se manca il dato, prato neutro.
5. **X dei tesori:** grande, **bianca con bordo e ombra pieni del colore squadra**, +punti accanto, visibile fino a fine caccia (non più nera su nero). **Etichette dei luoghi:** fondo carta, bordo inchiostro, **anti-collisione** (nessuna etichetta sopra un'altra).
6. Rigenera Palata con `npm run caccia:palata` (stessi byte per lo stesso input) e controlla a occhio a 720p con 4 e 20 omini.

### 5.F — C-6 · Caccia, telefono: vero pixel art a tessere (non mappa zoomata)
**Stato (screen 02/12):** case come poligoni a pixel giganti con **bordi a scalini**, strada con contorno a gradini, terreno beige piatto; barra in alto (TEMPO/TESORI/PUNTI/SQUADRA) ~18% dell'altezza, **bussola** e **AIUTO** coprono due angoli, footer fisso «CACCIA · SERVER / Palata»; personaggio 24×32 piatto e fuori scala.
**Cosa fare:**
1. **Griglia semantica a tessere** (1 tessera = 16×16 logici ≈ 1,5 m) ricavata dalla scena vettoriale del generatore, con classi: strada, marciapiede, tetto, parete, porta, prato, bosco, orto, campo, acqua, recinto, muretto, piazza, campo sportivo. Un edificio diventa un **rettangolo/L di tessere** (tetto, cornice, parete anteriore): case coerenti, anche per **El Rancho**.
2. **Autotiling a bitmask** (47 casi «blob» o Wang 16) per strade, marciapiedi, muretti, prati ai bordi: **niente scalini**, angoli dedicati; piazza con pattern; linea centrale tratteggiata sulle strade principali.
3. **Tileset a 4 toni del tema (+2 d'accento):** **una** delle due strade, a scelta dell'AI e motivata nel registro: (i) tileset **originale** da script/ritoccato, (ii) **Kenney «Tiny Town»** (CC0, 16×16) **ricolorato** con la palette del tema, **crediti in `/crediti`**. Nessuno sprite di altri giochi.
4. **Decorazioni dai dati:** alberi singoli (`natural=tree`), siepi, panchine, fontane, cassonetti, lampioni; **varietà deterministica** (seme dalla tessera) di tetti e finestre; camini; insegne dei luoghi in pixel.
5. **Campo di gioco ≥ 80% dell'altezza** (orizzontale): HUD in **una barra stretta (≈24 px logici) trasparente**; **bussola e AIUTO** diventano piccole icone ad angolo che non coprono la strada davanti; **nessun footer fisso**.
6. **Personaggio:** 32×32, contorno scuro, **ombra ellittica**, camminata a **4 frame** con rimbalzo, due generi distinti (capelli, gonna/pantaloni, scarpe), colori dalla palette del tema, nome corto a pixel.
7. **Camera e joystick di C-1 restano**: non rompere la fluidità (rAF a tempo fisso, camera con smorzamento critico arrotondata al pixel logico); le tessere si **pre-cuociono in pezzi PNG** (niente ridisegno nel ciclo).
8. **Maschera di calpestabilità = tessere** (nessun passaggio dentro una parete).
**Unica fermata ammessa in tutto il giro:** dopo aver fatto **3 immagini di prova** (El Rancho, piazza, strada nel verde) nel tileset scelto, **l'AI mi manda le immagini** e continua col resto del giro senza aspettare; applica il tileset a tutta la mappa **solo se non rispondo con una correzione** entro il giro successivo. Strumenti: **Tiled** (editor di terreni, GPL), **LibreSprite/Aseprite**, `shapely`/`Pillow`/`numpy`; **PixiJS + `@pixi/tilemap`** (MIT) solo se il telefono non regge i 60 fps con Canvas 2D.

### 5.G — Caccia, residui (D2 + B10 + B12)
1. **B10:** il pannello regia parte con i punti **spenti** + avviso quando si accendono (`caccia-admin-panel.component.ts:108`).
2. **B12:** all'AVVIA i telefoni navigano da soli a `/caccia/play` via messaggio WebSocket; a FINE prova **tornano** alla pagina precedente (TV e telefoni). Link manuali restano come ripiego.
3. **`screen.orientation.lock('landscape')`**: già presente con `try/catch` (Safari): niente da fare.
4. **E2E del refresh** (ricarica TV, ricarica telefono, la partita riprende): **scritto a fine giro** (§6), non prima.
5. **Test Python e backend** della Caccia: backend 17/17 verdi; i test Python girano in CI con Python 3.13 (`.tools/` in locale).
6. **B8:** applica la scelta sui dati OSM nel repo.

### 5.H — N-36 · Cavallo di battaglia a 8 manche con categorie (se N-36 = sì)
**Stato:** lato Azzardo fatto (8 manche × 2 categorie); il **Cavallo** resta 8 flash senza divisione per categoria.
**Cosa fare:** **8 manche**: **2 storia, 2 geografia, 2 musica, 2 celebrità**, **30 s a manche**; banca ampliata in modo che **almeno 3 serate non ripetano domande**; **mantieni i tetti di round già decisi (+1500/−1000)** e ricalcola quelli per manche in `scoring-rules.ts` (e `docs/PUNTEGGI-MASSIMI-MINIMI.md`); la TV mostra la categoria della manche; il telefono invia solo la risposta; manuale, demo e descrizione aggiornati. `audit-banche --ci` verde.

### 5.I — N-09 · Karaoke (secondo B3)
1. **Controllo preliminare** `npm run check:karaoke` (clip, testi, sincronizzazione): **fallisce con messaggio chiaro**; con **B3 = a**: salta con avviso se i media mancano e fallisce con `--require`.
2. **Banner nella lobby di regia**: «Karaoke: N canzoni pronte su 5» (verde/rosso). Se mancano i testi, il bonus si **sostituisce o si salta in automatico**: mai partire rotto.
3. **Modalità prova** `?karaoke-demo=1` (già presente) con testi finti: percorri stop, silenzio, prenotazione, CORRETTO, SBAGLIATO, riapertura, pausa, ricarica. Fai **tu** il giro completo a mano e correggi.
4. Lista di ciò che resta da provare con i testi veri.

### 5.J — Sette e mezzo e Musica (secondo B1 e B2)
- **B1:** applica la scelta (1: punti 500/1000 in `scoring-rules.ts`, manuale, demo, PUNTEGGI, presentazione; 2: pareggio alla squadra in `sette-e-mezzo-rules.ts` + tutti i testi «il pareggio è suo»; 3: soglia del banco + testi). **B11:** sticker con «BATTI IL BANCO» se sì.
- **B2:** (a) il quinto difficile di Pop e Latino si pesca da un altro tema nello `MusicRoundService`; il codice lo registra e i test dei tre serate simulate restano; (b) niente codice; (c) niente.

### 5.K — N-52 · Selfie dei tavoli e poster (feature nuova)
**Dopo i premi**, ogni squadra scatta un **selfie del proprio tavolo** dal telefono; le foto vanno in un **poster** della serata.
1. **Telefono:** `<input type="file" accept="image/*" capture="user">` (funziona su LAN in HTTP, a differenza di `getUserMedia`); comprimi a ~1600 px sul lato lungo prima dell'invio.
2. **Backend:** foto in un volume locale `photos/<partita>/<squadra>.jpg`, limite di dimensione, **una foto per squadra** (si può rifare), eliminazione dalla regia.
3. **Poster:** pagina in regia con **collage a griglia** (nome squadra, punteggio finale, posizione, data, titolo «quizzOne»), **esportabile in PNG/PDF A3** (canvas nel browser o server).
4. **Privacy:** foto solo sul PC della serata, mai pubblicate; avviso chiaro sul telefono; pulsante «cancella tutte le foto» in regia.
5. **TV:** schermata «SELFIE TIME» con le foto che compaiono man mano. Segue il linguaggio grafico (e T-1 se applicato).

### 5.L — N-53 · Demo: una sola, per il Quiz, rifatta bene
Le demo sono **brutte e poco chiare**. **Una sola demo, per il Quiz**, rifatta bene; poi **ferma** l'applicazione agli altri giochi e **mandami le catture** a 1920×1080 e 1280×720.
Modello: **3 schede automatiche da 6 s**: **OBIETTIVO** (una frase + icona), **COME SI GIOCA** (3 passaggi numerati con mini-esempio animato), **PUNTI** (tabella grande letta da `scoring-rules.ts`). Testi ≥ 28 px, 1 idea per scheda, movimento sobrio, nessun testo fuori area. Il presentatore ha avanti/indietro/ripeti. Gli altri giochi solo dopo il mio OK (non in questo giro).

### 5.M — N-55 · Diploma/pergamena stampabile per squadra
Una pagina in regia che genera un **diploma A4 stampabile** per ogni squadra (nome, posizione finale, punteggio, titolo scherzoso scelto da una lista breve: «Campioni», «Ultimi ma felici», …, data, «quizzOne»), esportabile in **PDF**; **nessun elemento di denaro**. Si appoggia a N-52 (poster) per i dati della classifica finale. Gli sticker restano come da D1.

### 5.N — N-07b · N-42 · N-43 (nessuna causa trovata: **solo strumenti**)
- **N-07b** tick infinito, **N-42** round non giocato (4 su 5), **N-43** giocatori che non riescono a rispondere (6+ telefoni): la diagnostica c'è (`?diag=1`, `window.quizzOneDiag()`). Aggiungi (se manca) in regia il pulsante **«SCARICA DIAGNOSTICA»** (JSON con ora, round, fase, modalità, `inputReady` e motivo, loop audio accesi; **senza token né soluzioni**) e il riquadro «ultimi 20 eventi» dietro `?debug=1`. **Non** dedicare tempo a riprodurli: restano **«aperti, non riproducibili»** con la nota nel registro.

---

## 6. 🔚 CHIUSURA (solo dopo che TUTTI i fix del §5 sono fatti)

1. **Test, una volta, alla fine** (in background, mai due corse insieme): `npm test` (unit + `check:docs` + `check:versione` + `check:manuali`), `npm run test:backend`, `npm run test:sim`, `npm run caccia:test`, `audit:banche --ci`, `ng build`; poi `npm run e2e:full` (5 shard) e **`e2e:frame`** da solo. Scrivi i nuovi E2E rimasti (refresh Caccia; T-6/T-5/T-2 `@smoke`) **ora**, non prima.
2. **Rossi:** correggi **in blocco** i rossi veri; il rosso singolo «da carico» (TMP) resta se B-TMP = sì; togli i `fixme` risolti (es. `caccia-frame`). Se una corsa piena supera i 35 minuti, fermati e riporta quale test è lento.
3. **Versionamento totale (bozza dell'applicativo finale):** applica la **versione V** con `scripts/versione.mjs` su tutti i file (`VERSION`, package, pom, Dockerfile, README, script, `PUBGAME_TAG`, schermata con versione); **CHANGELOG consolidato** per tutto il lavoro dal 24/11 in poi, in italiano, senza marketing; **allinea tutti i documenti** alla versione di gioco (`DESCRIZIONE-GIOCO`, `PRESENTATORE`, `MANUALE-TELEFONO`, manuale TV, `PUNTEGGI-MASSIMI-MINIMI`, `TEMPI-SERATA`, guida alla seconda serata, presentazione, `AUDIO-CATALOGO`/`MANIFESTO-AUDIO`, `CREDITI`, `LICENZE`), con «Versione di gioco · data» in cima; sticker e PDF rigenerati; `check:docs` verde (nessun «Blackjack», «PubGame», «7,25» fuori dallo storico).
4. **STATUS finale** `docs/STATUS-2026-12-DD.md` (data nel titolo), archivia i precedenti, **tabella voce → stato → commit → test**, elenco di ciò che **non** è chiuso e perché.
5. **Tag e backup (secondo TAG):** se «sì»: crea il **tag annotato `v<V>` in locale** sul commit finale, **non fare push**, e scrivi il comando di push; prepara il **comando di backup** (archivio del repo + DB H2 + `photos/`). Se «no»: lascia i comandi pronti.
6. **Rename tecnico (REN):** solo il piano aggiornato in `docs/RENAME-TECNICO.md`, salvo mia scelta «sì».
7. **Consegna:** un messaggio breve con (a) commit finale e tag, (b) risultati dei test, (c) cosa **non** è chiuso, (d) le immagini di C-6 e C-7 e la demo del Quiz per il mio OK.

---

# PROMPT DA INCOLLARE ALL'AI (compila gli spazi `{{ }}` o lascia vuoto per la proposta ★)

```
Leggi docs/fix/RIEPILOGO-DEFINITIVO-2026-12-03-v9.md (copialo lì e archivia v3-v8 in docs/archive), docs/STATUS-2026-12-03.md e docs/ROADMAP-SECONDA-SERATA.md. È un piano autosufficiente: PRIORITÀ ASSOLUTA è finire TUTTI i fix del §5, di fila e in fretta. Regole: un fix = un commit fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx], 3 righe nel registro (stato, cambio, come si prova a mano), niente tag fino al §6, niente fix collaterali, non riscrivere la storia di main. Dopo ogni fix solo build/tsc dell'area o un test unitario veloce: NIENTE Playwright e NIENTE test lenti fino al §6; V-1 è chiusa; non perdere tempo sui rossi da carico. Non ti fermare ad aspettare risposte: dove lascio uno spazio vuoto usa la proposta ★ del §3 e scrivilo nel registro. La Caccia resta chiamabile solo dall'admin, fuori da scaletta e bonus.
DECISIONI: B1 = {{ }} ; B2 = {{ }} ; B3 = {{ }} ; B7 = {{ }} ; B8 = {{ }} ; B10 = {{ }} ; B11 = {{ }} ; B12 = {{ }} ; D1 = {{ }} ; VERSIONE = {{ }} ; TAG = {{ }} ; REN = {{ }} ; N-36 = {{ }} ; TMP = {{ }} .
NOTE MIE (facoltative): {{ }} .
Ordine: 5.A T-6 slot (mappa dei rulli, tre m4a nuovi, un tick per nome, pausa) · 5.B T-5 Colonne sonore (work/workKind, domanda "Da quale film, serie o cartone?", mai sul telefono prima della fine) · 5.C T-2 vinile (SVG, 33 giri, braccio proporzionale a currentTime/duration, scratch, anelli sonori solo transform/opacity, non toccare il layer del blur) · 5.E C-7 TV Caccia (concorrenti >= 28 px con anello e targhetta in cache, hillshade e curve quotate, vegetazione per classi, X bianca con bordo) · 5.G residui Caccia (B10, B12, B8) · 5.F C-6 telefono Caccia a tessere (3 immagini di prova a me, poi continua) · 5.D T-1 temi e gradienti solo se B7 = sì · 5.H N-36 Cavallo · 5.I N-09 Karaoke · 5.J Sette e mezzo e Musica secondo B1/B2/B11 · 5.K N-52 selfie e poster · 5.L N-53 demo del solo Quiz con catture · 5.M N-55 diploma · 5.N diagnostica. Poi §6 chiusura: una corsa unica di tutti i test, rossi in blocco, E2E rimasti scritti ora, versionamento totale con la VERSIONE scelta, CHANGELOG consolidato, tutti i documenti allineati, STATUS finale, tag e backup secondo TAG, piano di rename. Messaggio finale breve: commit e tag, risultati dei test, ciò che non è chiuso, immagini C-6/C-7 e demo Quiz da approvare.
```
