# quizzOne — RIEPILOGO TOTALE (02/12/2026, ore 13:00) · task mancanti + Caccia al tesoro + nuovi fix

Riferimento: `main` a `c8a45954` (02/12 12:12), VERSION **3.2.0**, tag solo `v1.0.0`/`v2.4.0`. La Caccia (C-0…C-5) è **già fusa in main** (`0e4ec105`), con route `/caccia`, `/caccia/play`, `/caccia/prova`.
Sostituisce `FIX-SECONDA-SERATA-2026-11-30-v6.md` (mettilo in `docs/fix/`, sposta il v6 in `docs/archive/`). Dettaglio storico: `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md`, registro `docs/ROADMAP-SECONDA-SERATA.md`, stato `docs/STATUS-2026-11-30.md` (da rinominare/aggiornare, vedi §A).
Regole di lavoro (invariate): **un fix = un commit con test**, `fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx]`, causa nel registro, **nessun tag senza il mio OK**, niente fix collaterali, test UI con Playwright vero (TV + telefoni) a 4/8/10/14/20 squadre, budget frame TV `framesOver50 === 0`. Prima di ogni voce: nel registro **3 righe** (stato attuale con file e valori / cosa cambia / test che lo prova).

---

## A. TASK POST-SERATA ANCORA APERTI (dallo STATUS e dai commit al 02/12)

Chiusi di recente (non riaprire): N-17/18/20/21/22 (Quiz, Indovina chi), N-23/24/25/28 (Timeline, Time Buzzer), N-26/27/34 (Ruota), N-29/30/31 (Bomba), N-32/35/40/44 (riepiloghi), N-33/46 (entrata, riconnessione), N-36 lato Azzardo, N-37/38/39 (Azzardo), N-41, N-45/47/48/49/51 (Biglie, Arena, Casino, Cavallo), N-50, B4 (lobby 20 squadre), B5 (Timeline 4/6/8), N-10b.

| Voce | Stato | Cosa serve |
|---|---|---|
| **N-07b** tick infinito | Aperto, **non riprodotto** (diagnostica attiva) | Resta aperto. In regia «SCARICA DIAGNOSTICA» c'è? Verifica e, se manca, aggiungila (JSON con ora, round, fase, `inputReady`+motivo, loop audio accesi; senza token né soluzioni) |
| **N-42** round non giocato | Aperto, non riprodotto | Idem: dopo la prossima serata si legge il dump |
| **N-43** telefoni che non rispondono | Aperto, non riprodotto | Idem |
| **N-09** Karaoke | **Parziale**: `?karaoke-demo=1` c'è; manca il **banner in lobby**; `check:karaoke` rosso per media non versionati | Banner in lobby; **B3** (vedi §B) |
| **N-36** Cavallo 8 manche per categoria | **Parziale** (fatto lato Azzardo) | Chiarisci nel registro cosa manca davvero sul **Cavallo** (8 manche: 2 storia, 2 geografia, 2 musica, 2 celebrità; tetti +1500/−1000) e fallo |
| **N-52** selfie tavoli + poster | Da fare | Dal file del 27/11 (selfie a fine serata, poster) |
| **N-53** demo | Da fare | **Si ferma alla demo Quiz** per il mio OK |
| **N-54** temi Gold/Black/K-pop | **Si fonde con T-1 (§D)** | Non farlo due volte |
| **N-55** solo diploma stampabile | Da fare | Dal file del 27/11 |
| **B1** banco Sette e mezzo | **Attende me** (squadra 37,7%) | Proposta: pareggio alla squadra → 41,7% |
| **B2** Musica Pop/Latino (1 solo difficile) | **Attende me** | Proposta: il difficile si pesca da un altro tema, poi aggiungere brani |
| **B3** `check:karaoke` rosso | **Attende me** | Proposta: salta con avviso se i media mancano, fallisce con `--require` in serata |
| **B6** tag v3.2.0 | Pronto, **non eseguito** | Dopo la prova in sala e dopo il **mio OK**; vedi anche la proposta di versione al §A2 |
| **Rename tecnico** | Solo piano (`docs/RENAME-TECNICO.md`) | Dopo la prova, con backup e migrazione |

### A2. Igiene (un commit `chore(docs)` per punto)
1. **STATUS:** il file si chiama ancora `STATUS-2026-11-30.md` ma contiene il 1–2/12: crea `docs/STATUS-2026-12-02.md` (data e ora nel titolo), archivia il vecchio, **togli ogni «bloccato dal JDK»**, aggiungi la Caccia.
2. **Versione:** con la Caccia e i fix del 1–2/12 la 3.2.0 è superata: **proponi** 3.3.0 («Caccia al tesoro, Timeline 4/6/8, Quiz 4 manche, Azzardo») e applicala con `scripts/versione.mjs`; **tag non creato**.
3. **CI:** il commit `3f86963a` dice che `test:sim` finiva rosso con il solo «exit code 1». Dimmi se la CI è **verde adesso** (link all'ultima corsa) e quale simulazione cadeva; se non lo sai, riproduci in locale `npm run test:sim` e riportalo.
4. **ODbL e repo pubblico:** `data/caccia/palata/palata.osm` (1,2 MB di dati OpenStreetMap) e `rilievo.json` sono **versionati in un repo pubblico**. La spec diceva di **non committare `.osm`** senza una mia scelta. **Non rimuoverli da solo**: mettimi davanti due opzioni (a) restano con un `LICENZA-DATI.md` che dichiara ODbL 1.0, attribuzione e fonte delle quote (OpenTopoData: licenza del dataset), (b) escono dal repo e la CI/il PC della serata li scarica con il comando di rigenerazione. Io non sono un legale: verifica su openstreetmap.org/copyright.
5. `check:docs` e `check:versione` restano dentro `npm test`; aggiungi la pagina Caccia ai documenti controllati.

---

## B. Decisioni che servono a me (l'AI non le prende)

| # | Decisione | Proposta |
|---|---|---|
| **B1** | Banco Sette e mezzo | Pareggio alla squadra (41,7%) |
| **B2** | Musica: difficili di Pop/Latino | (a) difficile da un altro tema ora, (b) brani dopo |
| **B3** | `check:karaoke` | Salta con avviso senza media, `--require` in serata |
| **B7** | Gradiente: DESIGN/AGENTS lo **vietano** (vedi §D T-1) | **Eccezione scritta**: rampe e gradienti sottili solo su sfondi/superfici, mai su testo, mai glow/blur |
| **B8** | Dati OSM nel repo (§A2.4) | (a) restano con `LICENZA-DATI.md` |
| **B9** | Versione 3.3.0 e momento del tag | 3.3.0 dopo la prova in sala |

→ Rispondo con una riga («B1 pareggio, B2 a, B3 salta, B7 ok, B8 a, B9 ok»); l'AI applica ogni scelta con commit e test. **Finché non rispondo non cambia quelle regole.**

---

## C. CACCIA AL TESORO — controllo di quanto implementato, poi miglioramenti

### C1. Check (fotografia, vs `SPEC-CACCIA-AL-TESORO-SU-MAIN.md`)
Fatto e pushato: generatore `caccia:genera` con scena vettoriale, maschera e rilievo (C-0); telefono Game Boy in prova (C-1); suoni m4a e catalogo (C-2); server autorevole con checkpoint (C-3); regia, telefoni, punti dietro interruttore, lobby con tema, fogli personaggio per tema (C-4); caldo/freddo, bussola a 8 settori, cronaca, classifica a due colonne per 20 squadre, crediti, manuale (C-5). Route `/caccia`, `/caccia/play`, `/caccia/prova`; **nessun `BonusType.CACCIA`**; `assignPoints` spento in PROVA.
**Da verificare e riportare in tabella (non fidarsi del «fatto»):**
1. Punti: default **spento**; la TV mostra «PUNTI ON»: confermare che si accende solo dall'admin e che il **tetto per squadra** è rispettato.
2. **Refresh TV e refresh telefono** a metà partita riprendono; pausa ferma timer e raccolta.
3. **20 squadre**: partenza a spirale senza sovrapposizioni; classifica a due colonne a 1280×720.
4. **Budget frame TV** con 20 omini (`framesOver50 === 0`, CPU 4×) e **frame del telefono** (medio < 8 ms, nessuno > 25 ms su 60 s di camminata) — con numeri.
5. Orizzontale: pannello «GIRA IL TELEFONO» in verticale (iPhone); blocco orientamento dove supportato.
6. **Nessuna coordinata dei tesori** nei payload dei telefoni (solo fasce e direzione): test su frame STOMP.
7. **Navigazione automatica** admin → TV/telefoni → ritorno a fine prova.
8. Admin: pannello con paese, tema, durata, punti, tetto, AVVIA/PAUSA/FERMA.
9. Suoni: tutti gli id nel catalogo, nessun canale doppio, passi con `minIntervalMs`.

### C2. Cosa vedo negli screen (02/12 12:11)
**Telefono (1688×780):** le case sono poligoni a pixel giganti con **bordi a scalini** (aliasing), la strada ha il contorno «a gradini», il terreno è un beige piatto con due linee: sembra **una mappa ingrandita, non un gioco**. La **barra in alto (TEMPO/TESORI/PUNTI/SQUADRA)** occupa ~18% dell'altezza, la **bussola** e **AIUTO** coprono due angoli del campo, il footer «CACCIA · SERVER / Palata» ruba altro spazio: il campo di gioco è piccolo. Il personaggio (24×32, bianco con maglia lime) è leggibile ma **piatto** e fuori scala rispetto alle case.
**TV (1280×720):** l'insieme è chiaro e utile (nomi dei luoghi, classifica, cronaca, X), **ma**: i **concorrenti sono minuscoli** («C4-3» in nero, quasi invisibili sulla piazza), **rilievo** (curve di livello) **troppo tenue**, **vegetazione** ridotta a due macchie verdi, nessuna differenza fra boschetto, campo coltivato e prato; l'X è nera su nero-fucsia e si confonde con le etichette.

### C3. Miglioramenti richiesti (fasi C-6 e C-7; ogni fase si ferma per il mio OK con immagini)

**C-6 — Telefono in vero «pixel art», non mappa zoomata.**
Obiettivo: la mappa reale viene **tradotta in un mondo a tessere** disegnate a mano/da tileset, come in un gioco Game Boy, non ingrandita.
1. **Griglia semantica a tessere** (1 tessera = 16×16 logici ≈ 1,5 m): dalla scena vettoriale del generatore si ricava una griglia con **classi** (strada, marciapiede, tetto, parete, porta, prato, bosco, orto, campo, acqua, recinto, muretto, piazza, campo sportivo). Un edificio diventa un **rettangolo/L di tessere** con tetto, cornice e parete anteriore (case coerenti anche per El Rancho), **non** un poligono rasterizzato.
2. **Autotiling a bitmask** (47 casi «blob» o Wang 16) per strade, marciapiedi, muretti, prati ai bordi: **niente scalini**: bordi e angoli dedicati. Pavimentazione piazza con pattern; strade con linea centrale tratteggiata.
3. **Tileset originale a 4 toni del tema** (+2 d'accento) disegnato da script/ritoccato a mano; in alternativa un tileset **CC0** (es. Kenney «Tiny Town», 16×16, CC0) ricolorato con la palette del tema, **con crediti in `/crediti`**. L'AI propone **una** delle due strade con 3 immagini di prova e **si ferma**.
4. **Decorazioni dai dati:** alberi singoli (`natural=tree`), siepi, panchine, fontane, cassonetti, lampioni; **varietà deterministica** (seme dal tile) di tetti e finestre così le case non sono tutte uguali; camini, comignoli, insegne dei luoghi in pixel.
5. **Campo di gioco più grande:** HUD ridotto a **una barra stretta (≈24 px logici) trasparente** in alto; **bussola e AIUTO** diventano piccole icone nell'angolo che non coprono la strada davanti; nessun footer fisso (paese e modalità nel menu). Il campo deve occupare **≥ 80% dell'altezza** dello schermo orizzontale.
6. **Personaggio più «gioco»:** 32×32, contorno scuro, **ombra ellittica**, camminata a **4 frame** con rimbalzo, due generi distinti (capelli, gonna/pantaloni, scarpe), colori dalla palette del tema; **nome corto** a pixel.
7. **Camera/joystick** restano quelli di C-1 (non rompere la fluidità): ogni modifica ripete la misura del frame; **le tessere si pre-cuociono** in pezzi PNG (niente ridisegno nel ciclo).
8. **Test:** (a) la maschera di calpestabilità coincide **esattamente** con le tessere (nessun passaggio dentro una parete); (b) screenshot di riferimento di **El Rancho, piazza, vicoli, strada nel verde, campo sportivo**; (c) nessun bordo a scalini (controllo sui pezzi: gli angoli usano le tessere d'angolo); (d) tabella dei frame.
**Plugin/strumenti open source consigliati** (l'AI ne sceglie il minimo e lo motiva): **Tiled** (editor di tileset/terreni, GPL, solo per disegnare), **LibreSprite** o **Aseprite** (sprite), **Kenney Tiny Town / Tiny Dungeon** (CC0, base di tessere), **`shapely`/`Pillow`** già in uso (rasterizzazione e composizione), **`numpy`** per bitmask e rumore, **`rbush`** (MIT) per le ricerche vicine a runtime, **PixiJS + `@pixi/tilemap`** (MIT) **solo se** il telefono non regge i 60 fps con Canvas 2D. Niente Godot.

**C-7 — TV: rilievo, vegetazione, concorrenti.**
1. **Rilievo più leggibile ma sempre «carta e inchiostro»:** **ombreggiatura** (hillshade) con luce da nord-ovest a contrasto moderato + **curve di livello ogni 5 m con una ogni 25 m più spessa e quotata** (es. `500`), **ombra proiettata** degli edifici più morbida e lunga; niente glow.
2. **Vegetazione leggibile a 3 m:** classi diverse per **bosco** (alberi a pallino ombreggiati, verde scuro), **macchia/cespugli**, **oliveto/frutteto** (file di punti), **vigneto** (righe), **seminativo** (campi a righe in due toni), **prato**; da OSM (`natural=wood/scrub`, `landuse=forest/orchard/vineyard/farmland/meadow`) e, dove OSM non ha dati, da un raster libero di copertura del suolo (ESA WorldCover, **CC BY 4.0** con attribuzione) o dall'NDVI; mai inventare: se manca, **prato neutro**.
3. **Strumenti di generazione consigliati:** **`rasterio`/GDAL `gdaldem hillshade`** (MIT/X) o **`numpy`+`scipy`** per l'ombreggiatura; **`scikit-image`** (`find_contours`) o `contourpy` per le curve; **`matplotlib`** non serve a runtime. I DEM già in uso (OpenTopoData) restano la fonte delle quote.
4. **Concorrenti ben visibili:** omino **≥ 28 px a 720p** (≈ 2,5× l'attuale), con **anello del colore squadra**, **ombra**, **nome su targhetta piena** (bordo a pixel, testo ≥ 14 px, contrasto AA), **impulso** quando prende un tesoro; **la squadra in testa con una piccola corona/stella**; sovrapposizioni gestite con **offset a ventaglio** e numeri (con la palette a pochi toni il colore da solo non basta: **forma + numero**).
5. **X dei tesori:** grande, **bianca con bordo e ombra pieni del colore squadra**, +punti accanto, **non nera su nero**; resta fino a fine caccia.
6. **Etichette dei luoghi:** più chiare (fondo carta, bordo inchiostro), **nessun testo sopra un'altra etichetta** (anti-collisione con spostamento).
7. **Test:** screenshot TV a 720p con 4 e 20 omini; **budget frame** `framesOver50 === 0` a CPU 4×; pre-render in PNG una volta (la TV disegna solo omini e X con `transform`).

---

## D. FIX NUOVI (richiesta del 02/12)

### T-1 — Temi con più sfumature e **gradienti** (assorbe N-54)
**Conflitto da risolvere per scritto:** `DESIGN.md` (righe 51, 197), `AGENTS.md` (31, 37, 62) e `docs/IMPECCABLE.md` **vietano** gradienti, vetro, blur e glow. La richiesta di oggi è **esplicita**: l'AI aggiorna quei tre documenti con **un'eccezione motivata (B7)** e non la applica prima.
1. **Rampe di tono per ognuno degli 8 temi** (`editorial-acid`, `desert-heritage`, `arctic-noir`, `deep-ocean`, `kpop-aesthetic`, `neon-cyberpunk`, `sunset-pop`, `premium-gold`): **7 gradini** coerenti (`--tone-1` … `--tone-7`, dal più scuro al più chiaro) derivati dal colore del tema, **contrasto AA** verificato per testo/superficie; stessi nomi in tutti i temi, così i componenti non conoscono il tema.
2. **3 gradienti per tema** come token: `--grad-bg` (fondo scena), `--grad-surface` (card/pannelli), `--grad-accent` (tasti e fasce). **Regole d'uso:** **sottili** (differenza di luminosità ≤ ~12%, 2–3 stop), **statici**, **mai su testo**, **mai glow/blur/vetro**, **nessuna animazione del gradiente** (costa frame), **niente `backdrop-filter`**. Alternativa «a bande» (gradiente a gradini) per i pannelli più piccoli, se coerente col linguaggio carta/inchiostro.
3. **Dove si applica** (tutto l'applicativo, non solo un punto): sfondi scena TV e telefono, header e ledger, classifiche (lasciando le righe leggibili), tasti e risposte, ingressi dei bonus, tabelloni finali, lobby, regia/admin, **Caccia** (HUD, joystick, personaggi, TV), sticker/PDF dove usano la palette (`scripts/stickers/temi.json` resta la **fonte unica dei colori**: genera da lì o allinea le due).
4. **Sostituisci** la violazione già nota `gradient-text` in `leaderboard-detailed.component.css` (testo a gradiente → colore pieno).
5. **Selettore tema** invariato (TV/telefono/regia); il tema del vincitore del round continua a valere.
6. **Test:** (a) test unitario che ogni tema definisce tutti i token e che **il contrasto testo/superficie ≥ 4,5:1** in tutti i temi; (b) screenshot delle scene principali (Quiz, Musica, classifica, lobby, Caccia, regia) a 1280×720 nei **8 temi**; (c) **budget frame** (`framesOver50 === 0`) invariato; (d) `check:docs` aggiornato con le nuove regole di design.

### T-2 — **Vinile** della Musica: più curato, braccio vero, scratch, onde sonore
File: `features/games/song/song.component.html` (`vinyl-stage`, `vinyl-disc`, `tonearm`) e `.css` (`.tonearm`, righe ~247–290). Oggi il disco è «cartonato» (piatto) e il braccio è una barretta con una sola classe `playing`.
1. **Disco più reale e ancora in linguaggio carta/inchiostro:** solchi fini con **leggere zone più chiare e scure** (anelli concentrici disegnati in **SVG**, non con gradienti CSS pesanti), **riflesso a spicchio** fisso (bande, non sfumature), **etichetta centrale** con la copertina sfocata come oggi e **foro**, bordo con **spessore** e **ombra offset**; **rotazione continua a 33 giri/min** reale (1 giro ≈ 1,8 s) con `transform: rotate` su un solo livello; fermo quando la musica si ferma (decelera in ~0,6 s).
2. **Braccio (stecchetta) con movimento reale:** perno in alto a destra, **testina**; stati: **riposo → abbassamento** (≈ 0,8 s, ease morbido) sul bordo esterno all'inizio del brano; **avanzamento lento verso il centro in proporzione al tempo trascorso** (dal solco esterno ai ~60% del raggio: angolo calcolato da `currentTime/duration`, **non** un'animazione fissa); **sollevamento e ritorno a riposo** a fine brano; **pausa** = sollevamento, **ripresa** = abbassamento. Vale anche per gli ascolti brevi (4 s e 12 s): la testina cade sul solco e si alza a fine ascolto.
3. **Scratch:** a inizio brano **«needle drop»** (tonfo + crepitio + breve scratch) e a fine brano **solco finale** (rumore a tic-tic, sollevamento). Suoni **m4a nuovi** resi con la pipeline `scripts/audio/*.mjs` (rumore filtrato + impulsi, deterministici): `musicaScratchIn` e `musicaScratchOut` (e, se serve, `musicaCrackle` leggerissimo sotto la musica, **spento di default**). Catalogo (`audio-catalog.ts`), `FONTI.txt`, `MANIFESTO-AUDIO.md`, `minIntervalMs`; **un solo proprietario del canale**: non deve coprire il brano né sovrapporsi alla finestra di ascolto (rispetta i 4 s/12 s e il malus del secondo ascolto).
4. **Onde sonore eleganti attorno al vinile (TV):** **anelli concentrici** (SVG, tratto sottile del colore del tema, 4–6 anelli) che **si espandono e svaniscono** in ritmo con la musica. Se la riproduzione passa da Web Audio, **`AnalyserNode`** sul canale musica (energia → ampiezza/velocità degli anelli); se il canale non è analizzabile, ritmo **fisso** attorno al tempo del brano (`bpm` se noto) o a ~1,2 s. **Solo `transform` e `opacity`**, niente filtri/blur/glow, **massimo 6 elementi animati**, in pausa quando la TV è in pausa, `prefers-reduced-motion` attivo = anelli statici sottili. **Budget frame** `framesOver50 === 0` a 720p, CPU 4× (**N-10b non deve tornare rosso**).
5. **Test:** unit sull'angolo del braccio (0%, 50%, 100% del brano, pausa, ripresa, ascolto breve); Playwright: l'angolo cambia nel tempo, ritorna a riposo a fine brano; la TV non supera il budget; i suoni sono nel catalogo e partono **una volta**.

### T-3 — Speed Rush e Arena: stato a telefono quando non si gioca più
1. **Speed Rush:** chi **ha finito la corsa prima del tempo** oggi vede un'attesa generica. Deve vedere **«CORSA TERMINATA»**, la **sua posizione** («3° su 12»), il **tempo** e i **punti**, e **aggiornarsi** quando arrivano gli altri (posizione provvisoria fino alla fine). Cerca il punto in `remote.component.html` (`@case ('SPEED_RUSH')` e stati di attesa); la posizione la calcola il server dal tempo di fine, non il telefono.
2. **Arena:** chi è **eliminato dal cerchio** deve vedere **«ELIMINATO DALL'ARENA»** (non «in attesa»), con **la posizione finale** e i punti guadagnati finora, e il tasto/risposte disabilitati. Oggi esistono `arenaEliminated()` («SEI FUORI», card con 💀) e lo stato `ELIMINATED` («SEI FUORI DALL'ARENA»): **riproduci** quando compare l'attesa al loro posto (eliminazione che arriva con la domanda aperta? riconnessione? snapshot senza flag?), trova la causa e scrivila; unifica **testo e posizione** nei due casi; **niente emoji decorative** (AGENTS.md): icona del linguaggio del gioco.
3. **Test UI:** Playwright con 4 telefoni: uno finisce prima / uno è eliminato → vede subito lo stato corretto, **anche dopo refresh** del telefono; verifica a 4/8/20 squadre.

### T-4 — Tennis: il **killer point non uccide**
Causa letta nel codice (`tennis-battle.mode.ts`, funzione che applica il punto, righe ~198–227): sul **30-40 → 40-40** il punto ritorna `40-40` con `killerPoint: false`; poi al **primo punto sul 40-40** si arriva alla riga «40 pari» che restituisce **ancora 40-40 con `killerPoint: true`** invece di assegnare il game: il game si vince solo con **un secondo punto**. Regola voluta: **sul 40-40 il punto successivo decide il game** (killer point).
1. **Fix:** appena il punteggio diventa 40-40 → `killerPoint = true` (la TV mostra «KILLER POINT»); il **primo** punto vinto con `killerPoint = true` **vince il game**. Il ramo «40 pari → killer» deve sparire.
2. **Test:** tabella completa dei punti (0/15/30/40, 40-40 raggiunto da entrambe le parti), **un solo punto** dopo il 40-40 chiude il game, la partita è al meglio dei 3 game; **controlla anche il test esistente: se asserisce il comportamento sbagliato, riscrivilo**. Controlla manuale (`manual-content.ts`) e demo (`demo-scripts.ts`): devono dire «al 40-40 decide un solo punto».
3. **Playwright** TV + 2 telefoni: sul 40-40 un solo punto chiude e mostra l'esito; il segnale «KILLER POINT» compare sul 40-40 e non prima.

### T-5 — Musica «Colonne sonore»: titolo dell'**opera**, non della canzone
Nel tema **Colonne sonore** (18 brani) la rivelazione mostra il titolo del brano; deve mostrare **il film, la serie o il cartone** (e il brano come riga secondaria).
1. **Dati:** aggiungi un campo `work` (es. «Dirty Dancing») e `workKind` (`film`/`serie`/`cartone`) ai brani del tema in `music-themes.json`; per gli altri temi il campo è **vuoto** e nulla cambia. **Tabella proposta (da verificare uno per uno; se un abbinamento non è certo, l'AI lo segnala e non lo scrive):**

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
| Axel F | Beverly Hills Cop – Un piedipiatti a Beverly Hills (film) |
| Let It Go | Frozen – Il regno di ghiaccio (film) |
| Flashdance… What a Feeling | Flashdance (film) |
| Footloose | Footloose (film) |
| Game of Thrones Theme | Il Trono di Spade (serie) |
| You've Got a Friend in Me | Toy Story (film) |
| Ghostbusters | Ghostbusters – Acchiappafantasmi (film) |
| Eye of the Tiger | Rocky III (film) |
| I'll Be There for You | Friends (serie) |
| I Will Always Love You | The Bodyguard (film) |
2. **Domanda e rivelazione:** nel tema Colonne sonore la domanda diventa «**Da quale film, serie o cartone?**» e la **soluzione** è l'opera (in TV grande, con la canzone e l'artista più piccoli sotto); il **telefono** non riceve l'opera prima della fine (stesso controllo `cleanValue` sulle soluzioni). Mantieni **punteggi, tempi e mix hit/medio/difficile** invariati.
3. **Banca:** le 18 voci devono avere un'opera **non ambigua**; se due brani portano alla stessa opera nello stesso round, non estrarli insieme.
4. **Test:** unit sulla scelta del titolo da mostrare (tema Colonne sonore → opera; altri temi → titolo brano); Playwright su un round del tema; `audit-banche --ci` e `check:karaoke` come da B3.

### T-6 — **Rumore da slot machine** sui rulli di categorie e temi (priorità alta)
Il rullo c'è (`rollSlot` in `features/tv/game.component.ts`, ~righe 1607–1640: nomi che scorrono per `durationMs`, poi si ferma) ma **è muto** o riusa suoni non adatti. Si vuole il rumore da slot **su ogni rullo**: **categorie del Quiz**, **temi della Musica** (estrazione del tema a ogni round), e **ovunque** compaia lo stesso effetto (verifica Cavallo, Azzardo, Ultima spiaggia).
1. **Mappa dei rulli:** elenca nel registro **tutti i punti** dove compaiono rulli o estrazioni (file e riga) e se oggi hanno un suono.
2. **Suoni nuovi (m4a, pipeline `scripts/audio/*.mjs`, deterministici):** `slotSpin` (loop breve o serie di **tick** il cui ritmo **segue il rullo**: veloce all'inizio, rallenta), `slotStop` (**clack** meccanico quando il nastro si ferma), `slotWin` (breve jingle sulla scelta; ≠ dal suono dei bonus). Catalogo, `FONTI.txt`, `MANIFESTO-AUDIO.md`, `minIntervalMs`; il rullo **deve far partire un tick per ogni cambio di nome** (con tetto per non saturare), **fermarsi con lo stop**, **tacere in pausa** e **riprendere** correttamente.
3. **Sincronia:** il suono parte **con l'animazione**, non prima, e finisce **con lo stop**: se il rullo dura `durationMs`, la coda dei tick si allunga fino a lì (anche con 5 s). Con più categorie/temi lo stesso schema.
4. **Un solo proprietario del canale** (regole dell'audio manager), **nessuna sovrapposizione** con ingresso del round/musica; `?audiodebug=1` mostra gli eventi.
5. **Test:** unit sul **numero di tick** (≈ uno per nome, con tetto), uno **stop** a fine rullo, **pausa/ripresa**; **Playwright** con `audiodebug`: il rullo delle categorie del Quiz **e** quello dei temi Musica emettono i tre eventi nell'ordine giusto, **a 4 e 20 squadre**; **budget frame** invariato (N-10b).

---

## E. Ordine di lavoro

1. **§A2** (igiene) e **§C1** (check Caccia, tabella con numeri). 2. **T-4** (Tennis, bug di regola: piccolo e visibile). 3. **T-3** (Speed Rush e Arena a telefono). 4. **T-6** (slot, importantissimo) + **T-5** (Colonne sonore). 5. **T-2** (vinile). 6. **T-1** (temi e gradienti; **solo dopo B7**). 7. **C-6** (telefono pixel art) → mi mandi **3 immagini di tileset** e **ti fermi**; poi **C-7** (TV). 8. N-52/N-53/N-55, N-09, N-36. 9. Prova in sala → tag (B9) → rename.
Un gruppo iniziato **si chiude** prima del successivo; se manca il tempo, dimmi dove sei arrivato. Rilancia la **suite Playwright piena** a fine giro e riporta l'esito; **il budget frame resta rosso/verde** come da N-10b.

**A fine lavoro:** STATUS datato, tabella voce → commit → test, elenco di ciò che non è chiuso e perché, comando del tag **non eseguito**.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi docs/fix/RIEPILOGO-TOTALE-2026-12-02-v7.md (copialo lì; sposta il v6 in docs/archive), docs/STATUS-2026-11-30.md, docs/ROADMAP-SECONDA-SERATA.md, docs/CACCIA-C5-RIFINITURE.md e docs/SPEC-CACCIA-AL-TESORO-SU-MAIN.md. Regole: un fix = un commit con test, fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx], causa nel registro (3 righe prima di ogni voce: stato attuale con file e valori, cosa cambia, test), NESSUN tag, niente fix collaterali, Playwright vero a 4/8/10/14/20 squadre, budget frame TV framesOver50 === 0, non riscrivere la storia di main. Attendi le mie scelte B1, B2, B3, B7, B8, B9: non cambiare quelle regole prima.
Ordine: (1) §A2 igiene (STATUS-2026-12-02, proposta versione 3.3.0 senza tag, stato della CI e del test:sim, e il nodo ODbL: data/caccia/palata/palata.osm e rilievo.json sono nel repo pubblico: NON rimuoverli, presentami le due opzioni) e §C1: tabella con numeri dei nove controlli sulla Caccia. (2) T-4 Tennis: sul 40-40 il killer point deve decidere con UN solo punto; oggi serve il secondo (tennis-battle.mode.ts ~198-227: il ramo "40 pari" restituisce ancora killerPoint true invece di assegnare il game); riscrivi il test se asserisce il comportamento sbagliato, allinea manuale e demo. (3) T-3: Speed Rush a telefono "CORSA TERMINATA" con posizione e punti, Arena "ELIMINATO DALL'ARENA" con posizione, causa dell'attesa generica scritta nel registro, test UI anche dopo refresh. (4) T-6 slot: tick per ogni cambio di nome, stop, win, sul rullo delle categorie del Quiz e sul rullo dei temi Musica (e dove altro compare), mappa di tutti i rulli, m4a nuovi con la pipeline audio, pausa/ripresa, un solo proprietario del canale, test con audiodebug. T-5 Colonne sonore: campo work/workKind per i 18 brani (verifica ogni abbinamento, segnala i dubbi), domanda "Da quale film, serie o cartone?", opera in grande in TV, mai sul telefono prima della fine. (5) T-2 vinile: solchi in SVG, rotazione a 33 giri, braccio che si abbassa, avanza in proporzione a currentTime/duration e torna a riposo, scratch in ingresso e in uscita (m4a nuovi), anelli sonori SVG attorno al disco con AnalyserNode o ritmo fisso, solo transform/opacity, max 6 elementi, nessun glow; N-10b non deve tornare rosso. (6) T-1 temi: solo dopo la mia risposta a B7: 7 toni e 3 gradienti per tema, eccezione scritta in DESIGN.md, AGENTS.md e IMPECCABLE.md, contrasto AA testato nei 8 temi, applicati a tutto l'applicativo e alla Caccia; assorbe N-54; sostituisci il gradient-text in leaderboard-detailed. (7) C-6: telefono Caccia in vero pixel art (griglia semantica a tessere, autotiling a bitmask, tileset originale o Kenney Tiny Town CC0 ricolorato, HUD stretto, personaggio 32x32 con ombra e 4 frame, campo >= 80% dell'altezza, maschera = tessere): mandami 3 immagini di prova del tileset e FERMATI. C-7 TV (rilievo con hillshade e curve quotate, vegetazione per classi, concorrenti >= 28 px con anello, targhetta e forma+numero, X bianca con bordo, etichette senza collisioni) solo dopo il mio OK alla C-6. (8) N-09 banner Karaoke, N-36 Cavallo, N-52, N-53 (ferma alla demo Quiz), N-55. A fine lavoro: suite Playwright piena, STATUS datato, tabella N-xx/T-xx/C-xx -> stato -> commit -> test, elenco di ciò che non è chiuso, comando del tag pronto ma NON eseguito.
```
