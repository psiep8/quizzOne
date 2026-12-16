# Report flussi e carico (FASE 2)

Data: 16 dicembre 2026. Ambiente: backend locale `quizzone-be-4.0.5.jar` su
`127.0.0.1:18080` (H2 file in temp, `CONTROL_SECRET` di manutenzione), DB e
partite usa-e-getta. Nessuna produzione toccata.

## Serata simulata: 40 round, 20 telefoni, 5 bonus

Comando: `full-match.mjs setup` + `full-match.mjs run` con
`PLAYERS=20 ROUNDS_MODE=serata` (scaletta reale di `ACT_DECKS`, cinque bonus
in coda). Dati grezzi: `docs/manutenzione/strumenti/full-serata-summary.json`.

| Voce | Esito |
| --- | --- |
| Partita | #2, 20 giocatori (Anna…Marta) |
| Round avviati | 40/40 della scaletta serata (`MUSIC`, `QUIZ`, `WHEEL_OF_FORTUNE`, `TENNIS_BATTLE`, `IMAGE_BLUR`, `SPEED_RUSH`, `ULTIMA_SPIAGGIA`, `AZZARDO`, `BIGLIE`, `TIMELINE`, `TIME_BUZZER`, `ARENA`, `BOMBA`) |
| Bonus | 5/5: `KARAOKE`, `SETTE_E_MEZZO`, `CASINO_FIVE`, `CAVALLO`, `CASINO_NUMBER` |
| Azioni registrate | 2092: 1313 frame STOMP inviati, 243 risposte HTTP 200, 0 errori espliciti dell'harness |
| Durata | 27 min 42 s (dalle 14:04:50 alle 14:32:32 UTC) |
| Esito processo | `FULL_EXIT:0` |

### Fault injection e riconnessione

- **Heartbeat senza token / body assente**: 2 risposte 410 attese (nessuna
  sessione creata).
- **Anna come Bruno**: connessione STOMP rifiutata con
  `ACCESS_DENIED — Squadra diversa dalla sessione`, socket chiusa `1002`;
  ripetuta più volte durante la serata e sempre rifiutata.
- **Riconnessione di Elena**: disconnessione e rientro a metà serata riusciti
  (`STOMP Elena connesso`), senza perdere la sessione.
- **Accessi incrociati**: `arena-cross-player` 2 × 403 attesi;
  `quiz-duplicate-Anna` e `quiz-wrong-player` rifiutati come da regole.

### Risposte HTTP non 200

| Codice | Azioni | Dettaglio |
| --- | --- | --- |
| 403 | 2 | `arena-cross-player` (atteso, controllo sessione) |
| 404 | 3 | `timeline-round` (limite dell'harness, vedi sotto) |
| 409 | 528 | 3 `speed-rush-start`, 360 `speed-rush-task`, 3 `speed-rush-invalid-task`, 2 `time-buzzer-start`, 160 `arena-question` |
| 410 | 2 | heartbeat con token non valido / body assente (atteso) |

### Limite emerso dall'harness (MT-B25)

Il bot `full-match.mjs` apre i round via HTTP/regia, ma alcuni giochi
richiedono l'azione TV che li apre davvero:

- **TIMELINE** (3 round): `/current-round` risponde 404 finché la TV non apre
  il round; il bot salta il round.
- **SPEED_RUSH** (3 round): `POST /speed-rush/start` risponde 409 («Round
  Speed Rush non attivo»); tutte le 360 `speed-rush-task` sono 409.
- **ARENA** (2 round): `arena-question` 160 × 409, perché il round Arena non
  viene aperto dal bot.
- **TIME_BUZZER** (2 round): `time-buzzer-start` 2 × 409 prima che la TV apra
  la manche.

Quindi **30/40 round sono stati giocati davvero dal bot** e 10 sono passati
solo come apertura/chiusura senza risposte; tutti i 40 round sono stati
comunque aperti e chiusi nel flusso serata, e i cinque bonus sono stati
eseguiti. La copertura di TIMELINE/SPEED_RUSH/ARENA/TIME_BUZZER resta affidata
agli E2E TV e ai test dedicati (`test:sim`, `Round*Test`); aggiungere l'apertura
TV al bot è in `BACKLOG.md` (MT-B25).

## Carico WebSocket: 20 telefoni, 3 round

`PLAYERS=20 ROUNDS=3 node scripts/stress/ws-load.mjs` — output completo in
`docs/manutenzione/strumenti/ws-load.json`.

| Round | Consegne | Persi | Doppioni | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 20/20 | 0 | 0 | 8,98 ms | 10,23 ms | 10,34 ms | 10,34 ms |
| 2 | 20/20 | 0 | 0 | 7,14 ms | 7,86 ms | 7,93 ms | 7,93 ms |
| 3 | 20/20 | 0 | 0 | 7,38 ms | 8,29 ms | 8,37 ms | 8,37 ms |

`errorFrames` 0, `serverErrors` vuoto. Dopo la correzione di sicurezza i
telefoni non sottoscrivono più `/responses`: la latenza è misurata sull'eco
delle risposte ricevuta dalla socket TV/regia (come in serata), mentre ogni
telefono riceve solo il proprio `status`. Il carico resta valido per il
fan-out verso la regia; non misura il tempo di ricezione sul singolo telefono.

## Riavvio sotto crash (kill -9)

`restart-check.mjs start` con 4 giocatori (`Crash1..Crash4`), poi `taskkill /F`
del backend, riavvio con lo stesso DB H2, `verify`:

| Voce | Valore |
| --- | --- |
| Partita | #11 |
| `seq` prima / dopo | 1 / 1 |
| Classifica prima / dopo | 4 giocatori / 4 giocatori |
| Voti accettati prima / dopo | 4 / 4 |
| Stato identico | **sì** (`identical: true`, `difference: null`) |
| `recoveryMs` | 62 ms (dopo che `/health` è tornato 200; avvio Spring ≈ 7 s) |

Nota H2: dopo il kill -9 la sequenza identità di `game` può ripartire da un
valore già usato e `POST /games` risponde 500 finché non si crea un DB nuovo
(osservato con DB temp dopo il crash; non blocca la ripresa della partita in
corso, che funziona). Voce in `BACKLOG.md` (MT-B27) con la verifica da fare su
`WRITE_DELAY=0`/chiusura ordinata.

## Invarianti a proprietà: 1 000 partite

Nuovo test `apps/backend/src/test/java/com/quizzone/reliability/Invarianti1000Test.java`,
eseguito con `node scripts/mvn.mjs -Dtest=Invarianti1000Test test`:

- **2 test, 0 falliti, 15,94 s**;
- 1 000 partite simulate (ID 900000–900999), 12 tipi di round a rotazione;
- per ogni partita: `startRound` → `seq` positivo, `hasOpenRound` vero,
  scadenza server presente e futura, `markRoundAnnounced` registrato, evento
  di fase con `seq` crescente, `closeRound` con `seq` crescente, nessun round
  resta aperto dopo la chiusura, `currentRound` ha `status=WAITING` e il tipo
  atteso;
- secondo test: dopo la chiusura il round successivo avanza a indice 2 con
  `seq` crescente (le fasi non tornano indietro).

Non sostituisce gli E2E di gioco (punteggi e UI), ma verifica in modo
automatico e ripetibile le invarianti dello stato autorevole su 1 000 partite.

## Ripetizioni nella serata (F-08)

`node scripts/sim/ripetizioni-serata.mjs` (output in `/tmp/strumenti/ripetizioni.log`):
40 round + 5 bonus sulla scaletta reale, **0 domande ripetute** in tutte le
11 categorie:

| Gioco | Disponibili | Pescate | Ripetute |
| --- | --- | --- | --- |
| Quiz | 694 | 15 | 0 |
| Tennis | 716 | 132 | 0 |
| Arena | 421 | 48 | 0 |
| Cavallo | 1115 | 8 | 0 |
| Ultima spiaggia | 240 | 25 | 0 |
| Speed Rush | 257 | 120 | 0 |
| Musica | 114 | 16 | 0 |
| Indovina chi | 152 | 3 | 0 |
| Timeline | 222 | 18 | 0 |
| Azzardo | 360 | 16 | 0 |
| Bomba | 60 | 2 | 0 |

## Controlli statici e budget

- `npm run audit:banche -- --ci`: **Audit banche OK** (0 doppioni, 0
  segnalazioni, 0 campi mancanti; 1143 domande Quiz/Arena/Tennis/Cavallo,
  222 Timeline, 360 Azzardo, 386 brani Musica, 60 argomenti Bomba; l'indice
  `media-it.json` resta a 0 brani come MT-B04).
- `npm run check:bundle`: 65,8 KB min / **24,0 KB gzip** (budget 25,0 KB), OK.
- `node scripts/checks/attesa-stile.mjs`: OK (nessun filter/blur/gradiente/
  radius/emoji fuori regola).
- `node scripts/sim/arena.mjs --games 1000 --seed 2026`: simulazione completata
  (tabella proporzionale 50/60/70% e recupero dal bordo; nessun errore).

## Soak breve: 20 socket × 450 round (26,7 min)

Comando: `PLAYERS=20 ROUNDS=450 node scripts/stress/ws-load.mjs` contro un
backend separato sulla porta 18090 (DB H2 temporaneo, copia del jar). Dati
grezzi: `docs/manutenzione/strumenti/soak.json`.

| Voce | Esito |
| --- | --- |
| Finestra | 15:07:31–15:34:13 UTC (26,7 min) |
| Round | 450/450 completati |
| Consegne | 9 000/9 000 (20/20 per round) |
| Persi / doppioni / `errorFrames` | 0 / 0 / 0 |
| `serverErrors` | nessuno |
| p50 medio / p95 medio | 5,36 ms / 6,75 ms |
| Picco p95 | 173,79 ms (14 round oltre 20 ms, gli altri sotto i 10 ms) |
| Backend | RSS 330 MB → 386 MB → 349 MB; handle 495 → 902 → 638; CPU 72,6 s; 0 `ERROR`/`Exception` nel log |

I picchi di latenza cadono durante la build E2E eseguita in parallelo; la
memoria non cresce in modo monotono e torna a 349 MB, nessuna consegna persa.
Il soak è durato 26,7 minuti, non le 3 ore del piano: è un soak breve, non una
prova di tenuta di più ore. Un primo tentativo era stato interrotto dalla
ricostruzione del jar del backend in corso (il jar era in uso), non da un
difetto dell'applicazione; il secondo è stato eseguito da una copia del jar.
