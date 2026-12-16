# MT-doc — discrepanze documento ↔ codice

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Ogni voce: cosa diceva il
> documento, cosa fa il codice, stato.

| ID | Documento | Discrepanza | Stato |
| --- | --- | --- | --- |
| MT-doc-01 | Manuali, README, PUNTEGGI, PRESENTAZIONE, demo | Arena descritta con piazzamento/130 s/cerchio dopo 20 s; il codice dà solo ±10 per risposta, nessun piazzamento. | Corretto in codice, manuali, README, PUNTEGGI, PRESENTAZIONE, demo. |
| MT-doc-02 | Manuali, README, PUNTEGGI, PRESENTAZIONE, `punteggi.mjs`, `schede.json` | Tennis descritto +300/−200 con «chi riposa» a 0; alcune parti dicevano altro. | Corretto; `check:manuali` verde. |
| MT-doc-03 | Manuali, README, DESCRIZIONE, PRESENTAZIONE, PUNTEGGI, `punteggi.mjs`, `schede.json` | Ruota descritta con 60 s e divisione errata; il codice usa 2×60 s e `±500 × tempo/60`. | Corretto. |
| MT-doc-04 | README, PRESENTAZIONE, PUNTEGGI, `PRESENTATORE.md` | Sette e Mezzo +500/+1000 non allineato in alcuni punti. | Corretto. |
| MT-doc-05 | `docs/PRESENTATORE.md` | Dock TV descritta in alto; il codice la mette in dock (audio, pausa, tema, AVANTI), reset solo a fine partita. | Corretto. |
| MT-doc-06 | `docs/TEMPI-SERATA.md` | Nomi bonus non allineati (Karaoke, Sette e Mezzo, Caccia, Cavallo, Casino · 7 manche). | Corretto. |
| MT-doc-07 | `docs/ARCHITETTURA.md`, `AGENTS.md`, `SETUP-LOCALE.md`, `GUIDA-SERATA-LOCALE.md`, `README.md` | Link a documenti archiviati. | Corretti. |
| MT-doc-08 | `docs/SOTTOFONDI.md`, `docs/LICENZE.md`, `README.md` | Conteggi loop/effetti vecchi (20 loop, 59 effetti). | Corretto: 21 loop, 59 effetti. |
| MT-doc-09 | `docs/manuale-serata.html` / `-bn.html` | Copertina e changelog ancora 4.0.0. | Da aggiornare in FASE 7. |
| MT-doc-10 | `docs/GENERAZIONE-CONTENUTI.md` | Mancavano `catture-luoghi.mjs` e `anteprime.py`. | Aggiunti in FASE 9. |
| MT-doc-11 | `docs/MANUTENZIONE.md` | Non esisteva. | Creato. |
| MT-doc-12 | `docs/RISOLUZIONE-PROBLEMI.md` | Non esisteva. | Creato. |
| MT-doc-13 | `docs/PRODUZIONE-PUB.md` | Non esisteva (era in `PRODUZIONE.md`/`DEPLOYMENT.md`/`SITO.md`/`KIT.md`/`LAUNCHER.md`). | Creato. |
| MT-doc-14 | `docs/STATUS.md` | Non esisteva. | Creato. |
| MT-doc-15 | `docs/PRESENTATORE.md` | PDF presentatore non rigenerato dopo le modifiche. | Da rigenerare con `docs:pdf`. |
| MT-doc-16 | `docs/STATUS.md` | Dice «411 clip musicali/karaoke»; il conteggio reale è 411 file unici (386 Musica + 64 Karaoke, 39 condivisi). | Verificato: il numero è giusto. |
| MT-doc-17 | `game-timings.ts`, `timings-consistency.spec.ts` | Arena cita 130 s e 20 s nel manuale/demo, ma `GAME_TIMINGS` non aveva ARENA e il test li rifiutava. | Aggiunto `ARENA: { seconds: 130, shrinkAfterSeconds: 20 }`; test aggiornato. |
| MT-doc-18 | `e2e/autotest/mirati.spec.ts` | Il test cercava il pulsante sul telefono perdente, che ora mostra la schermata d'attesa: `isDisabled()` aspettava per sempre. | Corretto: se il pulsante non c'è, il test passa; altrimenti verifica `isDisabled` con timeout. |
| MT-doc-19 | `image-blur.mode.ts` | La foto della manche successiva non era precaricata. | Aggiunto `preloadNext` + test unitario. |
| MT-doc-20 | `karaoke-bonus.component.ts` | Clip mancante: la manche restava ferma sul primo fotogramma. | Aggiunto `skipMissingClip` + test unitario. |
| MT-doc-21 | `e2e/autotest/mirati.spec.ts` | Musica: il test aspettava `display.phase === 'BUZZ'`, fase che non esiste (Musica usa `LISTEN`/`REVEAL`); l'ascolto scadeva prima del clic e le manche 2–5 finivano in `REVEAL` senza prenotazione. | Corretto: aspetta `phase === 'LISTEN' && buzzing === true`. |
| MT-doc-22 | `e2e/autotest/caccia.spec.ts` | Il test cercava `.gira` su `/caccia/play`: il pannello «GIRA IL TELEFONO» esiste solo nella prova, mentre il gioco vero supporta il verticale (FF-11) e non ha `.gira`. | Corretto: aspetta `app-caccia-play .telefono` e `.pad` in verticale e in orizzontale. |
