# Crediti audio

> **Versione di gioco 4.0.0 — 5 dicembre 2026.**

Generato da `node scripts/audio/process-audio.mjs --credits`.
Non si modifica a mano: i dati vengono da `apps/frontend/public/assets/audio/FONTI.txt`
e le misure dai file elaborati (ffmpeg, EBU R128).

Quasi tutti i suoni sono registrazioni scelte da librerie con licenza
compatibile con un'app pubblica. Fanno eccezione gli effetti marcati
«Nostra» (gong del via, bong del countdown, transizione, gettoni,
racchetta, scoppio e miccia della bomba, quattro urti delle Biglie e i
13 suoni Game Boy della caccia) e i tredici sottofondi resi da
`scripts/audio/generate-loops.mjs`: sono la nostra sintesi renderizzata in
file con la stessa pipeline, quindi compaiono con licenza «Nostra».

## Licenze usate

- **Nostra (sintesi renderizzata)** — 31 file
- **Mixkit License** — 23 file
- **Nostra (sintesi Game Boy)** — 13 file
- **CC0** — 7 file
- **Mixkit Stock Music Free License** — 6 file

## Effetti (59)

| File | Titolo | Autore | Licenza | Durata | Peso | LUFS | Picco |
|---|---|---|---|---|---|---|---|
| `interface/countdownTick.m4a` | Tick 001 | Kenney | CC0 | 0.0 s | 2 KB | — (vedi picco) | -3.1 dBFS |
| `interface/countdownBong.m4a` | Bong di fine countdown | quizzOne | Nostra (sintesi renderizzata) | 0.5 s | 7 KB | -16 | -3.9 dBFS |
| `interface/join.m4a` | Select 004 | Kenney | CC0 | 0.4 s | 5 KB | — (vedi picco) | -3.2 dBFS |
| `interface/tick.m4a` | Tick 002 | Kenney | CC0 | 0.0 s | 1 KB | — (vedi picco) | -3.4 dBFS |
| `interface/slotSpin.m4a` | Rullo da slot — tick | quizzOne | Nostra (sintesi renderizzata) | 0.1 s | 2 KB | — (vedi picco) | -2.2 dBFS |
| `interface/slotStop.m4a` | Rullo da slot — stop | quizzOne | Nostra (sintesi renderizzata) | 0.3 s | 4 KB | — (vedi picco) | -1.3 dBFS |
| `interface/slotWin.m4a` | Rullo da slot — scelta | quizzOne | Nostra (sintesi renderizzata) | 0.9 s | 11 KB | -15 | -3.1 dBFS |
| `interface/rankReveal-1.m4a` | Magic sparkle whoosh | Mixkit | Mixkit License | 1.5 s | 19 KB | -15.8 | -6 dBFS |
| `interface/rankReveal-2.m4a` | Cinematic trailer riser | Mixkit | Mixkit License | 1.5 s | 20 KB | -16.4 | -2.8 dBFS |
| `interface/whoosh.m4a` | Transizione di schermata | quizzOne | Nostra (sintesi renderizzata) | 0.9 s | 16 KB | -18.5 | -4.2 dBFS |
| `interface/confirm.m4a` | Confirmation 001 | Kenney | CC0 | 0.3 s | 5 KB | — (vedi picco) | -3.8 dBFS |
| `interface/error.m4a` | Error 004 | Kenney | CC0 | 0.1 s | 3 KB | — (vedi picco) | -2.4 dBFS |
| `gioco/gong.m4a` | Gong del via | quizzOne | Nostra (sintesi renderizzata) | 0.3 s | 6 KB | — (vedi picco) | -4.4 dBFS |
| `gioco/correct.m4a` | Alert quick chime | Mixkit | Mixkit License | 0.8 s | 11 KB | -15.8 | -2.5 dBFS |
| `gioco/wrong.m4a` | Wrong answer bass buzzer | Mixkit | Mixkit License | 1.5 s | 19 KB | -16.1 | -2.4 dBFS |
| `gioco/timeUp.m4a` | Basketball buzzer | Mixkit | Mixkit License | 1.7 s | 22 KB | -15.6 | -5.7 dBFS |
| `gioco/reveal.m4a` | Epic movie trailer whoosh impact | Mixkit | Mixkit License | 3.0 s | 37 KB | -16 | -4.3 dBFS |
| `gioco/elimination.m4a` | Sad game over trombone | Mixkit | Mixkit License | 2.0 s | 25 KB | -15.9 | -5.7 dBFS |
| `gioco/uuuh.m4a` | Crowd disappointment long boo | Mixkit | Mixkit License | 2.0 s | 25 KB | -15.9 | -5.9 dBFS |
| `gioco/bombSiren.m4a` | Police siren | Mixkit | Mixkit License | 4.0 s | 50 KB | -16 | -5.8 dBFS |
| `gioco/fuse.m4a` | Miccia della bomba | quizzOne | Nostra (sintesi renderizzata) | 1.7 s | 32 KB | -17.3 | -2.4 dBFS |
| `gioco/coins.m4a` | Gettoni che cadono | quizzOne | Nostra (sintesi renderizzata) | 0.8 s | 10 KB | -18.8 | -2 dBFS |
| `gioco/explosion.m4a` | Scoppio della Bomba | quizzOne | Nostra (sintesi renderizzata) | 0.5 s | 9 KB | -16.9 | -4.4 dBFS |
| `gioco/musicaScratchIn.m4a` | Musica — testina sul solco | quizzOne | Nostra (sintesi renderizzata) | 0.4 s | 6 KB | -17.7 | -3 dBFS |
| `gioco/musicaScratchOut.m4a` | Musica — fine ascolto, sollevamento | quizzOne | Nostra (sintesi renderizzata) | 0.6 s | 13 KB | -16.7 | -3.6 dBFS |
| `gioco/racket.m4a` | Colpo di racchetta | quizzOne | Nostra (sintesi renderizzata) | 0.1 s | 3 KB | — (vedi picco) | -9.1 dBFS |
| `gioco/marbleHit.m4a` | Urti delle Biglie — biglia contro biglia | quizzOne | Nostra (sintesi renderizzata) | 0.2 s | 4 KB | — (vedi picco) | -3.2 dBFS |
| `gioco/marbleWall.m4a` | Urti delle Biglie — biglia contro muro | quizzOne | Nostra (sintesi renderizzata) | 0.3 s | 5 KB | — (vedi picco) | -3.3 dBFS |
| `gioco/marbleSurfaceHard.m4a` | Urti delle Biglie — fondo duro | quizzOne | Nostra (sintesi renderizzata) | 0.2 s | 3 KB | — (vedi picco) | -4.1 dBFS |
| `gioco/marbleSurfaceSoft.m4a` | Urti delle Biglie — fondo morbido | quizzOne | Nostra (sintesi renderizzata) | 0.4 s | 6 KB | — (vedi picco) | -2.7 dBFS |
| `gioco/bell.m4a` | Service bell | Mixkit | Mixkit License | 0.4 s | 6 KB | -15.5 | -2.2 dBFS |
| `casino/rouletteTicks.m4a` | Balin in casino roulette | Mixkit | Mixkit License | 8.0 s | 98 KB | -15.9 | -4 dBFS |
| `casino/rouletteLanding.m4a` | Casino Roulette ball | Mixkit | Mixkit License | 2.0 s | 26 KB | -16.5 | -2.2 dBFS |
| `sala/applause.m4a` | Small group cheer and applause | Mixkit | Mixkit License | 5.0 s | 62 KB | -15.7 | -3.7 dBFS |
| `sala/drumroll.m4a` | Tension and suspense drum roll | Mixkit | Mixkit License | 10.0 s | 120 KB | -16.1 | -2 dBFS |
| `sala/podium.m4a` | Grand brass fanfare | Mixkit | Mixkit License | 4.0 s | 49 KB | -16.4 | -2 dBFS |
| `sala/podiumReveal-3.m4a` | Successful horns fanfare | Mixkit | Mixkit License | 2.0 s | 26 KB | -16 | -2.5 dBFS |
| `sala/podiumReveal-2.m4a` | Medieval show fanfare announcement | Mixkit | Mixkit License | 2.0 s | 25 KB | -15.4 | -4.4 dBFS |
| `sala/podiumReveal-1.m4a` | Trumpet fanfare | Mixkit | Mixkit License | 2.5 s | 31 KB | -16.1 | -4 dBFS |
| `bonus/bonusEntrance-1.m4a` | Slot machine win alert | Mixkit | Mixkit License | 1.8 s | 23 KB | -16.1 | -4.4 dBFS |
| `bonus/bonusEntrance-2.m4a` | Card shuffle | Kenney | CC0 | 3.1 s | 38 KB | -16.5 | -0.9 dBFS |
| `bonus/bonusEntrance-3.m4a` | Dice throw 1 | Kenney | CC0 | 0.3 s | 5 KB | — (vedi picco) | -2.7 dBFS |
| `bonus/bonusEntrance-4.m4a` | Horse fast gallop on a concrete surface | Mixkit | Mixkit License | 3.5 s | 45 KB | -16.4 | -1.9 dBFS |
| `bonus/bonusEntrance-5.m4a` | Casino winning reward | Mixkit | Mixkit License | 3.5 s | 43 KB | -16.1 | -6.2 dBFS |
| `attesa/heartbeat.m4a` | Heartbeat medium speed | Mixkit | Mixkit License | 2.0 s | 25 KB | -16 | -2.3 dBFS |
| `attesa/clock.m4a` | Clock ticker single | Mixkit | Mixkit License | 0.5 s | 8 KB | -24.5 | -3.2 dBFS |
| `caccia/caccia-scelta.m4a` | Caccia — blip di selezione | quizzOne | Nostra (sintesi Game Boy) | 0.2 s | 3 KB | — (vedi picco) | -2.8 dBFS |
| `caccia/caccia-conferma.m4a` | Caccia — jingle di conferma | quizzOne | Nostra (sintesi Game Boy) | 0.6 s | 8 KB | -11.8 | -3 dBFS |
| `caccia/caccia-passo-1.m4a` | Caccia — passo A | quizzOne | Nostra (sintesi Game Boy) | 0.1 s | 2 KB | — (vedi picco) | -3.5 dBFS |
| `caccia/caccia-passo-2.m4a` | Caccia — passo B | quizzOne | Nostra (sintesi Game Boy) | 0.1 s | 2 KB | — (vedi picco) | -2.4 dBFS |
| `caccia/caccia-muro.m4a` | Caccia — colpo sul muro | quizzOne | Nostra (sintesi Game Boy) | 0.2 s | 3 KB | — (vedi picco) | -3 dBFS |
| `caccia/caccia-caldo.m4a` | Caccia — caldo/freddo | quizzOne | Nostra (sintesi Game Boy) | 0.1 s | 3 KB | — (vedi picco) | -2.1 dBFS |
| `caccia/caccia-tesoro-50.m4a` | Caccia — tesoro 50 | quizzOne | Nostra (sintesi Game Boy) | 0.3 s | 5 KB | — (vedi picco) | -3.4 dBFS |
| `caccia/caccia-tesoro-100.m4a` | Caccia — tesoro 100 | quizzOne | Nostra (sintesi Game Boy) | 0.4 s | 6 KB | -12.8 | -3.1 dBFS |
| `caccia/caccia-tesoro-200.m4a` | Caccia — tesoro 200 | quizzOne | Nostra (sintesi Game Boy) | 0.9 s | 12 KB | -12.4 | -3 dBFS |
| `caccia/caccia-x.m4a` | Caccia — X sulla TV | quizzOne | Nostra (sintesi Game Boy) | 0.6 s | 9 KB | -13.7 | -3.2 dBFS |
| `caccia/caccia-via.m4a` | Caccia — 3-2-1 via | quizzOne | Nostra (sintesi Game Boy) | 1.0 s | 16 KB | -19.1 | -2.7 dBFS |
| `caccia/caccia-ultimi10.m4a` | Caccia — ultimi dieci secondi | quizzOne | Nostra (sintesi Game Boy) | 0.9 s | 16 KB | -22.7 | -3.1 dBFS |
| `caccia/caccia-fine.m4a` | Caccia — fine partita | quizzOne | Nostra (sintesi Game Boy) | 1.8 s | 23 KB | -17.6 | -2.4 dBFS |

## Sottofondi (21)

| File | Brano | Autore | Licenza | Durata | Peso | LUFS | Salto di loop |
|---|---|---|---|---|---|---|---|
| `loop/atto-1.m4a` | Aperitivo — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 880 KB | -23 | 0.6% |
| `loop/atto-2.m4a` | Si scalda — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 985 KB | -23.1 | 0.1% |
| `loop/atto-3.m4a` | Notte di sala — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 850 KB | -23.1 | 2.2% |
| `loop/atto-4.m4a` | Sale l’energia — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 878 KB | -23.2 | 0.6% |
| `loop/atto-5.m4a` | Finale — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 867 KB | -23 | 0.3% |
| `loop/gioco-casino.m4a` | Groovy Jazz — Francisco Alvear | Francisco Alvear | Mixkit Stock Music Free License | 117.0 s | 1.84 MB | -23 | 1.2% |
| `loop/gioco-bomba.m4a` | Epical Drums 01 — Grigoriy Nuzhny | Grigoriy Nuzhny | Mixkit Stock Music Free License | 102.9 s | 931 KB | -22.9 | 0.4% |
| `loop/gioco-tennis.m4a` | Sports Rock — Ahjay Stelino | Ahjay Stelino | Mixkit Stock Music Free License | 98.8 s | 1.57 MB | -23 | 0.2% |
| `loop/gioco-cavallo.m4a` | Comical — Ahjay Stelino | Ahjay Stelino | Mixkit Stock Music Free License | 111.5 s | 1.78 MB | -23 | 0.2% |
| `loop/lobby.m4a` | Upbeat Jazz — Francisco Alvear | Francisco Alvear | Mixkit Stock Music Free License | 107.2 s | 1.65 MB | -23 | 0.1% |
| `loop/classifica.m4a` | Feeling Happy — Ahjay Stelino | Ahjay Stelino | Mixkit Stock Music Free License | 117.0 s | 1.85 MB | -23 | 1.1% |
| `loop/gioco-arena.m4a` | Arena — Scontro — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 832 KB | -23 | 0.2% |
| `loop/gioco-speed-rush.m4a` | Speed Rush — Corsa — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 897 KB | -23 | 0% |
| `loop/gioco-biglie.m4a` | Biglie — Corsa allegra — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 856 KB | -23 | 0.8% |
| `loop/gioco-timeline.m4a` | Timeline — Orologeria — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 868 KB | -23.1 | 2.8% |
| `loop/gioco-ultima-spiaggia.m4a` | Ultima spiaggia — Tensione — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 866 KB | -23 | 2.1% |
| `loop/gioco-azzardo.m4a` | Azzardo — Lounge da tavolo — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 834 KB | -23.1 | 0.3% |
| `loop/gioco-caccia.m4a` | Caccia al tesoro — Sala giochi — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.5 s | 989 KB | -23.1 | 0% |
| `loop/gioco-sette-e-mezzo.m4a` | Sette e Mezzo — Jazz lento — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 847 KB | -23 | 1.1% |
| `loop/gioco-casino-finale.m4a` | Casino — Finale — quizzOne | quizzOne | Nostra (sintesi renderizzata) | 60.0 s | 845 KB | -23 | 0.9% |
| `loop/biglie.m4a` | Rotolamento delle Biglie | quizzOne | Nostra (sintesi renderizzata) | 24.0 s | 381 KB | -23.2 | 2.8% |

Il salto di loop è la differenza fra l'ultimo e il primo campione sul confine:
sotto il 8% non si sente; sopra, il giro va rifilato a orecchio.

## Provenienza

- `interface/countdownTick.m4a` — Tick 001: <https://kenney.nl/assets/interface-sounds>
- `interface/countdownBong.m4a` — Bong di fine countdown: <https://github.com/psiep8/pub_game_FE>
- `interface/join.m4a` — Select 004: <https://kenney.nl/assets/interface-sounds>
- `interface/tick.m4a` — Tick 002: <https://kenney.nl/assets/interface-sounds>
- `interface/slotSpin.m4a` — Rullo da slot — tick: <https://github.com/psiep8/pub_game_FE>
- `interface/slotStop.m4a` — Rullo da slot — stop: <https://github.com/psiep8/pub_game_FE>
- `interface/slotWin.m4a` — Rullo da slot — scelta: <https://github.com/psiep8/pub_game_FE>
- `interface/rankReveal-1.m4a` — Magic sparkle whoosh: <https://mixkit.co/free-sound-effects/whoosh/>
- `interface/rankReveal-2.m4a` — Cinematic trailer riser: <https://mixkit.co/free-sound-effects/riser/>
- `interface/whoosh.m4a` — Transizione di schermata: <https://github.com/psiep8/pub_game_FE>
- `interface/confirm.m4a` — Confirmation 001: <https://kenney.nl/assets/interface-sounds>
- `interface/error.m4a` — Error 004: <https://kenney.nl/assets/interface-sounds>
- `gioco/gong.m4a` — Gong del via: <https://github.com/psiep8/pub_game_FE>
- `gioco/correct.m4a` — Alert quick chime: <https://mixkit.co/free-sound-effects/chime/>
- `gioco/wrong.m4a` — Wrong answer bass buzzer: <https://mixkit.co/free-sound-effects/buzzer/>
- `gioco/timeUp.m4a` — Basketball buzzer: <https://mixkit.co/free-sound-effects/buzzer/>
- `gioco/reveal.m4a` — Epic movie trailer whoosh impact: <https://mixkit.co/free-sound-effects/whoosh/>
- `gioco/elimination.m4a` — Sad game over trombone: <https://mixkit.co/free-sound-effects/sad-trombone/>
- `gioco/uuuh.m4a` — Crowd disappointment long boo: <https://mixkit.co/free-sound-effects/boo/>
- `gioco/bombSiren.m4a` — Police siren: <https://mixkit.co/free-sound-effects/siren/>
- `gioco/fuse.m4a` — Miccia della bomba: <https://github.com/psiep8/pub_game_FE>
- `gioco/coins.m4a` — Gettoni che cadono: <https://github.com/psiep8/pub_game_FE>
- `gioco/explosion.m4a` — Scoppio della Bomba: <https://github.com/psiep8/pub_game_FE>
- `gioco/musicaScratchIn.m4a` — Musica — testina sul solco: <https://github.com/psiep8/pub_game_FE>
- `gioco/musicaScratchOut.m4a` — Musica — fine ascolto, sollevamento: <https://github.com/psiep8/pub_game_FE>
- `gioco/racket.m4a` — Colpo di racchetta: <https://github.com/psiep8/pub_game_FE>
- `gioco/marbleHit.m4a` — Urti delle Biglie — biglia contro biglia: <https://github.com/psiep8/pub_game_FE>
- `gioco/marbleWall.m4a` — Urti delle Biglie — biglia contro muro: <https://github.com/psiep8/pub_game_FE>
- `gioco/marbleSurfaceHard.m4a` — Urti delle Biglie — fondo duro: <https://github.com/psiep8/pub_game_FE>
- `gioco/marbleSurfaceSoft.m4a` — Urti delle Biglie — fondo morbido: <https://github.com/psiep8/pub_game_FE>
- `gioco/bell.m4a` — Service bell: <https://mixkit.co/free-sound-effects/bell/>
- `casino/rouletteTicks.m4a` — Balin in casino roulette: <https://mixkit.co/free-sound-effects/roulette/>
- `casino/rouletteLanding.m4a` — Casino Roulette ball: <https://mixkit.co/free-sound-effects/roulette/>
- `sala/applause.m4a` — Small group cheer and applause: <https://mixkit.co/free-sound-effects/applause/>
- `sala/drumroll.m4a` — Tension and suspense drum roll: <https://mixkit.co/free-sound-effects/drum-roll/>
- `sala/podium.m4a` — Grand brass fanfare: <https://mixkit.co/free-sound-effects/fanfare/>
- `sala/podiumReveal-3.m4a` — Successful horns fanfare: <https://mixkit.co/free-sound-effects/fanfare/>
- `sala/podiumReveal-2.m4a` — Medieval show fanfare announcement: <https://mixkit.co/free-sound-effects/fanfare/>
- `sala/podiumReveal-1.m4a` — Trumpet fanfare: <https://mixkit.co/free-sound-effects/fanfare/>
- `bonus/bonusEntrance-1.m4a` — Slot machine win alert: <https://mixkit.co/free-sound-effects/casino/>
- `bonus/bonusEntrance-2.m4a` — Card shuffle: <https://kenney.nl/assets/casino-audio>
- `bonus/bonusEntrance-3.m4a` — Dice throw 1: <https://kenney.nl/assets/casino-audio>
- `bonus/bonusEntrance-4.m4a` — Horse fast gallop on a concrete surface: <https://mixkit.co/free-sound-effects/horse/>
- `bonus/bonusEntrance-5.m4a` — Casino winning reward: <https://mixkit.co/free-sound-effects/casino/>
- `attesa/heartbeat.m4a` — Heartbeat medium speed: <https://mixkit.co/free-sound-effects/heartbeat/>
- `attesa/clock.m4a` — Clock ticker single: <https://mixkit.co/free-sound-effects/clock/>
- `caccia/caccia-scelta.m4a` — Caccia — blip di selezione: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-conferma.m4a` — Caccia — jingle di conferma: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-passo-1.m4a` — Caccia — passo A: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-passo-2.m4a` — Caccia — passo B: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-muro.m4a` — Caccia — colpo sul muro: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-caldo.m4a` — Caccia — caldo/freddo: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-tesoro-50.m4a` — Caccia — tesoro 50: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-tesoro-100.m4a` — Caccia — tesoro 100: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-tesoro-200.m4a` — Caccia — tesoro 200: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-x.m4a` — Caccia — X sulla TV: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-via.m4a` — Caccia — 3-2-1 via: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-ultimi10.m4a` — Caccia — ultimi dieci secondi: <https://github.com/psiep8/pub_game_FE>
- `caccia/caccia-fine.m4a` — Caccia — fine partita: <https://github.com/psiep8/pub_game_FE>
- `loop/atto-1.m4a` — Aperitivo — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/atto-2.m4a` — Si scalda — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/atto-3.m4a` — Notte di sala — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/atto-4.m4a` — Sale l’energia — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/atto-5.m4a` — Finale — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-casino.m4a` — Groovy Jazz — Francisco Alvear: <https://mixkit.co/free-stock-music/lounge/>
- `loop/gioco-bomba.m4a` — Epical Drums 01 — Grigoriy Nuzhny: <https://mixkit.co/free-stock-music/percussion-trailer/>
- `loop/gioco-tennis.m4a` — Sports Rock — Ahjay Stelino: <https://mixkit.co/free-stock-music/rock/>
- `loop/gioco-cavallo.m4a` — Comical — Ahjay Stelino: <https://mixkit.co/free-stock-music/children/>
- `loop/lobby.m4a` — Upbeat Jazz — Francisco Alvear: <https://mixkit.co/free-stock-music/jazz/>
- `loop/classifica.m4a` — Feeling Happy — Ahjay Stelino: <https://mixkit.co/free-stock-music/children/>
- `loop/gioco-arena.m4a` — Arena — Scontro — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-speed-rush.m4a` — Speed Rush — Corsa — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-biglie.m4a` — Biglie — Corsa allegra — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-timeline.m4a` — Timeline — Orologeria — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-ultima-spiaggia.m4a` — Ultima spiaggia — Tensione — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-azzardo.m4a` — Azzardo — Lounge da tavolo — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-caccia.m4a` — Caccia al tesoro — Sala giochi — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-sette-e-mezzo.m4a` — Sette e Mezzo — Jazz lento — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/gioco-casino-finale.m4a` — Casino — Finale — quizzOne: <https://github.com/psiep8/pub_game_FE>
- `loop/biglie.m4a` — Rotolamento delle Biglie: <https://github.com/psiep8/pub_game_FE>

## Totale

80 file, 23.06 MB. Effetti: bersaglio -16 LUFS con picco ≤ -1 dBTP; sottofondi a -23 LUFS con picco ≤ -1.5 dBTP.

I suoni sotto 1,2 s sono normalizzati sul picco a −3 dBFS, non sul LUFS:
sono troppo corti perché la misura integrata abbia senso, quindi in tabella
mostrano «—» e vale il picco. Sui suoni con molta cresta (un riser, un galoppo)
entra una compressione leggera; dove anche quella non basta, il valore in
tabella è quello misurato davvero, non quello richiesto.

Sostituire un suono = sostituire il file con lo stesso nome e rigenerare i crediti.
