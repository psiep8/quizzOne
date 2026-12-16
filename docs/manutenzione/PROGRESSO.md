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
- [x] Fix test `mirati.spec.ts` (fase Musica `LISTEN`, perdente senza pulsante):
  2 test passati in 7,7 min.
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
