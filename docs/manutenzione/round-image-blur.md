# Round — Indovina chi (Image Blur)

> **Versione di gioco 4.1.0 — 20 dicembre 2026.** 4 manche da 45 s, 500 punti
> per manche, un indizio ogni 15 s, sfocatura da 40 a 0; 8 s di reveal con foto
> nitida e nome, sempre (anche senza vincitore).

## Cosa dice il codice

- `GAME_TIMINGS.IMAGE_BLUR`: 4 manche, 45 s, 8 s di reveal, un indizio ogni
  15 s; il round dura 212 s (3'32"). Il reveal TV usa `IMAGE_BLUR_REVEAL_MS` =
  `revealSeconds × 1000` = 8 s.
- NF-06: il reveal parte sempre, anche a tempo scaduto senza vincitore. La TV
  mostra la foto nitida accanto a un pannello fisso (nome grande e «X HA
  INDOVINATO» / «NESSUNO HA INDOVINATO»), senza popup né `.reveal-suspense`;
  `IMAGE_BLUR_REVEAL` porta l'esito ai telefoni (soluzione solo a manche
  chiusa). Il checkpoint salva `phase: 'reveal'` e `revealedBy`, così la
  ripresa dopo una ricarica TV ritrova foto e nome e rilancia il reveal.
- Avanzamento manche: un unico timer TV annullabile (`scheduleMancheAdvance`)
  gestisce conferma giusta e scadenza; il callback è legato alla manche
  corrente e viene cancellato su avanzamento manuale, reset e destroy, così i
  timeout vecchi non saltano una manche (MT-B32). La pausa congela il tempo
  rimasto dell'avanzamento (`freezeMancheAdvance`) e la ripresa lo riarma.
- Sfocatura: `blurFor(seconds) = 40 × (1 − (seconds/45)^0.55)`, quindi 40
  all'inizio, 0 a 45 s; il timer e la sfocatura usano lo stesso tempo.
- La soluzione (`correctAnswer`) è nei dati della TV solo dopo il reveal; il
  payload del telefono non contiene il nome (`ImageBlurManchePayloadTest`).
- La foto corrente si carica solo quando la manche è attiva; la foto della
  manche successiva viene precaricata con `new Image()` dopo la sequenza
  iniziale della prima manche (`onStart`, o `restore`/`nextManche`), non più
  durante l'ingresso in scena: la decodifica non cade nel frame di montaggio.
- La scena non anima titolo e cornice (`animation: none`), l'immagine carica
  senza dissolvenze (`.blur-img` senza transizione) e `getSafeUrl()` cachea
  l'oggetto `SafeUrl` per URL, evitando riscritture di `src` a ogni change
  detection.
- La finestra di loop dei sottofondi (`findLoopWindow`) cerca il punto di
  giunzione prima su una griglia grossa e poi raffina: da ~780k a ~5k campioni,
  con cache per `AudioBuffer` in `SoundPlayer`.
- Se la foto locale manca, il componente passa al ripiego remoto; se manca
  anche quello, mostra il segnaposto con l'iniziale.
- La cornice usa le misure `imageWidth`/`imageHeight` del round, così la foto
  non sposta il layout quando arriva.

## Verifiche eseguite

- `image-blur.mode.spec.ts`: 4 manche, 45 s, sfocatura, indizi, ripresa,
  precarico della foto successiva (test aggiunto).
- `image-blur.component.spec.ts`: foto, fallback, segnaposto.
- `ImageBlurManchePayloadTest` (backend): il nome non è nel payload del
  telefono; 5 test, 1 saltato.
- `e2e/nf-06-indovina-chi.spec.ts` (NF-06, 20/12): 4 telefoni, manche
  indovinata e non, geometria del rettangolo foto con `elementFromPoint`,
  durata del reveal, pausa e ricarica TV nel reveal, telefoni con esito e
  soluzione solo a manche chiusa.
- `e2e/autotest/mirati.spec.ts` (Indovina chi): 4 manche, prenotazione,
  verdetto, doppia prenotazione, conferma senza prenotazione (esecuzione
  17/12, prima di NF-06).
- `e2e/ingressi.spec.ts` — «la cornice di Indovina chi non si allarga»:
  **passato** (16/12): `cls=0`, `shift=0`, nodi `span.label` e `span.dot` a
  0; cornice coerente con la foto 960×1280.
- `N10_GAMES=IMAGE_BLUR ... -g "layout shift e long task"` (16/12, da solo,
  dopo le correzioni): scena IMAGE_BLUR aperta, `cls=0`, `shift=0`,
  **budget frame 0 oltre 50 ms** (massimo 17 ms, misurato a scena montata:
  il montaggio iniziale e il cartello modalità restano fuori dal reset del
  budget). Long task di ingresso: 4, massimo 59 ms. La cornice ha ora
  l'asserzione `framesOver50=0` ed è passata (`cls=0`, `shift=0`, `frame=17ms/0`).
  Prima delle correzioni: 6–9 frame oltre 50 ms (massimo 133 ms); il montaggio
  della scena sotto CPU 4× resta tracciato in MT-B17.

## Esito delle prove

`e2e/autotest/mirati.spec.ts` — Indovina chi: **passato** (4 manche, 4
telefoni, TV e regia; esecuzione 17/12, dati aggiornati). Dati in
`docs/test-autonomo/dati/mirati-indovina-chi.json`.

| Manche | Apertura | Prenotazione | Esito |
| --- | --- | --- | --- |
| 1 | blur 40, 500 punti | PREN-A | giusta: +500 |
| 2 | blur 40, 500 punti | PREN-B | sbagliata: −444 |
| 3 | blur 40, 500 punti | PREN-C (due telefoni insieme) | nessun punto |
| 4 | blur 40, 500 punti | nessuno; regia conferma senza prenotazione | nessun punto |

- Manche 1 (MT-B12, **corretto il 17/12**): il test aspetta il tasto armato
  dopo i 10 s di pre-gioco; PREN-A prenota e prende +500.
- Il test lascia alla TV l'avanzamento automatico dopo la conferma giusta:
  `blurAmount` iniziale 40 in tutte e 4 le manche e `manchePoints` 500.
- Doppio avanzamento (MT-B32, **corretto il 17/12**): il timer di
  `confirmCorrect` e quello di `onModeTimeout` ora passano dallo stesso timer
  annullabile legato alla manche corrente; la prova TV misura un solo
  avanzamento a ~6,1 s (`1064bca0`).
- La manche 2 conferma il malus da −444 per una risposta sbagliata.
- La manche 3 conferma che due prenotazioni insieme non assegnano punti.
- La manche 4 conferma che la regia non può assegnare punti senza prenotazione.
- Layout finale TV 1280×720: nessuno scroll orizzontale o verticale, nessun
  elemento fuori area; testi piccoli solo nelle etichette di debug (10,8–11,2 px).

## Cosa non è stato verificato

- Ricarica della TV a metà manche: coperta da `image-blur.mode.spec.ts` per la
  ripresa (timer, manche, punteggio); non c'è un E2E TV dedicato con foto.
- Nessuna richiesta immagine dopo la fine del round: da misurare con la rete
  del browser (non misurata in questa sessione). Il precarico della foto
  successiva è verificato da test unitario; il nome non è nel payload del
  telefono (test backend).
- `framesOver50 = 0` nel budget della scena: **raggiunto** (0 frame oltre
  50 ms, massimo 17 ms; 2 giri su 2). Resta il montaggio iniziale della scena
  sotto CPU 4× (3–5 frame, 67–133 ms), comune alla shell TV: tracciato in
  MT-B17; il budget non lo include.
- Confronto visivo di tutte le 249 foto (fatto `check:volti-render` per il
  rendering; il contenuto delle foto resta da rivedere a mano).
