# PROGRESSO — collaudo autonomo

Aggiornato: **9 dicembre 2026, 16:46** · build 4.0.0 · commit `2d803d65` + fix Indovina, loop audio, E2E transizioni e Casino

Stato: **31 bug aperti su 71** (40 chiusi): 1 alto, 0 medi, 30 bassi.

## Fatto

| Area | Stato |
|---|---|
| Banco Playwright (TV, regia, 4 telefoni, screenshot, layout, stile, frame, telemetria) | fatto (`e2e/autotest/lib/bench.ts`) |
| QUIZ | fatto (due giri, 4 manche, matrice risposte, sonda 409, screenshot, `QUIZ.md`); dopo il fix: 2 giri rifatti, nessun 409 in lettura |
| Campagna su 17 giochi/bonus | fatto (`campagna.spec.ts`, 24,7 min, `dati/campagna.json`) |
| Report per gioco | fatto: QUIZ, MUSICA, INDOVINA-CHI, RUOTA, TIMELINE, TIME-BUZZER, TENNIS, ULTIMA-SPIAGGIA, ARENA, SPEED-RUSH, AZZARDO, BOMBA, BIGLIE, KARAOKE, SETTE-E-MEZZO, CAVALLO, CASINO, CACCIA |
| Audio statico | fatto (`scripts/autotest/audio-check.mjs`, 80 file, `AUDIO.md`) |
| Serata simulata | fatto (40 round, 5 bonus, 547 azioni, `TRASVERSALI.md`) |
| CACCIA reale | fatto via E2E (Palata, 4 telefoni, joystick, pausa, screenshot, `CACCIA.md`) |
| Mappe Montecilfone/Termoli | fatto: Montecilfone BLOCCO OSM, Termoli generata (PASS), Palata ripristinata (`MAPPA-CACCIA.md`) |
| Stile | fatto (`STILE.md`) |
| Indice | fatto (`INDICE.md`) |
| Screenshot | **325 PNG** in `img/<gioco>/<fase>-<tv|tel>-<risoluzione>.png`, guardati a campione per ogni gioco |
| Media Musica/Karaoke | fatto: 395 file sintetici (372 riferimenti Musica + 53 Karaoke, 30 condivisi) creati solo per i file mancanti; 386/386 e 64/64 presenti; `musica-audio`/`karaoke --require` passano |
| E2E Musica | fatto: `musica.spec.ts` 1/1 (1,3 min), 5 manche, clip 30 s, `206`, nessun 404 (`dati/musica-media.json`) |
| E2E Karaoke | fatto: `karaoke.spec.ts` 1/1 (3,2 min), 5 manche su 4 tavoli, testi 7–9 righe, finale 400/250/200/150 (`dati/karaoke-media.json`) |
| BUG-KARAOKE-04 | corretto: `pause.clearClock()` dopo il CORRETTO e in `revealNoPoints`; unit Karaoke 12/12, E2E rifatto verde |
| BUG-KARAOKE-03 | corretto: in `FINALE` niente titolo, liriche o punti della manche 5; E2E a 4 tavoli (4 righe, 400/250/200/150), screenshot `karaoke-media/06-finale` |
| BUG-QUIZ-02 | corretto il 9/12: TV e telefono mostrano i punti al reveal; unit quiz mode/component/remote verdi (211) |
| Audit design | Sorgenti: 0 finding karaoke, exit 2 per 2 anti-pattern preesistenti in `remote.component.css`. Finale renderizzato: 16 → 2 finding, nessun contrasto o testo piccolo; badge `tv` a 11,2 px; restano `nested-cards` e `kicker-above-heading` |
| Fix dei 3 bug gravi | fatto e verificato l'8/12: CACCIA dal TEST (`caccia-sonda` + `caccia.spec`), transizioni telefoni (`transizioni.spec`, 4–5 ms), lettura QUIZ (`quiz.spec` ×2, nessun 409) |
| Test unitari dei fix | **366** frontend già eseguiti (remote, Caccia TV, game TV) + Karaoke **12/12** con i nuovi casi; `WebSocketActionWhitelistTest` backend: passati. Suite completa non rieseguita dopo l'aggiunta |
| Commit | collaudo su `main` (`51f91c57`); fix dell'8/12: `c59ebd4b` (CACCIA), `01db0315` (QUIZ), `460c8e24` (transizioni), `49bc65c0` (report), `ec8b6a2a` (Karaoke + media), `6ed411e9` (finale pulito); fix del 9/12: `b6536685` (Arena, Sette, Time, Azzardo, Ruota), `19b28c74` (Tennis), `718792f7` (chiusura Timeline-01), `fb31f5cf` (Biglie) |

## Secondo giro del 9 dicembre 2026

| Voce | Esito |
|---|---|
| BUG-ARENA-01 / BUG-STILE-01 | Corretto: look originale conservato; tolti solo glow, blur e gradienti CSS. Unit Arena 6/6, foto 1280×720, audit statico senza nuove violazioni |
| BUG-ARENA-02 | Corretto: la striscia Arena sparisce al round nuovo. Caso dedicato in `remote.component.spec.ts` |
| BUG-SETTE-01 / 02 | Corretti: la TV dice subito SETTE E MEZZO e «TAVOLO IN PREPARAZIONE» prima dei tavoli. Unit 6/6 |
| BUG-TIME-01 / 02 / 03 | Corretti: niente START, formato `mm:ss.cc`, niente «0 / 0». Unit 5/5 |
| BUG-AZZARDO-02 / BUG-STILE-05 | Corretto: fiche a faccia piena, senza gradiente radiale. Unit 4/4 |
| BUG-RUOTA-01 | Corretto: il timer della manche è in TV per tutto il gioco. Unit 4/4 |
| BUG-TRASV-03 | Chiuso: join Caccia con retry (8/12) e errore Arena azzerato al cambio round (9/12) |
| BUG-TENNIS-01 / 02 | Corretti: durante il 3-2-1 testata e campi lasciano libera la colonna a destra; la badge sta nella fascia alta e non copre «SI PARTE». Foto 1280×720 con 4 squadre in 2 campi |
| BUG-TIMELINE-01 | Chiuso: la badge «● TV» sta nella fascia alta (y=16..39); testata a y=130, carte da y=274. Nessuna sovrapposizione con 4 telefoni e 8 carte. Foto 1280×720 |
| BUG-TIMELINE-05 | Corretto: la scena Timeline usa `calc(100vh - 72px)`; con 8 carte su quattro righe la legenda resta intera a 720p. Foto `img/timeline/legend-after-tv-1280x720.png` |
| BUG-BIGLIE-02 | Corretto: `BIGLIE_STATE` toglie il timbro «ROUND FINITO»; la fase INTRO dice «In attesa della scelta della biglia». Unit remote 178/178; sonda E2E con due telefoni e stato Biglie vero: timbro forzato → azzerato dallo stato, testo corretto a 390×844 |
| BUG-SPEED-01 | Chiuso: la badge «● TV» era già nella fascia alta con BUG-TRASV-02. Round Speed Rush vero a 1280×720: badge y=16..39, timer y=110..173, nessuna sovrapposizione |
| BUG-BOMBA-01 | Corretto: `preload()` prepara il tabellone durante l'intro con il server in pausa; al via `resume()` con 3 tentativi e, se la rete resta giù, un tabellone nuovo con `start()`. Stop o cleanup durante il retry non fanno partire il round; una pausa della sala aspetta `onResume()`. Anche uno stop o una pausa durante il `resume()` in volo non lasciano il server fuori fase. Il `roundIndex` dello start impedisce a una richiesta vecchia di sostituire il round nuovo. Nessun reset da `onStop` né da `runPreload`: un reset lento poteva cancellare il round successivo, che il prossimo `start()` sostituisce. Niente «TOCCA A —», «0s» o «0 / 0»: durante l'attesa solo «TABELLONE IN ARRIVO / PREPARAZIONE DELLE CASELLE». E2E due telefoni: tabellone a 4,66 s (prima 11,8 s, −7,2 s), nessun valore finto, telefono `VOTING`; unit Bomba 20/20 con rete simulata; backend `BombaTwoRoundsTest` 3/3 |
| BUG-INDOVINA-02 | Corretto: una manche nuova toglie il cartellino «HAI SBAGLIATO» e riapre PRENOTATI; un annuncio ripetuto della stessa manche non sblocca un lockout già ricevuto. Caso dedicato in `remote.component.spec.ts`, 179/179 |
| BUG-AZZARDO-01 / BUG-SPEED-02 | Chiusi dopo verifica: duplicati di BUG-TRASV-01, già coperto da `ROUND_INTRO`; BUG-ARENA-02 toglie anche la striscia Arena. E2E `transizioni.spec.ts` sulla sequenza vera: SPEED_RUSH dopo Arena in **13 ms**, AZZARDO dopo Speed Rush in **9 ms**, nessun testo del round precedente |
| BUG-KARAOKE-02 | Chiuso: non riprodotto con i media e il flusso attuali; pulsante «PRENOTA IL MICROFONO» visibile e cliccato in 5/5 manche |
| BUG-CASINO-01 | Chiuso, non riprodotto: lo screenshot fase 4 ha TV e telefono sullo stesso «14 / ROSSO»; «GIRATA 2/3» è la lista delle girate future. Nuovo E2E `casino-sincronia.spec.ts`: due reveal, stesso numero e casella, telefono mai in `REVEAL` con TV in `SPIN`/`PICK` |
| BUG-AUDIO-01 | Corretto: `findLoopWindow` trova il primo e l’ultimo campione sopra −40 dB; i 20 ms sono una ricerca interna e scelgono la coppia con il salto minore. `SoundPlayer` imposta `loopStart`/`loopEnd`, apre il bed e i loop evento dentro la finestra e riprende da lì. I file non sono ricodificati. Unit `loop-window.spec.ts` 7/7 e `sound-player.spec.ts` 7/7; misura PCM dei sette loop critici; salto massimo 0,0003 su 21 file |
| Limite | Arena, Tennis e Timeline sono state riaperte in browser a 1280×720 (`img/arena/dopo-fix-tv-1280x720.png`, `img/tennis/countdown-quattro-tv-1280x720.png`, `img/timeline/badge-check-tv-1280x720.png`, `img/timeline/legend-after-tv-1280x720.png`); le altre scene restano verificate con unit test e audit statico |

## Resta / non fatto

| Voce | Motivo |
|---|---|
| TV ricaricata a metà round | **Coperto**: la TV mostra «Round in pausa / Riprendi» (screenshot `12-tv-ricaricata`); il banco leggeva `mode` senza cliccare |
| Due squadre che prenotano quasi insieme (Musica, Indovina, Ruota, Karaoke) | la prova mirata si è fermata sulla Ruota (`readDisplay` durante navigazione); solo Musica ha la matrice completa |
| Time Buzzer perfetto ≤ 50 ms (+600) | tap minimo 94 ms |
| Latenza 300 ms / 3G / offline 5 s | non provati |
| Memoria su 40 round | non misurata |
| Due admin, espulsione, nome duplicato, zoom | non provati |
| Classifica dettagliata, «film», finale, diploma/poster | non provati |
| Termoli in gioco | generata, non avviata per non toccare Palata |
| Qualità delle clip sintetiche | 372 Musica + 53 Karaoke sono toni di prova: caricamento/avvio sì, ascolto musicale no |
| Media fuori dall'ambiente | `static/media/` e `lyrics-bonus-it.json` sono gitignored: vanno distribuiti con il deploy |
| Arena/Speed/Timeline in serata | il bot non ha aperto il round (409/404): non è una prova di gioco |

## Come ripartire

1. Rifare `mirati.spec.ts` con `waitDisplay` protetto da `Execution context destroyed` e un gioco alla volta.
2. Per Termoli: impostare `CACCIA_MAP=termoli` nel servizio, riavviare il backend, rifare `caccia.spec.ts`, poi ripristinare.
3. TV ricaricata a metà round: il pannello «Riprendi» c'è (screenshot `12-tv-ricaricata`); il test deve cliccarlo prima di leggere `mode`.
4. Non committare `data/caccia/*` né `apps/frontend/public/assets/treasure-hunt/*`.
