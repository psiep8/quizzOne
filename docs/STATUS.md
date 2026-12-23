# quizzOne — stato corrente

> **Versione di gioco 4.1.0 — 20 dicembre 2026.** Stato dopo la manutenzione
> totale del 16 dicembre 2026 (ramo `manutenzione/4.0.5`, tag `v4.0.5`), il
> rilascio di sicurezza 4.0.6, il rilascio 4.0.7 (ripresa completa dei bonus
> sul server, tag `v4.0.7`) del 17 dicembre 2026, il rilascio 4.0.8 (Caccia
> in verticale) del 18 dicembre 2026 e il rilascio 4.1.0 (correzioni serata,
> audio TV e banche domande) del 20 dicembre 2026. Il registro storico
> delle prove è in [`archivio/REGISTRO-PROVE.md`](archivio/REGISTRO-PROVE.md) e
> [`archivio/fix/REGISTRO-V10.md`](archivio/fix/REGISTRO-V10.md).

## Pronto e verificato

- **Rilascio 4.1.0 — correzioni serata, audio TV e banche domande (20/12).**
  Chiusi i 15 compiti di `docs/fix/INDICE.md`: PP-01 (tempi server rinnovati
  a ogni manche per Ruota e Time Buzzer), PP-04 (Azzardo con 12 fiche
  obbligatorie e invio automatico), PP-03 (Azzardo musicale con avvio
  automatico e copertina), PP-02 (Karaoke con stop a metà clip e sync
  verificata), PP-05 (categorie Musica coerenti), PP-06 (stessi controlli su
  tutti i giochi a più manche e audio TV), PP-07 (pannello PRIMA DELLA SERATA
  e controllo media unificato), PP-08 (TV con audio sempre attivo anche con la
  regia davanti, Launcher con Chrome/Edge in finestra app e banner audio in
  regia); NF-01 (lettura Quiz prima del timer), NF-02 (Musica con reveal 16 s,
  fade-out, respiro e fade-in), NF-03 (Speed Rush con classifica per
  arrivo/progresso e conto alla rovescia), NF-04 (Tennis con difficoltà
  ripartita a ogni game), NF-05 (Arena con salti vicino al centro), NF-06
  (Indovina chi con reveal sempre e foto nitida), NF-07 (banche senza
  doppioni né domande collegate). Versione portata a 4.1.0 in tutti i file
  controllati da `check:versione`; manuali, schede, galleria, PUNTEGGI, TEMPI,
  sito, tabella Azzardo e PDF rigenerati. Verifica finale 20/12: `npm test`
  verde (frontend 1478 passati/2 saltati), backend 457 test (0 falliti,
  1 saltato), `test:sim` 107/107, `caccia:test` 9/9, `audit:banche --ci` OK,
  `build:prod` OK, `kit:pacchetto`/`kit:manifest` 4.1.0 (623 file, hash ok),
  tutti i `check:*` verdi (`volti-render` Chromium 249/249; WebKit non
  installato) ed E2E mirati verdi per Quiz, Musica, Speed Rush, Tennis in
  gioco, Arena, Indovina chi, Ruota, Time Buzzer, Azzardo e Karaoke. Dettagli
  per ID in `CHANGELOG.md` e `docs/fix/note/`; misure e verifiche manuali in
  `docs/fix/DA-ASCOLTARE.md`.
- **Pubblicazione 4.1.0 in produzione (20/12).** Sito, kit e Launcher
  pubblicati in produzione: kit 4.1.0 su R2 nella release immutabile
  `releases/4.1.0-be6becc53336b609` (623 file, 468.210.017 byte; 625 oggetti
  compresi i due manifest, `manifest.json` corrente per ultimo), deploy del
  sito su Cloudflare Pages, Launcher Windows x64 4.1.0
  `quizzone-launcher-4.1.0-win-x64.zip` (Electron 45.8.1, 153.963.277 byte,
  sha256
  `d21f4f34585096c74a8a4cd6308e2ce5a9640a951e03266bbf745eeee13ff381`)
  caricato in R2 `launcher/…` e registrato in KV `launcher` con percorso, byte
  e sha256. Verifiche: `/`, `/privacy`, `/giochi`, `/guida` rispondono 200 e
  sono uguali ai file locali (privacy «versione 4.1.0»); manifest R2 corrente
  uguale al manifest di release (versione 4.1.0); jar scaricato da R2 con lo
  sha256 del manifest; zip del Launcher scaricato da R2 con lo stesso sha256;
  `app.asar` versione 4.1.0.
- **Aggiornamento karaoke in produzione (23/12).** Ricompilati jar e kit 4.1.0 con
  le 64 manche karaoke complete, 64 `syncVerified` e 414 copertine; pubblicata
  la release immutabile `releases/4.1.0-01ce3f088bd2123a` (743 file,
  483.160.399 byte; 745 oggetti compresi i due manifest, `manifest.json`
  corrente per ultimo) e rifatto il deploy di Pages. Verificati su R2 il jar
  (sha256 identico al manifest) e il manifest corrente, e 200 su `/`,
  `/giochi`, `/guida`, `/privacy`, `/kit`, `/api/health`. I file del PDF
  presentatore sono già aggiornati con il copione dei 13 giochi e dei 5 bonus.
- **Fix runtime e selezione piattaforma (23/12).** La diagnostica del Launcher
  Windows mostrava `UnixFileSystem.initIDs`: il kit distribuito conteneva il
  runtime Java Linux creato nell'ambiente WSL. Ricostruito il kit con runtime
  Java 25 e `cloudflared` Windows x64; verificati `java.exe`/`cloudflared.exe`
  PE x64 e assenza di librerie Linux `.so`. Nuova release
  `4.1.0-083131a23a6b9187` (794 file, 470.436.797 byte). Il sito identifica OS
  e CPU; pagina e Launcher inviano entrambi OS+architettura alle API, che
  selezionano una release immutabile per target. Creato anche il kit Windows
  ARM64 con Java 25 Microsoft e `cloudflared` 2026.12.0 compilato dal tag
  ufficiale: PE ARM64, avvio nativo del runtime e del tunnel verificati.
  Release `4.1.0-162d24fae327a4f2` (747 file, 448.299.603 byte), registrata
  in KV `kit-platforms` insieme alla release x64. Mac e Linux non ricevono un
  pacchetto Windows finché non vengono pubblicati i rispettivi artefatti.
  Ricostruiti e pubblicati i Launcher Windows x64 e ARM64 4.1.0. x64:
  (`launcher/quizzone-launcher-4.1.0-win-x64-platform-20261223.zip`, 153.963.399
  byte, sha256 `df607f5fdfd8fc949d1d3bcdc4ce8c9211dc90f285e16353c837c072e0aa5de6`),
  ARM64: `launcher/quizzone-launcher-4.1.0-win-arm64.zip` (151.575.017 byte,
  sha256 `73817bce0a791319f50c16663870efd1ef5acf91d54cf1e46d819f25c0f4665a`).
  Registrati in KV e riscaricati da R2 con hash uguale. Test mirati sito,
  Launcher e packaging verdi; `check:docs`, `check:versione` e `git diff --check`
  ok.
- **Rilascio 4.0.7 — ripresa completa dei bonus sul server (17/12).** La sessione del bonus
  dell'atto vive sul server (`bonus-session`): tipo, atto, stato della scena
  (fase, tempi, carte, domande, punto della clip), punti già maturati, pausa e
  revisione del servizio, non dell'orologio del client. `POST
  /games/{id}/bonus-state` accetta lo stato completo e rifiuta una revisione
  vecchia con 409; avvio, checkpoint, pausa e chiusura condividono una
  revisione unica per partita, quindi checkpoint e chiusure in ritardo di un
  bonus vecchio restano bloccati anche cambiando atto/tipo o dopo un riavvio
  dello stesso atto e tipo; la chiusura è atomica e i telefoni e la lobby non
  ricevono la sessione in `/sync`. La TV salva e riprende Karaoke, Sette e
  Mezzo, Cavallo e Casino dallo stato completo (Karaoke riparte dalla clip;
  Casino non ripaga il reveal né rigira la finale; Karaoke, Casino e Cavallo
  chiudono la finale col tempo rimasto anche dopo un refresh in pausa; Caccia
  riprende dal server anche in pausa e in `FINE`, senza ripagare i punti).
  Test: `BonusSessionTest` (backend), test di ripresa e pausa delle finali e
  TV; suite backend 396 test (1 saltato), `test:frontend` 1371 passati e 2
  saltati, `check:docs` ok.
- **Correzioni 4.0.7 dopo il giro E2E (18/12).** La TV salva ancora il vecchio
  checkpoint (Sette e Mezzo o `BONUS_<tipo>`) per un bonus avviato fuori
  scaletta, senza atto; un `START_VOTING` Arena ripetuto dello stesso round
  non riapre la domanda a chi è già eliminato; `/sync` manda a telefono e
  lobby la vista ridotta del checkpoint Arena (squadre con nome, eliminato e
  punti, ordine di uscita), senza domande né risposte, così l'esito Arena
  resta dopo un refresh. Test: `game.component.spec.ts`,
  `remote.component.spec.ts` (T-3), `BonusSessionTest` (4/4). Verifica:
  `npm run e2e:full` verde (150 passati, 1 saltato — T-11 di
  `musica-11-temi` —, 0 falliti, exit 0; frame 4/4, fase tranquilla e tre
  shard verdi).
- **Rilascio 4.0.8 — Caccia in verticale (18/12).** Il telefono usa tutto lo schermo con una
  vista verticale vera: canvas da 240 px logici (45 m di larghezza) e alto
  quanto il campo, così la mappa non si stira; HUD in cima, joystick nella
  fascia sotto (centrato sotto il dito), niente bussola né riquadro AIUTO; in
  orizzontale il layout resta quello precedente. Il caldo/freddo è sulla
  targhetta col nome della squadra, sopra il personaggio: sfondo ghiaccio,
  freddo, tiepido, caldo o qui e battito cardiaco che accelera e si fa più
  marcato quando il tesoro è vicino. Rigenerate le foto
  `docs/screens/manuale/caccia-telefono.png` e `caccia-tv.png`,
  `docs/screens/partita/caccia-telefono-390x844.png` e
  `caccia-tv-1280x720.png`, e i PDF `manuale-serata.pdf` e
  `manuale-serata-bn.pdf`.   Aggiornati manuale (HTML, schede,
  `MANUALE-TELEFONO.md`, manuale in app), copione
  `PRESENTAZIONE-QUIZZONE.md`, guida `PRESENTATORE.md` e scheda Caccia del
  sito (`giochi.json`, `giochi.html`, immagini jpg/webp). Test: unitari Caccia
  56/56 (vista verticale 45×75 m e banda della targhetta); C-4 e C-4b 2/2 con
  canvas verticale, joystick sotto la mappa, nessuna bussola né AIUTO e
  targhetta del nome presente; FF-11 5 formati (390×844, 360×640, 320×568,
  412×915, 844×390); FF-12 4 telefoni, 30 s di joystick (98,5–98,7%, 0
  correzioni); D2 TV a 720p 613 frame, max 33 ms, 0 oltre 50 ms; foto manuale
  e partita verdi (partita 390×844); `check:manuali`, `check:docs` e
  `docs:pdf:check` ok. Commit `ef830087` per il fix iniziale; commit di
  release 4.0.8 su `main`, senza push.
- **Sicurezza 4.0.6 (17/12)**: **MT-B19** — la TV senza regia resta in sola
  lettura (`tv-state`, `bonus-state`, `caccia/scoreboard`, `sette-mezzo-state`
  e azioni STOMP TV richiedono la regia; `ADMIN` resta autorizzato sulla
  classifica Caccia). **MT-B18** — rate limit in memoria su REST (429 +
  `Retry-After`), messaggi/aperture STOMP e massimo 8 socket per token, con
  chiusura tracciata per `sessionId`; configurabile in `game.rate-limit`.
  Verifiche: suite backend completa verde, `e2e:smoke` 10 passati + 2 saltati
  + `M-03b` 1/1 al rilancio, `mirati.spec.ts` 2/2, probe live 403/429;
  dettagli in [`CHANGELOG.md`](../CHANGELOG.md) e
  [`manutenzione/BACKLOG.md`](manutenzione/BACKLOG.md).
- **MT-B27 — allocatore ID sicuro su H2 (17/12).** Nuovo generatore
  `@SafeId`/`SafeIdGenerator` sulla tabella `id_allocator`, aggiornata nella
  stessa transazione dell'inserimento, e `IdAllocatorSync` per i database
  esistenti: una nuova partita non dà più 500 dopo un crash del backend. Test:
  `IdAllocatorRestartTest` (creazione nuova partita dopo il riavvio); suite
  backend 393 test, 0 falliti, 1 saltato.
- **MT-B20 — dipendenze aggiornate (17/12).** Electron `45.8.1` e Pillow
  `13.0.0` non hanno più avvisi OSV diretti. Verifiche: Launcher 53/53, guscio
  Electron headless 1/1, kit 21 passati + 1 saltato (symlink su Windows),
  `check:kit` ok, Caccia 9/9 e generatore personaggi con Pillow 13. Restano
  13 avvisi `npm audit` di sviluppo in `electron-builder` (0 in produzione).
- **Gioco**: 40 round in 5 atti da 8, 13 modalità, 5 bonus (Karaoke, Sette e
  Mezzo, Caccia al tesoro, Cavallo, Casino · 7 manche). Scaletta in
  `apps/frontend/src/app/shared/schedule.ts`.
- **Regole e testi allineati al codice**: Arena solo ±10 per risposta (nessun
  piazzamento), Tennis +300/−200 (chi riposa resta a 0), Ruota 2×60 s,
  Biglie +500/−400 per gara, Sette e Mezzo +500/+1000. Manuali, demo, README,
  PUNTEGGI, TEMPI, DESCRIZIONE e presentatore sono stati corretti e rigenerati.
- **Banche**: 1143 domande Quiz/Arena/Tennis/Cavallo, 360 domande Azzardo,
  60 argomenti Bomba con 110 affermazioni di riserva, 222 eventi Timeline,
  249 persone Celebrità (248 con quattro indizi), 386 brani Musica in 11 temi,
  64 canzoni karaoke.
- **Audio**: 59 effetti e 21 loop in `apps/frontend/public/assets/audio`
  (23,04 MB totali, 21,95 MB di loop), tutti in `.m4a`; crediti in
  `docs/CREDITI-AUDIO.md`.
- **Contenuti (presenti nelle release Windows x64 e ARM64 pubblicate)**:
  421 clip musicali/karaoke, 249 foto, 414 copertine, 64 testi karaoke,
  mappa Palata e 16 sprite personaggio, presenti e verificati.
- **Sito e distribuzione**: sito pubblico su `https://quizzone.party`,
  release R2 Windows x64 `4.1.0-06ff0699dbac7f92` (674 file, 457.687.731
  byte) e ARM64 `4.1.0-e2586397d2fc9cba` (627 file, 435.550.537 byte),
  selezionate dal sito per OS e processore e con l'etichetta regia corretta;
  Launcher Windows x64 e ARM64 4.1.0 (zip in R2 e riferimenti in KV
  `launcher`); core con `cloudflared` 2026.12.0; invio e-mail Resend e
  Turnstile provati il 7 dicembre 2026.
- **Launcher 4.0.8 (18/12).** Versione del Launcher allineata a quella di
  gioco in `package.json`, lock, `main.mjs`, `cli.mjs` e `diagnostica.mjs`,
  ora controllata anche da `check:versione` (16 file). La barra di avanzamento
  del download mostra i MB reali dell'intero pacchetto (ricevuti / totali /
  mancanti) e cresce in modo continuo anche con più pacchetti. Passa al server
  anche `quizzone.caccia.assets-root` (`assets/treasure-hunt` del frontend),
  così la Caccia parte anche nel kit. Nuova build Windows x64
  `quizzone-launcher-4.0.8-win-x64.zip` (Electron 45.8.1, 153.961.765 byte,
  sha256 `fa1ea800…`), caricata in R2 `launcher/…` e registrata in KV
  `launcher` con percorso, byte e sha256. `conFrontendLocale` protegge la
  copia locale del frontend solo se ha tutti i file del manifest
  (`frontendCompleto()` in `kitfiles.mjs`), così un download interrotto non
  torna al posto di quello completo. Verifiche: Launcher 56/56, guscio
  Electron headless 1/1, `check:versione` ok, sha256 uguale dopo il nuovo
  scaricamento da R2. Commit `90ad1f3e`.
- **Rotte frontend e kit 4.0.8 (19/12).** `SpaForwardController` inoltra a
  `index.html` tutte le rotte Angular (Caccia, Caccia play/prova, selfie,
  poster, audio, crediti, sette-e-mezzo, demo, attesa-demo, diplomi) e
  `SessionAuthenticationFilter` le apre in GET senza sessione. Test:
  `SpaForwardControllerTest`, `SessionAuthenticationFilterTest` (9/9),
  `EndpointSecurityMatrixTest`; 11/11 sui test toccati. Jar ricompilato
  (418.500.883 byte) e kit ricreato (704 file, 761.296.961 byte) nella release
  R2 `4.0.8-d78e61b85ef3d53b`, manifest aggiornato per ultimo.
- **Documenti**: un solo documento vivo per argomento; il resto è in
  [`docs/archivio/`](archivio/). Manuali (32+32 pagine), PDF, schede, galleria,
  tabelle punteggi e tempi rigenerati e verificati.
- **Manutenzione 4.0.5**: aggiunti `contenuti:genera`, `contenuti:verifica`,
  `check:volti-render` (249/249 volti in Chromium e WebKit), `STATUS`,
  `PRODUZIONE-PUB`, `RISOLUZIONE-PROBLEMI`, `GENERAZIONE-CONTENUTI`,
  `MANUTENZIONE` e i documenti `manutenzione/`. Corretti: clip Karaoke
  mancante (salta la manche), precarico foto di Indovina chi, timer Azzardo
  dopo refresh (nessun secondo regalato), `ARENA` in `game-timings`, script di
  generazione contenuti. Rifinitura del 16/12: budget frame di Indovina chi a
  **0 frame oltre 50 ms** dopo il montaggio (massimo 17 ms, `cls=0`, `shift=0`)
  con loop-window veloce, cache `SafeUrl` e precarico foto differito; `FF-12`
  stabile nel gruppo Caccia (gruppo 7/7, 0 correzioni `speed`) con tempo minimo
  di 0,1 s fra frame in `CacciaService`; `/games/active?current=` per non far
  saltare la TV a una partita nuova durante il refresh (Azzardo 2/2).
  Verifiche: `test:frontend` 1336 passati e 2 saltati, `test:backend` 324
  test (1 saltato), E2E Karaoke/Musica (11/11 temi)/Caccia (7/7, FF-12
  stabile)/N-10 Indovina chi/refresh Azzardo (2/2) verdi; dettagli in
  [`manutenzione/`](manutenzione/).
- **Manutenzione totale 16/12 (fasi 1–7)**: strumenti e baseline (knip, ESLint,
  stylelint, PMD/SpotBugs, ArchUnit, gitleaks, OSV, Semgrep, axe-core); serata
  simulata 40 round/20 telefoni, `stress:ws` 20×3, `restart-check`, test a
  proprietà su 1000 partite, ripetizioni 0; correzioni di sicurezza (upload
  foto di squadra, `/photos/{team}/path`, topic `/responses`, chiave Pexels,
  CSP/Referrer-Policy) con probe locale 64/64 e test di regressione; pulizia
  codice morto e dipendenze (`QuestionGeneratorService`, componenti orfani,
  PWA/SockJS, madge); accessibilità axe (corretti ruolo della badge, zoom,
  etichetta Natale; restano contrasti in MT-B28); backup/ripristino provati e
  `backup-db.mjs` esteso ai profili; spegnimento ordinato configurato.
  Verifiche finali: `test:frontend` 1336 passati/2 saltati, `test:backend` 332
  (1 saltato), `test:sim` 91/91, `build:prod` e `build:backend` verdi, probe
  sicurezza 64/64 sul jar finale, `e2e:frame` 4/4, `e2e:smoke` 10 passati +
  `M-03b` ripetuto verde da solo (1/1), tutti i `check:*` verdi. Dettagli in
  [`manutenzione/`](manutenzione/) (`REPORT-FLUSSI.md`, `REPORT-SICUREZZA.md`,
  `REPORT-CODICE-MORTO.md`, `REPORT-ESTETICA.md`, `REPORT-STABILITA.md`).

## Da provare in sala (non verificabile in automatico)

- Ingresso e rientro su iPhone/Safari e Android/Chrome reali, blocco schermo,
  cambio app, Wi-Fi spento e riacceso.
- Time Buzzer, Arena (cerchio, movimento, inattività), Speed Rush con rete di sicurezza 150 s e conto alla rovescia 20 s,
  Tennis con linee del campo, Bomba con esplosione immediata, vibrazione e
  suono sui telefoni, pausa di lettura e 3-2-1, respiro/bolle con `?perf=1`,
  ingressi a sorpresa dei bonus, fiche dell'Azzardo.
- Cavallo di battaglia (non aveva funzionato nella prima serata).
- Prova d'ascolto dei loop e degli effetti a volume vero (elenco breve in
  [`manutenzione/round-loop.md`](manutenzione/round-loop.md)); sblocco audio
  su iPhone reale al primo tocco (verificato solo nel codice e nei test).
- Montaggio iniziale della scena Indovina chi con CPU lenta: il budget frame
  dopo il montaggio è 0 frame oltre 50 ms, ma il montaggio della scena resta
  da provare in sala (MT-B17, comune alla shell TV).
- Prova su un PC Windows x64 fisico del Launcher con TV e secondo schermo
  (PP-08: regia in primo piano per 3 round, banner **Audio TV: ATTIVO**).
- Ascolto a mano e approvazione della lista in
  [`fix/DA-ASCOLTARE.md`](fix/DA-ASCOLTARE.md) (Karaoke PP-02 con 5 brani
  verificati e 59 esclusi, Musica/Azzardo/Karaoke PP-03/PP-06, audio TV PP-08).
- Prova da un telefono fisico in 4G con tunnel reale e serata completa con
  20 telefoni.
- Firma e notarizzazione dei binari (procedura in
  [`archivio/FIRMA-RILASCIO.md`](archivio/FIRMA-RILASCIO.md)).

## Limiti noti

- La TV possiede parte dello stato di scena: alcuni timer dichiarati dal client
  non sono interamente verificabili dal server; i punteggi critici sono validati
  dal server dove previsto.
- Il rate limit REST/STOMP è in memoria per processo e si azzera a un
  riavvio; manca il recupero assistito del nome, un partecipante può prenotare
  per primo il nickname di un'altra squadra e le sessioni non vengono revocate
  cambiando `CONTROL_SECRET`.
- La dashboard del bar (P-1) resta una specifica non implementata.
- Il Launcher non è firmato né notarizzato: Windows mostrerà l'avviso
  SmartScreen.
- La prova multi-dispositivo in rete reale resta manuale.
- Problemi noti non bloccanti in [`manutenzione/BACKLOG.md`](manutenzione/BACKLOG.md):
  tre loop non mappati (MT-B01), silenzi iniziali (MT-B02/MT-B03), 15 POI
  della Palata da confermare sul campo (MT-B07), montaggio iniziale della scena
  TV sotto CPU 4× (MT-B17), checkpoint 409 TV (MT-B14), 3 avvisi OSV
  `css-what` in `scripts/stickers`, contrasto axe nel tema ACIDO (MT-B28),
  demo TV fuori dal 5% di area sicura (MT-B30), radius/bounce legacy (MT-B31).
  Rate limit REST/STOMP (MT-B18), checkpoint TV riservati alla regia (MT-B19),
  dipendenze Electron/Pillow (MT-B20) e allocatore ID sicuro su H2 (MT-B27)
  corretti il 17/12.
- Limiti della manutenzione: soak da 3 ore non completato (solo soak breve);
  ZAP e build Docker non eseguiti perché il daemon Docker non è attivo;
  FindSecBugs non caricato via CLI; `e2e:full` non rieseguito per intero in
  questa sessione (restano verdi gli E2E di area e i test automatici);
  rotazione della vecchia chiave Pexels a cura del proprietario se reale.

## Riferimenti

- [`README.md`](../README.md) — panoramica, giochi, tecnologia.
- [`GENERAZIONE-CONTENUTI.md`](GENERAZIONE-CONTENUTI.md) — come rigenerare i
  contenuti.
- [`MANUTENZIONE.md`](MANUTENZIONE.md) — ordine dei comandi e gestione dei rossi.
- [`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md) — sito, kit, VPS, tunnel, 4G.
- [`RISOLUZIONE-PROBLEMI.md`](RISOLUZIONE-PROBLEMI.md) — problemi comuni.
- [`manutenzione/`](manutenzione/) — baseline, progresso, backlog, audit
  contenuti e verifiche dei round.
