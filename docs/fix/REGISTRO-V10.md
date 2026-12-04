# Registro V10 — 4 dicembre 2026

> Versione di gioco **3.9.1**. Questo registro copre il giro aperto dal
> `RIEPILOGO-V-FINALE-2026-12-04.md` (in questa cartella): prima tutti i fix,
> poi — e solo dopo — versione 4.0.0 e allineamento dei documenti.

## Come leggerlo

Ogni voce ha **stato**, **commit** e **prova**. «Chiuso» significa che il codice
è committato e il test indicato è verde su questa macchina. «Aperto» significa
che il comportamento non è stato riprodotto o che la prova non esiste: il motivo
sta nella riga stessa, non in una nota a parte.

## Decisioni

| ID | Scelta | Effetto |
| --- | --- | --- |
| D-1 | Il catalogo (`scripts/banche/musica-catalogo.json`) è la fonte dei tag; la banca (`music-themes.json`) è il file giocabile. Si aggiornano insieme. | I conteggi si controllano con `musica-conteggi.json`. |
| D-2 | I quattro brani duplicati con nome artista diverso restano nella versione di HEAD. | Nessun doppione in banca; la scelta è scritta in `MUSICA-DA-DECIDERE.md`. |
| D-3 | La Pubblicità 1958–1990 è sostituita dai 30 spot 2006–2026. | Nessun brano pubblicitario vecchio resta in banca. |
| D-4 | La differenza catalogo/banca è **dichiarata**, non cancellata: `inCatalogoSenzaBanca` in `musica-conteggi.json`. | I brani senza audio restano in catalogo e sono elencati. |
| D-5 | `campaign` porta l'anno dentro il testo: `Marca — spot (anno)`. L'anno si estrae con `/(\d{4})\s*\)\s*$/`; non esiste un campo `campaignYear`. | Un solo campo, validato dal generatore e dall'audit. |
| D-6 | Push e tag solo a passata finale verde. | Nessun push forzato, mai. |
| ★ V-1 | La risposta era vuota: si usa il ★ → **versione 4.0.0**. | Non ancora applicata: vedi «Cosa resta». |
| V-2 | Risposta data: **rinominare tutto in quizzOne**. Il percorso è già scritto in `docs/RENAME-TECNICO.md` (quattro passaggi: etichette, pacchetti JS, backend, dati/sessioni). | **Non eseguito in questo giro**: è un refactor da mezza giornata che tocca ~200 file Java, il lock npm e le sessioni; va fatto in un ramo dedicato, non a metà degli altri fix. |
| ★ V-3 | La risposta era vuota: si usa il ★ → **screenshot 1280×720 TV e 390 telefono, tema default**. | Non ancora rifatti: vedi «Cosa resta». |

## Fix chiusi

| Voce | Cosa è stato fatto | Commit | Prova |
| --- | --- | --- | --- |
| **F-1** | Ripresi **80 brani** da `ba48f1b` (Dance +20, Latino +22, Rap +28, Colonne +8) senza duplicare le correzioni Toxic 2004 / La Camisa Negra 2005 e senza perdere i difficili. Catalogo 281→**390**, banca 277→**386**. | `d1b66e2c` | `musica-conteggi.test.mjs` (4 verdi), `musica-temi.test.mjs`, `audit:banche --ci` |
| **F-1** (47 vs 45) | Risolto e dichiarato: `Stranger Things Theme` e `La canzone dell'Uomo Tigre` restano in catalogo **senza banca** (audio assente), elencati in `inCatalogoSenzaBanca` insieme ad Aserejé e Ipocrita. | `d1b66e2c` | `musica-conteggi.test.mjs` |
| **F-1** (dubbi) | `docs/fix/MUSICA-DA-DECIDERE.md`: duplicati, 47/45, tabella dei 30 spot con fonte, voci da verificare, 80 brani da riascoltare. | `d1b66e2c` | revisione del documento |
| **F-2** (dati) | 30 spot virali in Italia 2006–2026, ognuno con `campaign` «Marca — spot (anno)» e fonte nella tabella del registro di decisione. Scartati i non verificabili. | `d1b66e2c` | `audit:banche --ci`: 386 brani, 267 artisti, 0 doppioni |
| **F-2** (regole) | `Pubblicità` è una famiglia di temi; `campaign` è campo soluzione; anno validato 2006–2026; due spot della stessa campagna non entrano nello stesso round. | `d1b66e2c` | `musica-temi.test.mjs`, `audit:banche --ci` |
| **F-2** (backend) | `TaggedTrack.campaign`, domanda «Da quale pubblicità?», `sameCampaign` nel mix; `cleanValue` toglie `campaign` **da ogni payload dei telefoni**. | `bbeba84d` | `MusicRoundTest` + `MusicCampaignPayloadTest` (10 verdi) |
| **F-2** (frontend) | Domanda e timbro nuovi; al reveal marca grande («DALLO SPOT»), claim, canzone e artista sotto. La campagna si legge solo al reveal. | `5ce63e7f` | `ng test --filter="F-2"` (11 pass) |
| **F-2** (Playwright) | La prova vera accende il pin del tema, gioca una manche, legge la campagna dallo stato della TV e verifica che il telefono non la contenga né prima né dopo il reveal. | `5b682191` | `npx playwright test e2e/musica-pubblicita.spec.ts` → **1 passed (1,6 min)** |
| **N-36** | Le domande del Cavallo arrivano dalla banca: accessor `bankQuestions()` e test dedicato. | `afdcb918` | `CavalloQuestionsTest` (3 verdi) |
| **N-07b** | La diagnostica audio conta i colpi di ticchettio, non i loop. Resta la nota di sala: la raffica non è mai stata vista dal vivo. | `7bdbf940` | test audio del giro precedente |
| **N-49** | Il test N-49 cerca il pulsante del Casino a **7 manche** (la scaletta era già passata a 7). | `5c3f1245` | `e2e/tv-telefoni.spec.ts` (N-49) |
| **Documenti** | `RIEPILOGO-V-FINALE` in `docs/fix/`; `RIEPILOGO-FINALE-…-v10`, `FIX-SECONDA-SERATA-2026-11-27`, `REGISTRO-V9` in `docs/archive/`. | questo commit | `check:docs` |

## Aperti, con motivo

| Voce | Stato | Perché |
| --- | --- | --- |
| **N-42 / N-43** | **Aperto** | La causa non è stata riprodotta in laboratorio: senza una riproduzione non si può correggere senza indovinare. Restano nel piano con la descrizione del sintomo. |
| **Audio dei 30 spot e degli 80 brani** | **Aperto (ambiente)** | Nel clone mancano `media-it.json` e i file `.m4a`: i percorsi in banca sono giusti, ma finché non si esegue `generate_media.py` i brani non possono suonare. `check:musica-audio` li elenca. Non è un errore di dati. |
| **Casino 7 manche: refresh in Playwright** | **Pronta, rossa su N-50** | `e2e/casino-7-manche.spec.ts` gioca le sette manche con due telefoni veri e arriva alla sesta; al refresh la TV riapre il Casino **dalla manche 1** invece di applicare il checkpoint. La prova è marcata `test.fixme` con il motivo (N-50) per non lasciare la suite rossa; si riaccende quando N-50 è chiuso. |
| **N-50** | **Aperto** | Dopo un refresh della TV durante il Casino il checkpoint del bonus è sul server ma `offerBonusRecovery` non lo applica (verificato con la prova sopra, traccia Playwright). Ipotesi: il round ripristinato occupa la scena e la ripresa del bonus esce prima di leggere il checkpoint. |
| **Caccia all'atto 3** | **Coperto** | Il refresh di TV e telefono a metà caccia è già la prova **C-4b** di `e2e/caccia-c4.spec.ts` (posizione e fase conservate). La collocazione del bonus nell'atto 3 è verificata da `round-manager.service.spec.ts` (un bonus per atto, CACCIA al terzo). Nessuna nuova prova duplicata. |
| **§3 — versione 4.0.0 e allineamento** | **Non iniziato** | Per scelta di ordine: prima i fix. Il blocco §3 (VERSION, LTS, manuali, punteggi, demo, screenshot, sticker, archivi, passata finale, tag e push) è il prossimo lavoro e non è stato aperto a metà. |

## Test eseguiti in questo giro

| Comando | Esito |
| --- | --- |
| `node --test scripts/checks/musica-conteggi.test.mjs scripts/checks/musica-temi.test.mjs scripts/checks/audit-musica.test.mjs scripts/checks/musica-idempotente.test.mjs` | verde |
| `node scripts/audit-banche.mjs --ci` | verde: 386 brani, 267 artisti, 0 doppioni, 0 campi mancanti |
| `npm run test:backend -- -Dtest=MusicRoundTest,MusicCampaignPayloadTest` | BUILD SUCCESS, 10 verdi |
| `npm run test:backend -- -Dtest=CavalloQuestionsTest` | BUILD SUCCESS, 3 verdi |
| `npm run build --workspace pubgame-fe` | build completata (solo i warning storici di budget CSS e CommonJS) |
| `npx playwright test e2e/musica-pubblicita.spec.ts` | **1 passed (1,6 min)** |
| `node scripts/checks/docs.mjs` | verde: 38 documenti vivi, nessun link rotto |

## Cosa resta, in ordine

0. **Rename tecnico `PubGame` → `quizzOne`** (V-2), in ramo dedicato e nei quattro
   passaggi di `docs/RENAME-TECNICO.md`: etichette, pacchetti JS, backend,
   dati/sessioni. Non eseguito qui perché va isolato e provato dopo ogni
   passaggio, non insieme alla chiusura dei fix.
1. **§3 del piano**, da aprire solo ora: `VERSION` 4.0.0 con `scripts/versione.mjs`,
   LTS da fonti ufficiali (un commit per area), riscrittura di README,
   DESCRIZIONE-GIOCO, PRESENTAZIONE, manuale serata (HTML, PDF e B/N),
   PRESENTATORE, MANUALE-TELEFONO, PANNELLO-ADMIN, PUNTEGGI, TEMPI, crediti e
   licenze; punteggi ricontrollati con i test; demo; screenshot del README con
   Playwright vero (via Blackjack e Casino 5 manche, dentro Caccia TV e telefono,
   Casino 7 manche, Musica Pubblicità e Colonne sonore) e controllo delle immagini
   in `check:docs`; sticker 4.0.0; archiviazione degli md obsoleti.
2. **Passata finale completa** (`npm test`, `mvn test`, sim, `caccia:test`,
   `audit:banche --ci`, `check:*`, `ng build`, `e2e:full`, `e2e:frame`).
3. **Tag annotato `v4.0.0` e push (D-6)** solo a passata verde.
4. **N-42 / N-43** quando arriva una riproduzione; **audio** eseguendo
   `generate_media.py` sulla macchina che ha i media.
5. **N-50 e la prova del Casino**: correggere la ripresa del bonus dopo il
   refresh (il checkpoint c'è, non viene applicato) e togliere `test.fixme` da
   `e2e/casino-7-manche.spec.ts`.
