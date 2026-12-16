# Round — Karaoke

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Prova vera con 4 telefoni,
> TV e regia (`e2e/autotest/karaoke.spec.ts`, Chromium, dev server, 3,6 min).
> Dati in `docs/test-autonomo/dati/karaoke-media.json`.

## Esito

**Passato**: 5 manche su 4 tavoli, testo sincronizzato, clip vera, gettone,
verdetto, punti, finale.

| Manche | Brano | Artista | Punti | Righe | Stop | Esito |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Luce (tramonti a nord est) | Elisa | 100 | 9 | 21,36 s (riga 6) | CORRECT, ATLANTE +100 |
| 2 | Gli ostacoli del cuore | Elisa | 150 | 8 | 22,76 s (riga 5) | CORRECT, BOREALE +150 |
| 3 | Gianna | Rino Gaetano | 200 | 7 | 22,00 s (riga 4) | CORRECT, CASSIOPEA +200 |
| 4 | Rolling Stones | Achille Lauro | 250 | 15 | 24,48 s (riga 11) | CORRECT, DRAGO +250 |
| 5 | L'anno che verrà | Lucio Dalla | 300 | 8 | 23,37 s (riga 5) | CORRECT, ATLANTE +300 |

Classifica finale: ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150.
La regola è quella del codice: punti per posizione della manche
(100/150/200/250/300), non per brano.

## Cosa è stato verificato

- **Avvio con un comando**: `startBonus(admin, 'KARAOKE')` dalla regia; la TV
  entra in `BONUS_KARAOKE` e i telefoni mostrano il bonus.
- **Sincronizzazione**: la clip parte da 0, `currentTime` avanza, la TV mostra
  le righe sincronizzate; allo stop la clip è in pausa e il testo resta.
- **Clip**: tutte e 5 le clip durano 30 s, risposta HTTP 206 (range), nessun
  errore audio, `audioBlocked: false`.
- **Un solo brano alla volta**: la clip della manche precedente è ferma prima
  di far partire la successiva; a fine serata `phase: FINALE`, `paused: true`,
  `currentTime: 30`.
- **TV e telefono coerenti**: titolo, artista, manche e punti coincidono tra
  regia, TV e telefono; il microfono va a chi prenota; il verdetto assegna i
  punti una volta sola.
- **Testo mancante**: il server filtra i brani con `testiPronti`; se non ce ne
  sono almeno 5, la TV mostra «KARAOKE NON PARTE: nessuna manche con testi e
  audio pronti» e il bonus passa al successivo dopo 2,5 s (FF-03).
- **Clip mancante**: corretta in questa sessione. Prima un errore di
  caricamento della clip lasciava la manche ferma sul primo fotogramma; ora
  `skipMissingClip()` mostra «CLIP NON DISPONIBILE: «titolo» saltata», ferma la
  clip e passa alla manche dopo (o alla finale). Test unitario aggiunto in
  `karaoke-bonus.component.spec.ts`.
- **Pausa/ripresa**: il checkpoint del bonus contiene fase, manche, stop,
  tentativi, microfono, esclusi e punteggi; `karaoke-bonus.component.spec.ts`
  copre la ripresa da `STEAL` e da `JUDGE`. La pausa TV ferma il conto e la
  clip; la ripresa non fa saltare la clip avanti.
- **Riavvio server / ricarica TV**: non provati in questa sessione. Il
  checkpoint è salvato sul server a ogni cambio di fase; la TV ricarica lo
  stato dal server. Da provare in sala o con un test dedicato.

## Cosa non è stato verificato

- Ascolto reale delle clip e del missaggio voce/musica (non possibile da qui).
- Riavvio del server a metà manche e ricarica della TV durante il Karaoke.
- iPhone/Safari reale: sblocco audio al primo tocco e blocco schermo.
- Testo mancante su una singola manche (il server non la sceglie; il caso è
  coperto dal filtro e dal messaggio TV, non da un E2E dedicato).

## Da ascoltare a mano

1. Bilanciamento clip/voce e volume del Karaoke rispetto agli altri bonus.
2. Stop della clip: il punto scelto (21–24 s) lascia due righe da cantare?
3. Il silenzio dopo il verdetto e la ripresa della clip per chi indovina.
