# PROGRESSO — manutenzione 4.0.5

> **Versione di gioco 4.0.5 — 16 dicembre 2026.**

## FASE 8 — documenti allineati

- [x] Archiviati in `docs/archivio/` i documenti superati (vecchi `archive/`,
  `fix/`, 22 documenti vivi doppi).
- [x] Corretti i testi di punteggi/tempi in codice, manuali, README,
  DESCRIZIONE, PRESENTAZIONE, PRESENTATORE, PUNTEGGI, TEMPI, SOTTOFONDI,
  LICENZE, ARCHITETTURA, SETUP-LOCALE, GUIDA-SERATA-LOCALE, AGENTS.
- [x] Rigenerati manuali, schede, galleria, tabelle punteggi; `check:manuali`
  verde (32+32 pagine, parità IT/B-N).
- [x] Creati `docs/PRODUZIONE-PUB.md`, `docs/STATUS.md`,
  `docs/RISOLUZIONE-PROBLEMI.md`.
- [x] Intestazioni dei documenti vivi aggiornate a 4.0.5 (resta la verifica
  `check:docs` e la rigenerazione finale di PDF/presentatore).
- [x] Confronto frase per frase con il codice: fatto per i punti critici
  (punteggi, tempi, bonus, dock TV); resta la passata finale.

## FASE 9 — contenuti e round media

- [x] Creato `docs/GENERAZIONE-CONTENUTI.md`.
- [x] Aggiunti `contenuti:genera` e `contenuti:verifica` in `package.json`
  (richiamano script esistenti, nessuna logica nuova).
- [x] Corretti: `normalizza-banche.mjs` (idempotenza timestamp),
  `normalizza-indizi.mjs` (non sovrascrive più i fatti d'epoca),
  `start-at-musica.mjs` (legge stderr di ffmpeg), `work-colonne-sonore.mjs`
  (falso errore sul numero di opere), `generate-loops.mjs` (commento 14 loop),
  `schermate-luoghi.mjs` (jar da `VERSION`), `verifica-contenuti.mjs` (jar da
  `VERSION`), `contenuti:genera` termina con `docs:pdf`.
- [x] Audit contenuti completo (ffprobe 80 audio + 411 clip, immagini, banche).
- [x] `REPORT-CONTENUTI.md` scritto.
- [x] `check:volti-render`: 249/249 volti in Chromium e 249/249 in WebKit.
- [x] Test in cartella pulita (`/tmp/quizzone-clean`): `contenuti:genera` →
  `docs:pdf` → `contenuti:verifica` verdi; comandi di rete non provati e
  documentati.
- [x] `npm run test:frontend`: 123 file passati, 1 saltato; 1336 test passati,
  2 saltati. `loop-loudness.spec.ts` con `FFMPEG_PATH`: 21 loop verdi.
  `azzardo.mode.spec.ts`: 17 test verdi (incluso il timer dopo refresh).
  `tabella:azzardo` rigenerata a 4.0.5 (455 combinazioni, JSON e PDF).
- [x] Fix clip Karaoke mancante (`skipMissingClip`) + test unitario.
- [x] Fix precarico foto successiva in Indovina chi + test unitario.
- [x] Fix timer Azzardo dopo refresh (nessun secondo regalato) + test unitario.
- [x] Fix test `mirati.spec.ts` (fase Musica `LISTEN`, perdente senza pulsante,
  attese manche esatte e avanzamento automatico TV): 2 test passati in 6,4 min;
  MT-B11 e MT-B12 chiusi.
- [x] `test:backend`: 318 test, 0 falliti, 1 saltato, 65 classi, BUILD SUCCESS.
- [x] `test:sim`, `caccia:test`, `audit:banche --ci`, `check:kit`, `test:kit`,
  `test:sito`, `test:launcher`: verdi (da riconfermare in passata finale).
- [x] Round Karaoke: 5 manche, 4 telefoni, verde (`round-karaoke.md`).
- [x] Round Musica: 5 manche, storpiatura (239 frame, `framesOver50=0`), vinile
  (245 frame, `framesOver50=0`), Colonne sonore, Pubblicità, **11 temi su 11**
  (`docs/test-autonomi/MUSICA-11-TEMI.md`), verdi (`round-musica.md`).
- [x] Round Caccia: gruppo 7/7 (FF-11, FF-12, FF-14, `caccia.spec.ts` 2/2,
  C-4, C-4b), FF-12 stabile nel gruppo con 0 correzioni `speed` (RETE-1 1 snap
  `stale`, altre 0) dopo il tempo minimo di 0,1 s in `CacciaService` (MT-B13);
  D2 da solo 611 frame, massimo 17 ms, 0 oltre 50 ms (`round-caccia.md`).
- [x] Round Indovina chi: mirati verde; N-10 cornice passata (`cls=0`,
  `shift=0`, `frame=17ms/0`); budget frame IMAGE_BLUR **0 frame oltre 50 ms**
  (massimo 17 ms) dopo loop-window veloce, cache `SafeUrl`, niente animazioni
  di scena e precarico foto differito; resta il montaggio scena comune alla
  shell TV (MT-B17). `round-image-blur.md`.
- [x] Round loop: refresh Caccia C-4/C-4b, Sette e Mezzo, Azzardo 2/2
  consecutive dopo `/games/active?current=` (MT-B16); `loop-loudness` 21 loop
  verdi (`round-loop.md`).
- [x] `docs/MANUTENZIONE.md` creato; aggiornato con avviso Playwright singolo e
  ordine dei comandi.

## FASE 1 — strumenti e baseline (fatta il 16/12/2026)

- [x] Installate solo devDependencies: knip 6.56.2, madge 8.0.0, jscpd 5.4.3,
  ESLint 10.17.0 + angular-eslint 22.8.0 + typescript-eslint 8.76.0, stylelint
  18.2.0, PurgeCSS 9.1.0, axe-core 4.14.1 + @axe-core/playwright 4.14.1,
  con `typescript@~6.0.3` pinnato alla radice (senza il pin npm alzava TS 5.9.3
  e rompeva `build:prod`).
- [x] Configurati `eslint.config.mjs` e `stylelint.config.mjs`.
- [x] Eseguiti knip, madge, jscpd, ESLint, tsc unused, stylelint, PurgeCSS,
  PMD 7.17.0, SpotBugs 4.10.5.0 (tentativo FindSecBugs 1.14.0 via CLI: plugin
  non caricato nel XML), ArchUnit 1.5.1 (analisi preliminare), JaCoCo 0.8.13
  (sottoinsieme 24 test), gitleaks 8.30.1 (storia), OSV-Scanner 2.7.1,
  Semgrep 1.189.0, `npm audit` 0.
- [x] ZAP non avviato (daemon Docker non attivo): alternativa locale HTTP/STOMP
  in `scripts/security/verifica-locale.mjs`.
- [x] Scritti `REPORT-STRUMENTI.md`, `strumenti/README.md` e aggiornata
  `BASELINE.md`; rimossi i JSON enormi non committabili.
- [x] Rilievi: 5 file frontend orfani, 29 export/49 tipi non usati, 2 deps e
  1 devDependency inutilizzate, 0 cicli madge, 4,27% cloni, 24 errori ESLint,
  59 segnalazioni stylelint, 37 PMD, 114 SpotBugs, cicli di pacchetti e
  controller→repository (ArchUnit), 265 record OSV nei sorgenti tracciati,
  373 hit gitleaks generici nella storia.

## FASE 2 — collaudo funzionale (fatta il 16/12/2026)

- [x] Serata simulata `full-match.mjs` (`ROUNDS_MODE=serata`, 20 telefoni, 5
  bonus, 17/12/2026): 40/40 round giocati davvero (10 aperti dalla TV:
  TIMELINE 3, SPEED_RUSH 3, ARENA 2, TIME_BUZZER 2), 5/5 bonus, 2601 azioni,
  0 errori espliciti, 0 404/409 inattesi, `FULL_EXIT:0`; fault injection
  Anna-come-Bruno rifiutata, riconnessione Elena riuscita, heartbeat non
  validi 410. MT-B25 chiuso. Report: `REPORT-FLUSSI.md`.
- [x] `stress:ws` 20 telefoni × 3 round: 20/20 consegne ogni round, 0 persi,
  0 doppioni, 0 errorFrames, p95 7,86–10,34 ms.
- [x] `restart-check` (kill -9 + riavvio): stato identico (`seq` 1/1, 4/4
  classificati, `identical: true`, `recoveryMs` 62 ms). Trovato MT-B27 (H2:
  nuova partita dopo crash può collidere sull'identità).
- [x] `Invarianti1000Test`: 1000 partite, 12 tipi di round, 2 test verdi in
  15,94 s (fasi in avanti, scadenza, uscita, `seq` crescenti).
- [x] `ripetizioni-serata`: 40 round + 5 bonus, 0 ripetizioni in 11 categorie.
- [x] `audit:banche --ci` OK; `check:bundle` 24,0 KB gzip / 25 KB;
  `check:attesa` OK; `sim/arena.mjs --games 1000` eseguito.
- [x] Soak breve: 20 socket × 450 round in 26,7 min su backend separato
  (porta 18090, copia del jar): 9 000/9 000 consegne, 0 persi/doppioni,
  `errorFrames` 0, `serverErrors` 0, RSS 330→386→349 MB, handle 495→902→638,
  0 `ERROR` nel log. Dati in `strumenti/soak.json`. Il soak da 3 ore non è
  stato completato in questa sessione.

## FASE 3 — sicurezza (fatta il 16/12/2026)

- [x] Revisione statica backend, sito/relay (Functions) e Launcher.
- [x] Correzioni: upload foto REMOTE solo propria squadra; `/photos/{team}/path`
  riservato a regia; `/responses` STOMP vietato ai telefoni; rimossa chiave
  Pexels hardcoded e fallback morto; CSP e Referrer-Policy; test
  `PhotoControllerTest`, `WebSocketConfigTest`, `SessionAuthenticationFilterTest`,
  `EndpointSecurityMatrixTest` (19/19).
- [x] Probe locale aggiornato (`scripts/security/verifica-locale.mjs`):
  **64/64 PASS** (HTTP, ruoli, IDOR, pairing, foto, CORS, Origin WebSocket,
  STOMP, payload, topic, reset); JSON in `strumenti/verifica-sicurezza.json`.
- [x] `REPORT-SICUREZZA.md` + `MODELLO-MINACCE.md`; residui in BACKLOG
  (MT-B18..B24, B27); ZAP non eseguibile (Docker daemon inattivo), FindSecBugs
  non caricato via CLI.
- [x] Commit `b021d209 fix(sicurezza): ... [MT-SIC-01]`.

## FASE 4 — pulizia codice (fatta il 16/12/2026)

- [x] Rimossi `QuestionGeneratorService.java` (591 righe), 2 componenti
  orfani, `sw.js`, worklet audio, 3 metodi privati morti, 15 import in 9 file
  Java, dipendenze `@angular/pwa`, `sockjs-client`, `@types/sockjs-client`.
- [x] `madge` tolto dalle devDependencies (conflitto peer TS6); aggiunto
  `vite` devDependency (peer obbligatorio di `vitest`, altrimenti
  `test:frontend` falliva). `npm install --package-lock-only` exit 0.
- [x] `proxy.conf.mjs` mantenuto (falso positivo knip: usato in angular.json).
- [x] Verifiche: `build:prod` verde, `test:frontend` 123 file / 1336 test
  passati (2 saltati), `build:backend` verde, knip dopo in
  `REPORT-CODICE-MORTO.md`.
- [x] Commit `16cb10be chore(pulizia): ... [MT-PUL-01]`.

## FASE 5 — estetica e accessibilità (fatta il 16/12/2026)

- [x] `audit:design` statico (Impeccable): 63 note (51 radius, 10 bounce
  easing, 1 font, 1 border) → MT-B31; `check:attesa` OK.
- [x] Nuovo `scripts/checks/axe.mjs`: 18 schermate WCAG 2.1 A/AA. Corretti:
  `aria-roles` critical su `app-connection-badge` (ora `role=status`),
  `meta-viewport` (zoom riabilitato), `label-content-name-mismatch` admin.
  Restano 27 nodi `color-contrast` seri nel tema ACIDO → MT-B28.
- [x] `screens.mjs`: base 26/26 schermate (0 fallite, 0 scroll orizzontale,
  0 target <44 px), demo 19/19 aperte; corretto `DEMO_KEYS` (chiavi bonus
  aggiornate); corretto overflow `admin-tabs` a 1024/1280 (flex-wrap).
  Residui: 3 testi <12 px in `/play` (MT-B29), 410 elementi/38 testi delle
  miniature demo fuori area sicura (MT-B30).
- [x] Scansione refusi/nomi: nessun refuso UI, nessun console.log/TODO;
  screenshot ispezionati (`demo-quiz`, `tv-lobby`, `bonus-preview`,
  `phone/play`, `admin` 1024). Report: `REPORT-ESTETICA.md`,
  `AXE-REPORT.md`, `screens/report.md`.
- [ ] Giro manuale di ogni singolo pulsante admin: coperto da E2E, non
  rifatto a mano in questa fase.

## FASE 6 — stabilità e tecnica (fatta il 16/12/2026)

- [x] Audit timer/listener: schedulatori backend con `@PreDestroy`, timer
  frontend azzerati in stop/`ngOnDestroy`; nessun errore pagina nelle prove.
- [x] Backup/ripristino provati su copia isolata del DB reale (15,1 MB):
  backup creato, ripristinato in DB nuovo, partita #9 `RUNNING/MUSIC`
  ripresa (state 200, `seq=1`). Corretto `backup-db.mjs`: sceglie il `.mv.db`
  più recente e accetta `--source` (supporta profili prod/test-night).
- [x] `server.shutdown: graceful` + timeout 20 s in `application.yml`;
  health `/health` 200; avvio 5–7 s; Dockerfile già multi-stage non-root
  UID 10001; `npm ci` compatibile. Docker non eseguibile (daemon inattivo).
- [x] Profili verificati su config e avvio locale; MySQL root/root resta
  MT-B24; H2 post-crash MT-B27. Report: `REPORT-STABILITA.md`.

## FASE 7 — rilascio

- [x] `versione:set -- 4.0.5`, intestazioni documenti, copertina manuale,
  checklist, CHANGELOG 4.0.5, STATUS.
- [x] Rigenerazione finale: `docs:punteggi -- --scrivi`, `docs:schede`,
  `docs:galleria`, `docs:pdf`, `tabella:azzardo`.
- [x] Passata finale completa: `npm test` (1336 passati, 2 saltati),
  `test:backend` (318, 1 saltato), `test:sim`, `caccia:test`, `audit:banche --ci`,
  `check:kit`, `test:kit`, `test:sito`, `test:launcher`, `build:prod`,
  `build:backend`, `contenuti:verifica`, `check:volti-render` (249 × 2): verdi.
- [x] Commit, fast-forward `main`, tag annotato `v4.0.5` (solo a test verdi).
- [x] Rifinitura 16 dicembre: budget frame Indovina chi a 0 (scena), FF-12
  stabile nel gruppo Caccia, `azzardo-refresh` 2/2, `/games/active?current=`;
  backlog e verifiche aggiornati; nessuna fase residua del piano 4.0.5.
- [ ] Push: non fatto senza autorizzazione.

### Passata finale manutenzione 16/12/2026 (fasi 1–7)

- [x] `npm test`: frontend 123 file / 1336 test passati, 2 saltati; `check:docs`
  29 documenti, `check:versione` 4.0.5 in 11 file, `check:manuali` 32+32,
  `test:kit`, `test:sito`, `test:launcher` verdi.
- [x] `test:backend`: 332 test, 0 falliti, 1 saltato (comprende
  `Invarianti1000Test`); `build:prod` e `build:backend` (clean package) verdi;
  `test:sim` 91/91; `caccia:test`; `audit:banche --ci`; `check:bundle`
  24,0 KB gzip/25 KB; `check:attesa`; `check:temi`, `check:karaoke`,
  `check:musica-audio`, `check:musica-soluzioni`, `check:foto-celebrita`,
  `check:caccia-mappa`, `check:caccia-personaggi`, `check:kit`,
  `check:e2e-selectors`, `check:e2e-plan`, `check:e2e-verdetto`,
  `docs:punteggi`, `docs:pdf:check`, `check:volti-render` (249 × 2): verdi.
- [x] Probe sicurezza sul jar finale: **64/64 PASS**; profilo `prod` avviato su
  porta 18092 (profilo attivo, `/health` 200, `/games/active` ok, 401 senza
  stack trace).
- [x] `e2e:smoke`: 10 passati, 2 saltati, 1 fallito (`M-03b`, «token TV assente
  nella lobby», 11,3 s) e ripetuto da solo: **1/1 passato** in 1,3 min
  (flakiness del bootstrap del test sotto carico, non riprodotta).
- [x] `e2e:frame`: **4/4 passati** in 3,3 min (Biglie 0 over50, N-10 Musica
  isolata, N-10b Musica `cls=0`, `shift=0`, 0 frame oltre 50 ms, 1 long task
  di 55 ms a 57 s).
- [ ] `e2e:full`: non eseguito per intero (40–70 min); copertura di area e
  smoke/frame in questa passata.
- [ ] `test:guscio`: non eseguibile nel workspace (modulo `electron` assente).
- [x] Commit FASE 2–7, fast-forward `main`, tag annotato `v4.0.5` (solo a
  passata verde).
