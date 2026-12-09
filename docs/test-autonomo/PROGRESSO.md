# PROGRESSO — collaudo autonomo

Aggiornato: **8 dicembre 2026, 02:25** · build 4.0.0 · commit `87a079f7` + fix e media dell'8/12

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
| Screenshot | **321 PNG** in `img/<gioco>/<fase>-<tv|tel>-<risoluzione>.png`, guardati a campione per ogni gioco |
| Media Musica/Karaoke | fatto: 395 file sintetici (372 riferimenti Musica + 53 Karaoke, 30 condivisi) creati solo per i file mancanti; 386/386 e 64/64 presenti; `musica-audio`/`karaoke --require` passano |
| E2E Musica | fatto: `musica.spec.ts` 1/1 (1,3 min), 5 manche, clip 30 s, `206`, nessun 404 (`dati/musica-media.json`) |
| E2E Karaoke | fatto: `karaoke.spec.ts` 1/1 (3,2 min), 5 manche su 4 tavoli, testi 7–9 righe, finale 400/250/200/150 (`dati/karaoke-media.json`) |
| BUG-KARAOKE-04 | corretto: `pause.clearClock()` dopo il CORRETTO e in `revealNoPoints`; unit Karaoke 12/12, E2E rifatto verde |
| BUG-KARAOKE-03 | corretto: in `FINALE` niente titolo, liriche o punti della manche 5; E2E a 4 tavoli (4 righe, 400/250/200/150), screenshot `karaoke-media/06-finale` |
| BUG-QUIZ-02 | corretto il 9/12: TV e telefono mostrano i punti al reveal; unit quiz mode/component/remote verdi (211) |
| Audit design | Sorgenti: 0 finding karaoke, exit 2 per 2 anti-pattern preesistenti in `remote.component.css`. Finale renderizzato: 16 → 2 finding, nessun contrasto o testo piccolo; badge `tv` a 11,2 px; restano `nested-cards` e `kicker-above-heading` |
| Fix dei 3 bug gravi | fatto e verificato l'8/12: CACCIA dal TEST (`caccia-sonda` + `caccia.spec`), transizioni telefoni (`transizioni.spec`, 4–5 ms), lettura QUIZ (`quiz.spec` ×2, nessun 409) |
| Test unitari dei fix | **366** frontend già eseguiti (remote, Caccia TV, game TV) + Karaoke **12/12** con i nuovi casi; `WebSocketActionWhitelistTest` backend: passati. Suite completa non rieseguita dopo l'aggiunta |
| Commit | collaudo su `main` (`51f91c57`); fix dell'8/12: `c59ebd4b` (CACCIA), `01db0315` (QUIZ), `460c8e24` (transizioni), `49bc65c0` (report), `ec8b6a2a` (Karaoke + media), `6ed411e9` (finale pulito) |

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
