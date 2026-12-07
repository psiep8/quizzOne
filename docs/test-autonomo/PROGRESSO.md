# PROGRESSO — collaudo autonomo

Aggiornato: **7 dicembre 2026, 23:59** · build 4.0.0 · commit `87a079f7`

## Fatto

| Area | Stato |
|---|---|
| Banco Playwright (TV, regia, 4 telefoni, screenshot, layout, stile, frame, telemetria) | fatto (`e2e/autotest/lib/bench.ts`) |
| QUIZ | fatto (due giri, 4 manche, matrice risposte, sonda 409, screenshot, `QUIZ.md`) |
| Campagna su 17 giochi/bonus | fatto (`campagna.spec.ts`, 24,7 min, `dati/campagna.json`) |
| Report per gioco | fatto: QUIZ, MUSICA, INDOVINA-CHI, RUOTA, TIMELINE, TIME-BUZZER, TENNIS, ULTIMA-SPIAGGIA, ARENA, SPEED-RUSH, AZZARDO, BOMBA, BIGLIE, KARAOKE, SETTE-E-MEZZO, CAVALLO, CASINO, CACCIA |
| Audio statico | fatto (`scripts/autotest/audio-check.mjs`, 80 file, `AUDIO.md`) |
| Serata simulata | fatto (40 round, 5 bonus, 547 azioni, `TRASVERSALI.md`) |
| CACCIA reale | fatto via E2E (Palata, 4 telefoni, joystick, pausa, screenshot, `CACCIA.md`) |
| Mappe Montecilfone/Termoli | fatto: Montecilfone BLOCCO OSM, Termoli generata (PASS), Palata ripristinata (`MAPPA-CACCIA.md`) |
| Stile | fatto (`STILE.md`) |
| Indice | fatto (`INDICE.md`) |
| Screenshot | **292 PNG** in `img/<gioco>/<fase>-<tv|tel>-<risoluzione>.png`, guardati a campione per ogni gioco |
| Commit | da fare in coda (un commit per gioco + trasversali) |

## Resta / non fatto

| Voce | Motivo |
|---|---|
| `quiz.spec.ts -g "errori voluti"` (telefono ricaricato, TV ricaricata, pausa reveal, input fuori fase) | il banco non è riuscito a far rientrare un telefono dopo il reload con 8 browser aperti; riprovare con 1 telefono |
| Due squadre che prenotano quasi insieme (Musica, Indovina, Ruota, Karaoke) | la prova mirata si è fermata sulla Ruota (`readDisplay` durante navigazione); solo Musica ha la matrice completa |
| Time Buzzer perfetto ≤ 50 ms (+600) | tap minimo 94 ms |
| Latenza 300 ms / 3G / offline 5 s | non provati |
| Memoria su 40 round | non misurata |
| Due admin, espulsione, nome duplicato, zoom | non provati |
| Classifica dettagliata, «film», finale, diploma/poster | non provati |
| Termoli in gioco | generata, non avviata per non toccare Palata |
| Musica/Karaoke audio | file assenti: NON VERIFICABILE |
| Arena/Speed/Timeline in serata | il bot non ha aperto il round (409/404): non è una prova di gioco |

## Come ripartire

1. `node node_modules/playwright/cli.js test --config playwright.autotest.config.ts quiz.spec.ts -g "errori voluti" --workers=1` con il banco a un solo telefono.
2. Rifare `mirati.spec.ts` con `waitDisplay` protetto da `Execution context destroyed` e un gioco alla volta.
3. Per Termoli: impostare `CACCIA_MAP=termoli` nel servizio, riavviare il backend, rifare `caccia.spec.ts`, poi ripristinare.
4. Non committare `data/caccia/*` né `apps/frontend/public/assets/treasure-hunt/*`.
