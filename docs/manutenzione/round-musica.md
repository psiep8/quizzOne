# Round — Musica

> **Versione di gioco 4.0.8 — 19 dicembre 2026 (NF-02).** 5 manche da 30 s di
> ascolto continuo, 16 s di reveal + 1,8 s di fade-out + 1,5 s di respiro fra
> le manche (0,3 s di fade-in sul brano dopo), storpiatura 0–8/8–20/20–30 s,
> 11 temi (3 ere + 8 famiglie), 386 brani.

## Cosa dice il codice

- `GAME_TIMINGS.MUSIC`: 5 manche, `listenSeconds: [30]`, `revealSeconds: 16`, `fadeOutSeconds: 1.8`, `breathSeconds: 1.5`, `fadeInSeconds: 0.3`; `MUSIC_ROUND_SECONDS` = 245 s.
- Fasi `MusicMode`: `LISTEN` 30 s → `REVEAL` 16 s → `FADE` 1,8 s → `BREATH` 1,5 s (solo fra le manche, non dopo la quinta) → prossima `LISTEN`. `revealed` resta vero in `REVEAL`, `FADE` e `BREATH`.
- Audio NF-02: un solo elemento audio e il gain della catena Web Audio della TV (`song.component.ts`). A fine reveal `curvaFadeOutDb` (257 punti, lineare in dB da 0 a −60 dB, ultimo punto 0 esatto) scorre sul gain esistente; in `BREATH` il solo letto d'atto risale via `AudioService.startMusicBreath()`/`stopMusicBreath()`; il brano dopo parte con `fadeInSeconds` (0,3 s) da 0,0001 a 1. Pausa/ripresa e ricarica TV nel fade riprendono dal punto salvato (`phaseRemainingMs` nel checkpoint) con 20 ms di rampa dal silenzio.
- Avanzamento manche: dopo la conferma giusta la TV non programma un proprio timeout; `MusicMode` apre la manche successiva solo dopo reveal, fade e respiro (o chiude il round dopo il fade della quinta). La TV riallinea round (`PLAYING`), timer e `START_VOTING` dal callback locale `onBroadcast` (`MUSIC_PHASE`), senza dipendere dall'eco WebSocket, che resta solo come ripiego. Un unico timer annullabile legato alla manche corrente evita salti su avanzamenti manuali o scadenze (MT-B32).
- Storpiatura: `musica-storpiatura.ts` applica la curva 0–8 s (massima),
  8–20 s (media), 20–30 s (pulita); `?storpiatura=0` la spegne.
- Punti: +200 per risposta giusta, −50 per risposta sbagliata; il secondo
  ascolto non cambia i punti.
- La soluzione (titolo, artista, anno, opera, campagna) è nei dati della TV
  solo dopo il reveal; il payload del telefono non la contiene
  (`MusicCampaignPayloadTest`).
- Un solo brano alla volta: `song.component.ts` ricrea il grafo audio solo se
  cambia il brano; la clip parte da `startAt` (M-05) e l'offset di ripresa si
  somma.
- `startAt`: `start-at-musica.mjs` ha trovato «Naruto Shippuden» con 1,3 s di
  silenzio iniziale → `startAt` 1,6 in `DOMANDE-DA-REVISIONARE.md`.

## Verifiche eseguite

- `npm run test:frontend`: 1336 test passati, inclusi `music.mode.spec.ts`,
  `musica-storpiatura.spec.ts`, `music-work.spec.ts`,
  `music-pubblicita.spec.ts`.
- `check:musica-audio`: 386 brani con file; `check:musica-soluzioni`: 53
  Colonne sonore, 30 Pubblicità.
- `e2e/autotest/mirati.spec.ts` (Musica): prenotazione, giusto/sbagliato,
  malus, secondo ascolto, refresh del telefono. Il test aspettava una fase
  `BUZZ` che Musica non ha: corretto in `LISTEN` + `buzzing` (MT-doc-21).
  Nuova esecuzione 17/12: 2/2 test passati in 6,6 min (PRENOTAZIONI 3,8 min),
  Musica 5/5 con un solo avanzamento dopo la conferma giusta.
- `e2e/musica-11-temi.spec.ts`: un tema per volta con `QUIZZONE_MUSIC_THEME`.
- `e2e/musica-5-manche.spec.ts`, `musica-colonne-sonore.spec.ts`,
  `musica-pubblicita.spec.ts`, `musica-storpiatura.spec.ts`,
  `musica-vinile.spec.ts`: da eseguire.

## Esito delle prove

`e2e/autotest/mirati.spec.ts` — test PRENOTAZIONI: **passato** (3,8 min,
4 telefoni, TV e regia; esecuzione 17/12). Dati in `docs/test-autonomo/dati/mirati-musica.json`.

| Manche | Prenotazione | Esito | Punti |
| --- | --- | --- | --- |
| 1 | PREN-A (due telefoni insieme, poi ripetizioni) | sbagliata | PREN-A −50, secondo ascolto |
| 2 | PREN-C | giusta | PREN-C +200 |
| 3 | PREN-D | sbagliata | PREN-D −50 |
| 4 | nessuno | ascolto scaduto | 0 |
| 5 | PREN-A | giusta | PREN-A +200; refresh `LOCKED` |

- Manche 1: una sola prenotazione registrata, il perdente non ha più il
  pulsante (schermata d'attesa), le ripetizioni non cambiano il vincitore,
  la sbagliata costa −50 e riapre l'ascolto.
- Manche 2: +200 per la risposta giusta.
- Manche 3: la sbagliata ora arriva davvero alla TV e costa −50 (prima il
  test la perdeva per la corsa col timer del reveal).
- Manche 5 (MT-B11, **corretto il 17/12**): il test lascia alla TV
  l'avanzamento automatico dopo la risposta giusta e aspetta la manche esatta
  in `LISTEN` prima di cliccare. PREN-A prenota, vince e prende +200; dopo il
  refresh risulta `LOCKED`. La causa era un `START_VOTING` in ritardo del timer
  del reveal che azzerava `buzzedPlayer` in regia.
- Doppio avanzamento (MT-B32, **corretto il 17/12**): `confirmCorrect` non
  programma più `nextManche` per Musica; il reveal di 8 s della modalità resta
  l'unica sorgente e la TV si riallinea dal callback locale `onBroadcast`
  (`MUSIC_PHASE`), senza dipendere dall'eco WebSocket. Prova TV: manche 2 a
  ~8,1 s, un solo avanzamento, secondo telefono riarmato e vincitore `PREN-B`
  (`2763855b`).

### Altre prove Musica (Chromium, 16 dicembre)

- `e2e/musica-5-manche.spec.ts` — **passato** (5,2 min totali del gruppo):
  round 1/4, cinque manche, prenotazione a ogni manche, cinque brani distinti,
  reveal con titolo e artista, nessun «IN PAUSA» sul telefono durante
  l'introduzione, chiusura automatica e passaggio al Quiz.
- `e2e/musica-storpiatura.spec.ts` — **passato**. Curva misurata a
  0/4/8/14/20/28 s: filtro 650 Hz fino a 8 s (shelf 9→8 dB, drive 4→3),
  poi 1511 Hz a 14 s (shelf 5,5, wet 0,39), 3495 Hz a 20 s (shelf 3,
  wet 0,18, wobble ≈0), 18 kHz a 28 s (shelf 0, wet 0, drive 0).
  Frame: 239 frame, `framesOver50 = 0`, `framesOver100 = 0`, frame peggiore
  33 ms, 0 long task.
- `e2e/musica-vinile.spec.ts` — **passato**: disco, braccio e anelli girano,
  pausa dalla dock e ripresa, 245 frame a CPU 4×, oltre 50 ms: 0.
- `e2e/musica-colonne-sonore.spec.ts` (T-5) — **passato** (1,3 min) con
  `QUIZZONE_MUSIC_THEME="Colonne sonore"`: la TV chiede e rivela l'opera, il
  telefono non riceve la soluzione.
- `e2e/musica-pubblicita.spec.ts` (F-2) — **passato** (1,3 min) con
  `QUIZZONE_MUSIC_THEME="Pubblicità"`: la TV chiede lo spot, il telefono non
  riceve la campagna.
- **11 temi** — `python scripts/e2e/musica-11-temi.py --no-push`, 11/11 verdi
  (1,3–1,5 min per tema, 2 manche per tema = 22 manche). Report aggiornato in
  `docs/test-autonomi/MUSICA-11-TEMI.md` + `results/*.json`. Per ogni tema:
  brano HTTP 200 e in riproduzione dopo 0,4–0,5 s, copertina naturale 600/1000
  con blur 26 all'ascolto e 0 al reveal, tasto prenota abilitato, soluzione
  uguale tra regia e TV, verdetto che non copre il reveal.
  **Nota:** in alcuni temi (Anni '70-'80, Anni '90-2000, …) la console TV
  registra `409 POST /games/{id}/tv-state` (`stale-checkpoint`): corsa fra due
  checkpoint, il server rifiuta quello vecchio e non si perde stato. È un
  rumore noto (MT-B14), non un controllo rosso.
- `startAt`: il silenzio iniziale dei quattro brani è in MT-B03; il report
  misura il tempo di riproduzione (0,4–0,5 s) non il ritardo dall'ordine di
  partire. La clip della manche dura 30 s e finisce con la fase `REVEAL`
  (verificato dal codice e dai test unitari; non misurato al millisecondo).

## Cosa non è stato verificato

- Ascolto reale della storpiatura e del mixaggio.
- Tutti gli 11 temi sono stati eseguiti il 16/12/2026 (11/11 verdi, 2 manche
  per tema): il limite resta 2 manche su 5 per tema, non l'intero round.
- `startAt` degli altri tre brani con silenzio iniziale (in backlog).

## Cosa non è stato verificato

- Ascolto reale della storpiatura e del missaggio.
- Tutti gli 11 temi in un'unica passata (lo spec ne prova uno per esecuzione).
- `startAt` degli altri tre brani con silenzio iniziale (in backlog).
