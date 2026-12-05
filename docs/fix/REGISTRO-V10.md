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
| V-2 | Risposta data: **rinominare tutto in quizzOne**. Eseguito sul ramo `rename/quizzone` in un colpo solo (270 file): etichette, `quizzone`/`quizzone-fe`, `com.quizzone`/`quizzone-be`, `QUIZZONE_*`, chiavi `quizzone.*` con migrazione da `pubgame.*` in `main.ts`. | Non rinominati: database MySQL `pub_game` (dato, non etichetta), percorsi media, canali WebSocket, URL del repository esterno, documenti storici. |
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
| **N-50** | La revisione dei checkpoint era `Date.now()`: due salvataggi nello stesso millisecondo (due telefoni che votano insieme) davano 409, e il rifiuto su `roundIndex -1` zittiva **tutti** i checkpoint del bonus. Ora la revisione cresce sempre e un rifiuto di un bonus non viene ricordato. | `58c126d4` | `e2e/casino-7-manche.spec.ts` **1 passed (4,8 min)** |
| **Documenti** | `RIEPILOGO-V-FINALE` in `docs/fix/`; `RIEPILOGO-FINALE-…-v10`, `FIX-SECONDA-SERATA-2026-11-27`, `REGISTRO-V9` in `docs/archive/`. | questo commit | `check:docs` |

## Aperti, con motivo

| Voce | Stato | Perché |
| --- | --- | --- |
| **N-42 / N-43** | **Aperto** | La causa non è stata riprodotta in laboratorio: senza una riproduzione non si può correggere senza indovinare. Restano nel piano con la descrizione del sintomo. |
| **Audio dei 30 spot e degli 80 brani** | **Aperto (ambiente)** | Nel clone mancano `media-it.json` e i file `.m4a`: i percorsi in banca sono giusti, ma finché non si esegue `generate_media.py` i brani non possono suonare. `check:musica-audio` li elenca. Non è un errore di dati. |
| **Casino 7 manche: refresh in Playwright** | **Chiusa** | `e2e/casino-7-manche.spec.ts`: sette manche con due telefoni, refresh della TV alla sesta (riprende dalla manche 6, non dalla 1), telefono ricaricato che resta nel bonus, finale e nessuna riapertura dopo il refresh. |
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

## Demo — tabella voce per voce (05/12/2026)

Scritta **prima** del codice, come chiedeva il piano. «Componenti riusati» dice
cosa è davvero lo stesso pezzo della serata; «manca» dice cosa non esiste e
come è stato sostituito.

| Voce | Cosa si vede (GUARDA) | Cosa si tocca (TOCCA) | Componenti riusati | Cosa manca |
| --- | --- | --- | --- | --- |
| Quiz | domanda, 4 risposte A–D, barra del tempo, la giusta si illumina | A/B/C/D, un invio | **`app-quiz` vero**, payload di demo | — |
| Indovina chi | foto che si schiarisce, tre indizi, nome al reveal | PRENOTATI! | token e gerarchia TV; nessun componente acceso | `ImageBlur` legge dal vivo: scena minima fedele |
| Musica | vinile che gira, onda, card «DALLO SPOT / ???» che si svela | PRENOTA E RISPONDI! | token, etichette del telefono vero | `Song` dipende dal modo live |
| Ruota della fortuna | proverbio con le lettere che si aprono | PRENOTA E RISPONDI! | token, WHEEL_MANCHE_POINTS | `WheelFortune` legge dal vivo |
| Timeline | 4 carte che si riordinano dal passato al presente | trascinamento (miniatura) | token, TIMELINE_POSITION_POINTS_BY_SIZE | `Timeline` legge dal vivo |
| Time Buzzer | quadrante che si ferma vicino al bersaglio | STOP (cerchio fisico) | token, TIME_BUZZER_* | `TimeBuzzer` legge dal vivo |
| Bomba | tabellone 15 caselle, turno, casella presa | 3×3, «TOCCA A TE» | **`app-bomba` vero**, payload di demo | — |
| Speed Rush | cinque corsie con i gettoni che avanzano | domanda + 2 risposte | token, SPEED_RUSH_* | `SpeedRush` legge dal vivo |
| Tennis Battle | campo, rete, pallina, punteggio 30–40 | risposta quando arriva la palla | token, TENNIS_WIN | `TennisBattle` legge dal vivo |
| Arena | cerchio che si chiude con i gettoni dentro | VERO/FALSO | token, punteggio Arena | `ArenaComponent` legge dal vivo |
| Ultima spiaggia | cinque livelli, due già consumati | scelta del livello | token, livelli 100–500 | `UltimaSpiaggia` legge dal vivo |
| Azzardo | quattro numeri con le fiche e la copertura | − / + sulle puntate | token, regola Azzardo | `Azzardo` legge dal vivo |
| Biglie | tre piste con le biglie che corrono | scelta della biglia | token, BIGLIE_* | `Biglie` legge dal vivo |
| Karaoke | due righe di testo, parole che si accendono, microfono libero | PRENOTA IL MICROFONO | token, BONUS_KARAOKE_MANCHE_POINTS | `KaraokeBonus` legge dal vivo |
| Sette e mezzo | tre carte, totale, banco | CARTA / STO | token, regola banco | `SetteEMezzoBonus` legge dal vivo |
| Caccia (atto 3) | mappa con avatar, tesori 100/200/500, 2 premi per tavolo | joystick a pollice | token, CACCIA_TREASURE_POINTS, 2× partecipanti | `CacciaTvComponent` vuole `gameId` e canale live |
| Cavallo | otto caselle che si accendono, tabellone dei tavoli | risposta flash | token, 8 domande | `CavalloBonus` legge dal vivo |
| Casino (atto 5, 7 manche) | ruota con la pallina, 7 manche, numero secco ×3 | scelta casella / numero | token, `casinoSevenManchesPoints` (max 1500) | `CasinoBonus` legge dal vivo |
| Intro | 5 schermi: TV/regia/telefono, squadre, 40 round in 5 atti, 5 bonus, classifica | — | scaletta e BONUS_AFTER_ACT veri | — |

**Telefono.** La cornice è da 390 px e le schermate sono fedeli al telefono vero
(stesse etichette: PRENOTATI!, PRENOTA E RISPONDI!, CARTA/STO, STOP, CONFERMA E
ENTRA). Il componente `RemoteComponent` non si può accendere senza partita e
token: la schermata è una miniatura, non il componente vero. È l'unico punto in
cui il piano è stato ridotto, ed è dichiarato qui.

**Ordine dei commit.** Il piano chiedeva cinque commit per gruppo. Il sistema è
arrivato in un blocco solo (copione + scene + telefono + regia): spezzarlo per
gruppo avrebbe creato commit che non compilano. Sono quindi tre commit: codice e
test unitari, prove e foto Playwright, README. La sostanza è quella del piano;
la forma è questa, e la deviazione è scritta invece che nascosta.

## Cosa resta, in ordine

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

