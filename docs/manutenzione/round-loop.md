# Round — loop di giochi, atti e round

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Tabella compilata dal codice
> (`bed-map.ts`, `bed-loops.ts`, `schedule.ts`, `game.component.ts`,
> `caccia-tv.component.ts`) e confrontata con le misure audio.

## Tabella fase × loop

| Fase | Loop previsto | File | Note |
| --- | --- | --- | --- |
| Lobby / nessun round | Lobby | `loop/lobby.m4a` | Ripiego di `actBed(null)` e `setOwner('lobby')` |
| Atto 1 | Base atto 1 | `loop/atto-1.m4a` | Giochi con `ACT_BASE` |
| Atto 2 | Base atto 2 | `loop/atto-2.m4a` | |
| Atto 3 | Base atto 3 | `loop/atto-3.m4a` | |
| Atto 4 | Base atto 4 | `loop/atto-4.m4a` | |
| Atto 5 | Base atto 5 | `loop/atto-5.m4a` | |
| QUIZ | Base d'atto | `loop/atto-N.m4a` | −6 dB con domanda aperta |
| IMAGE_BLUR (Indovina chi) | Base d'atto | `loop/atto-N.m4a` | −6 dB con domanda aperta |
| WHEEL_OF_FORTUNE (Ruota) | Base d'atto | `loop/atto-N.m4a` | |
| TIMELINE | Timeline | `loop/gioco-timeline.m4a` | |
| ULTIMA_SPIAGGIA | Ultima spiaggia | `loop/gioco-ultima-spiaggia.m4a` | |
| ARENA | Arena | `loop/gioco-arena.m4a` | |
| TIME_BUZZER | Silenzio | — | `GAME_BEDS.TIME_BUZZER = null` |
| BOMBA | Bomba | `loop/gioco-bomba.m4a` | |
| SPEED_RUSH | Speed Rush | `loop/gioco-speed-rush.m4a` | |
| TENNIS_BATTLE | Tennis | `loop/gioco-tennis.m4a` | |
| BIGLIE | Biglie | `loop/gioco-biglie.m4a` | Più rotolamento `loop/biglie.m4a` (`marbleRoll`) |
| AZZARDO | Azzardo | `loop/gioco-azzardo.m4a` | |
| MUSIC | Silenzio | — | Suona il brano della manche |
| Bonus Karaoke | Base d'atto | `loop/atto-N.m4a` | `BONUS_KARAOKE` non è in `GAME_BEDS` |
| Bonus Sette e Mezzo | Base d'atto | `loop/atto-N.m4a` | `gioco-sette-e-mezzo.m4a` esiste ma non è mappato |
| Bonus Caccia | Caccia | `loop/gioco-caccia.m4a` | `caccia-tv.component.ts` in INTRO/PLAY/PAUSA |
| Bonus Cavallo | Base d'atto | `loop/atto-N.m4a` | `gioco-cavallo.m4a` esiste ma non è mappato |
| Bonus Casino | Silenzio | — | FF-10: nessun sottofondo |
| Classifica automatica (flash/fine atto) | Base d'atto | `loop/atto-N.m4a` | Q-05; a serata finita `gioco-casino-finale` |
| Classifica forzata dalla regia | Classifica | `loop/classifica.m4a` | `adminShowLeaderboard`; a serata finita `gioco-casino-finale` |
| Fine serata / classifica finale | Finale | `loop/gioco-casino-finale.m4a` | `isGameOver()` |
| Pausa TV | Stop con dissolvenza | — | `pauseBeds`: stop 0,6 s; loop di gioco 0,3 s |
| Ripresa TV | Riparte dal punto | — | `resumeBeds`: dissolvenza 1,5 s; loop dal punto salvato |

## Un solo letto per volta, dissolvenze, volumi

- **Un proprietario per canale**: `AudioChannels.setOwner` spegne con
  dissolvenza i loop del proprietario uscente (`OWNER_FADE_SECONDS = 0,45 s`) e
  lascia quelli del nuovo; `audio-channels.spec.ts` verifica che dopo un secondo
  resti solo il loop del nuovo gioco e che uscendo dalla TV non resti nulla.
- **Cambio sottofondo**: `AudioService.applyBed` confronta l'id; se è lo stesso
  file non riparte da capo (nessun salto udibile), altrimenti `startBed` fa
  dissolvenza incrociata di 1,5 s. `stopBed` usa 0,6 s.
- **Finestra di loop**: `findLoopWindow` cerca il punto di giunzione su una
  griglia grossa e raffina intorno al minimo (~5k campioni invece di ~780k a
  44,1 kHz); `SoundPlayer` cachea la finestra per `AudioBuffer`. Toglie dal
  montaggio della scena un blocco di ~50–100 ms a CPU 4×.
- **Volume**: `BED_LEVEL = 0,9`; Quiz e Indovina chi scendono di 6 dB con la
  domanda aperta (`bedDuckGain` = 0,501), gli altri no. I 21 loop sono a
  −23 LUFS (misurati −23,2…−22,9), picco vero massimo −3,5 dBFS.
- **Pausa/ripresa**: `pauseBeds` ferma sottofondo e loop (0,3–0,6 s) e ricorda
  la posizione; `resumeBeds` riparte dal punto. `audio-channels.spec.ts` copre
  pausa, ripresa e reset.
- **Ricarica TV**: lo stato del round arriva dal server; `setActBed` e
  `setGameBed` riapplicano il loop della fase. `caccia-c4.spec.ts` e
  `sette-mezzo-refresh.spec.ts` coprono il refresh.
- **Sblocco audio iPhone**: `AudioEngine` ascolta `pointerdown`, `keydown` e
  `touchstart` una volta sola e sblocca il contesto; `AudioService.unlock()`
  scalda anche gli effetti. Da verificare su WebKit iPhone (vedi sotto).

## Misure dei 21 loop

| Loop | Durata | LUFS | Picco vero | Silenzio iniziale |
| --- | --- | --- | --- | --- |
| `atto-1` | 60,0 s | −23,0 | −5,4 | 0 |
| `atto-2` | 60,0 s | −23,1 | −4,1 | 0 |
| `atto-3` | 60,0 s | −23,1 | −6,5 | 0 |
| `atto-4` | 60,0 s | −23,2 | −4,2 | 0 |
| `atto-5` | 60,0 s | −23,0 | −3,9 | 0 |
| `biglie` | 24,0 s | −23,2 | −9,2 | 0 |
| `classifica` | 117,0 s | −23,0 | −8,2 | 0 |
| `gioco-arena` | 60,0 s | −23,0 | −5,3 | 0 |
| `gioco-azzardo` | 60,0 s | −23,1 | −8,1 | 0 |
| `gioco-biglie` | 60,0 s | −23,0 | −4,5 | 0 |
| `gioco-bomba` | 102,934 s | −22,9 | −6,8 | 0 |
| `gioco-caccia` | 60,5 s | −23,1 | −4,5 | 0 |
| `gioco-casino-finale` | 60,0 s | −23,0 | −4,7 | 0 |
| `gioco-casino` | 117,0 s | −23,0 | −9,8 | 0,69 s |
| `gioco-cavallo` | 111,5 s | −23,0 | −8,8 | 0 |
| `gioco-sette-e-mezzo` | 60,0 s | −23,0 | −9,2 | 0 |
| `gioco-speed-rush` | 60,0 s | −23,0 | −5,0 | 0 |
| `gioco-tennis` | 98,769 s | −23,0 | −12,0 | 0 |
| `gioco-timeline` | 60,5 s | −23,0 | −3,5 | 0 |
| `gioco-ultima-spiaggia` | 60,0 s | −23,0 | −6,2 | 0 |
| `lobby` | 107,237 s | −23,0 | −11,1 | 0,719 s |

## Loop orfani

Non usati da nessuna fase di gioco (solo `audio-lab` e `BED_LOOPS`):

- `loop/gioco-cavallo.m4a`
- `loop/gioco-sette-e-mezzo.m4a`
- `loop/gioco-casino.m4a` (Casino è muto per scelta, FF-10)

`loop/gioco-caccia.m4a` è usato da `caccia-tv.component.ts`;
`loop/biglie.m4a` è usato dal rotolamento delle Biglie; `loop/classifica.m4a`
dalla classifica forzata; `loop/gioco-casino-finale.m4a` dalla classifica
finale.

## Verifiche eseguite

- `node scripts/audio/process-audio.mjs --check`: verde (80 file, 59 effetti,
  21 loop, `FONTI.txt` 80 righe).
- `loop-loudness.spec.ts` con `FFMPEG_PATH`: 2 test, 21 loop, tutti a −23 LUFS
  con picco vero massimo −3,5 dBFS.
- `audio-channels.spec.ts`, `audio.service.spec.ts`, `bed-map.spec.ts`,
  `bed-act-budget.spec.ts`: in `npm test`; `bed-map.spec.ts` verifica anche
  ogni gioco di `game-timings.ts` e i tre loop orfani noti.
- `npm run test:frontend`: 1336 test passati, 2 saltati (inclusi i test audio).
- `e2e/caccia-c4.spec.ts` (refresh TV/telefono): **passato** (16/12, gruppo
  Caccia: C-4 e C-4b). `e2e/sette-mezzo-refresh.spec.ts` (refresh TV/telefono):
  **passato** (16/12, 1 test con N-10, 4,1 min in gruppo).
- `e2e/azzardo-refresh.spec.ts` (refresh TV BET e REVEAL): **passato 2/2**
  consecutivi (16/12, 3,3 min con `--repeat-each=2`), dopo la correzione di
  `/games/active` con `current` (MT-B16); prima c'erano stati due timeout con
  la TV passata a `/games/3`.
- WebKit iPhone: `e2e/webkit/ff-01-02-04.spec.ts` (Bomba, Musica, Azzardo,
  fiches, pulsanti) su iPhone 14 e iPhone SE: **6/6 passati** (16/12,
  21,7 min). Lo sblocco audio al primo tocco è verificato nel codice
  (`AudioEngine` ascolta `pointerdown`, `keydown`, `touchstart`) e nei test
  unitari, non con audio udibile su un iPhone reale.

## Da ascoltare a mano

1. `lobby` e `gioco-casino`: il silenzio iniziale di ~0,7 s è voluto?
2. `gioco-caccia` e `gioco-timeline`: durata 60,5 s, salto di loop.
3. `gioco-cavallo`, `gioco-sette-e-mezzo`, `gioco-casino`: servono davvero?
4. Bilanciamento dei 21 loop a volume vero.
