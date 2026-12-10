# Bonus Karaoke — tre giri completi

Aggiornato: **10/12/2026 15:48**. Test: `e2e/autotest/karaoke.spec.ts`; quattro tavoli, cinque manche, classifica finale.

Ogni giro controlla: clip audio in ogni manche, testo a schermo, prenotazione del microfono, verdetto
della regia, titolo e artista in regia, reveal della TV e classifica finale.

## Sintesi

| Giro | Esito | Manche | Classifica finale |
| --- | --- | --- | --- |
| 1 | ✅ completo | 5 | ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150 |
| 2 | ✅ completo | 5 | ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150 |
| 3 | ✅ completo | 5 | ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150 |

## Bug trovati

Nessun bug: clip audio in tutte le manche, titolo e artista uguali fra TV e regia, classifica con quattro tavoli.

## Osservazioni

- I tre giri completi qui sopra usano sempre la partita #2, perché ogni giro riparte da un backend nuovo (H2 in memoria): per questo ripetono la stessa scaletta. La prova con tre id diversi è nella sezione «Scaletta e seed».
- La clip è verificata all'avvio (0,2–0,4 s), non per tutti i 30 s: il controllo dimostra che la musica parte in ogni manche.

## Scaletta e seed

`e2e/autotest/karaoke-scaletta.spec.ts` apre tre partite nello stesso backend e avvia il bonus in ognuna. Il test legge le cinque manche scelte dal server: non le gioca tutte, perché qui interessa il seed.

| Partita | Scaletta |
| --- | --- |
| 2 | Luce (tramonti a nord est) · Gli ostacoli del cuore · Gianna · Rolling Stones · L'anno che verrà |
| 3 | Un briciolo di allegria · Sally · Attenti al lupo · Simili · Ma il cielo è sempre più blu |
| 4 | Rolling Stones · Mon amour · La solitudine · Giornate perse · Un'emozione per sempre |

Le tre scalette sono diverse: il seed è l'id partita. Dati in `docs/test-autonomo/dati/karaoke-scaletta.json`.

## Dettaglio

### Giro 1

| # | Brano | Artista | Punti | Clip | Regia (titolo · artista) | Microfono | Verdetto |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Luce (tramonti a nord est) | Elisa | 100 | 30 s · 0.2 s · suona | Luce (tramonti a nord est) · Elisa | ATLANTE | CORRECT |
| 2 | Gli ostacoli del cuore | Elisa | 150 | 30 s · 0.2 s · suona | Gli ostacoli del cuore · Elisa | BOREALE | CORRECT |
| 3 | Gianna | Rino Gaetano | 200 | 30 s · 0.2 s · suona | Gianna · Rino Gaetano | CASSIOPEA | CORRECT |
| 4 | Rolling Stones | Achille Lauro | 250 | 30 s · 0.4 s · suona | Rolling Stones · Achille Lauro | DRAGO | CORRECT |
| 5 | L'anno che verrà | Lucio Dalla | 300 | 30 s · 0.2 s · suona | L'anno che verrà · Lucio Dalla | ATLANTE | CORRECT |

Classifica: ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150

### Giro 2

| # | Brano | Artista | Punti | Clip | Regia (titolo · artista) | Microfono | Verdetto |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Luce (tramonti a nord est) | Elisa | 100 | 30 s · 0.2 s · suona | Luce (tramonti a nord est) · Elisa | ATLANTE | CORRECT |
| 2 | Gli ostacoli del cuore | Elisa | 150 | 30 s · 0.3 s · suona | Gli ostacoli del cuore · Elisa | BOREALE | CORRECT |
| 3 | Gianna | Rino Gaetano | 200 | 30 s · 0.2 s · suona | Gianna · Rino Gaetano | CASSIOPEA | CORRECT |
| 4 | Rolling Stones | Achille Lauro | 250 | 30 s · 0.2 s · suona | Rolling Stones · Achille Lauro | DRAGO | CORRECT |
| 5 | L'anno che verrà | Lucio Dalla | 300 | 30 s · 0.3 s · suona | L'anno che verrà · Lucio Dalla | ATLANTE | CORRECT |

Classifica: ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150

### Giro 3

| # | Brano | Artista | Punti | Clip | Regia (titolo · artista) | Microfono | Verdetto |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Luce (tramonti a nord est) | Elisa | 100 | 30 s · 0.2 s · suona | Luce (tramonti a nord est) · Elisa | ATLANTE | CORRECT |
| 2 | Gli ostacoli del cuore | Elisa | 150 | 30 s · 0.3 s · suona | Gli ostacoli del cuore · Elisa | BOREALE | CORRECT |
| 3 | Gianna | Rino Gaetano | 200 | 30 s · 0.4 s · suona | Gianna · Rino Gaetano | CASSIOPEA | CORRECT |
| 4 | Rolling Stones | Achille Lauro | 250 | 30 s · 0.3 s · suona | Rolling Stones · Achille Lauro | DRAGO | CORRECT |
| 5 | L'anno che verrà | Lucio Dalla | 300 | 30 s · 0.2 s · suona | L'anno che verrà · Lucio Dalla | ATLANTE | CORRECT |

Classifica: ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150

## Note grafiche

Schermate locali in `docs/test-autonomo/img/karaoke-run1/` (e run 2, 3).
Ho guardato ascolto, steal, reveal e finale: testo e righe non tagliati, titolo leggibile, classifica su quattro righe.
