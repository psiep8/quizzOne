# Caccia al tesoro — C-1, il telefono Game Boy

> Versione di gioco 3.2.0 — 1 dicembre 2026.

La C-1 porta il telefono della caccia dentro `/caccia/prova`, **senza server**: mappa
vera di Palata, personaggio uomo o donna, joystick del pollice e camera fluida. Tesori,
punti e timer autorevole restano al server (C-3): qui non c'è nessuna classifica da
toccare.

![Telefono in gioco](screens/caccia/telefono-prova.png)

## Cosa c'è

- **`/caccia/prova?mappa=<slug>`**: TV con la mappa e tre squadre finte a sinistra,
  telefono Game Boy a destra. La posizione del telefono arriva alla TV 10 volte al
  secondo, lo stesso ritmo che userà il server.
- **Anteprime per le catture**: `?x=&y=&salta=1` apre il telefono già in un punto
  della mappa e `&vista=660` allarga il riquadro da 60 × 28 m a 82,5 × 38,5 m (il
  gioco resta a 60 × 28). Le immagini `screens/caccia/luogo-*.png` si rigenerano con
  `node scripts/caccia/catture-luoghi.mjs http://127.0.0.1:4300`.
- **Scelta del personaggio** uomo/donna con anteprima del foglio sprite del tema.
- **Joystick mobile** nella metà sinistra: compare dove atterra il pollice, rientra al
  rilascio, zona morta 12%, intensità analogica, un solo dito comanda.
- **Fisica a 120 Hz** con accumulatore e rendering interpolato, accelerazione e frenata
  in 90 ms, scivolata sugli assi separati contro i muri, `dt` limitato a 50 ms.
- **Camera** con smorzamento critico indipendente dal frame rate, look-ahead di 2,4 m
  nella direzione di marcia, clamp ai bordi della mappa e arrotondamento al pixel.
- **Schermo orizzontale**: schermo intero e blocco orientamento al primo tocco dove il
  browser lo permette; se lo schermo del telefono è più alto che largo compare
  «GIRA IL TELEFONO» e la fisica resta in pausa.

## Controlli

| Gesto | Effetto |
|---|---|
| Pollice sinistro, trascina | Il personaggio segue il vettore; più sei lontano dal centro, più corre |
| Rilascio o `pointercancel` | Il joystick rientra e il personaggio si ferma |
| Tocco su UOMO / DONNA | Cambia il foglio sprite e l'anteprima |
| Prima pressione in partita | Chiede schermo intero e blocco in orizzontale (se supportati) |
| Ruota il telefono in verticale | Pannello «GIRA IL TELEFONO», gioco in pausa locale |

## Misure dei frame

Misura con `?misura=1`: la pagina muove da sola il joystick per 60 secondi, misura il
**lavoro per frame** (`performance.now()` attorno ad aggiornamento e disegno) e
l'intervallo fra due `requestAnimationFrame`, e lascia il risultato in
`window.__cacciaFrameStats`.

Ambiente: build di produzione servita in locale, Chromium headless di Playwright a
60 Hz, viewport 844×1010, canvas CSS 720×336 (scala intera 3), console pulita. Non è
un telefono vero: le misure dicono quanto pesa il gioco sul desktop, non quanto
durerebbe la batteria.

| Misura | Valore | Obiettivo |
|---|---|---|
| Frame disegnati in 60 s | 3 599 (59,97 fps) | seguire lo schermo |
| Lavoro per frame, media | **0,08 ms** | < 8 ms |
| Lavoro per frame, 95° percentile | 0,20 ms | — |
| Lavoro per frame, massimo | **1,70 ms** | < 25 ms |
| Frame con lavoro > 20 ms | **0** su 3 599 | 0 su 60 s |
| Intervallo rAF, media | 16,68 ms | — |
| Intervallo rAF, massimo | 49,90 ms | — |
| Intervalli rAF > 20 ms | 1 su 3 599 (uno scatto del compositore) | 0 |
| Scarto camera vs punto ideale, media | 2,31 px | — |
| Scarto camera vs punto ideale, massimo | 16,48 px | — |

Fra una corsa e l'altra cambiano solo gli scatti del compositore (0–2 su 3 600); il
lavoro per frame resta 0,08 ms di media. La misura è stata rifatta il 2 dicembre
2026 con la mappa estesa (2 100×1 181 m, 170 pezzi) e i suoni C-2 nel telefono:
in `?misura=1` i suoni sono spenti, quindi il conto non cambia.

Lo scarto massimo di 16 px arriva quando il personaggio inverte la marcia: il
look-ahead di 2,4 m vale 9,6 px da un lato e 9,6 dall'altro, e la camera lo recupera in
poche centinaia di millisecondi. È il prezzo voluto del look-ahead, non uno stutter.

## Perché gli asset del telefono sono un render a parte

Il PNG della TV è disegnato per essere letto da tre metri con il paese intero in
schermo: le targhette dei luoghi sono alte quanto una casa. Riusarlo sul telefono
(60 m di vista) riempiva lo schermo di scritte giganti. Il generatore ora produce:

- `map-tv.png` a 2 px/m (4 200×2 362 px) con rilievo, targhette, scala e
  attribuzione;
- il telefono in **pixel art a tessere** (C-6): griglia semantica da 16 px = 2 m a
  **8 px/m**, senza targhette, resa pezzo per pezzo dal generatore in `phone/`
  (pezzi da 1024 px), così i confini combaciano senza cuciture;
- nel manifest `phone_pixels_per_meter` e `phone_image_size_px`, così il client sa che
  i pezzi hanno una scala propria e li disegna 1:1 con i pixel logici.

La vista del telefono è **60×28 m = 480×224 px logici** a 8 px/m. Il personaggio è un
**48×48** disegnato a pixel (contorno scuro, ombra ellittica, quattro passi, due
generi): alto 4 m sulla mappa, la misura normale della pixel art.

I fogli sprite sono generati da `npm run caccia:personaggi` per **8 temi × 2 generi**
(contorno scuro, maglia `accento`, pantaloni o gonna `secondo`, pelle `alone`, capelli
e scarpe scuri): in prova si usa `editorial-acid`, la scelta del tema in admin arriva
con la D10.

## File

- `apps/frontend/src/app/features/caccia/prova/caccia-prova.component.ts` — pagina di
  prova, TV con tre squadre finte e posizione del telefono.
- `apps/frontend/src/app/features/caccia/prova/caccia-phone.component.ts` — canvas,
  joystick, personaggio, camera e misure.
- `apps/frontend/src/app/features/caccia/prova/caccia-engine.ts` — joystick, fisica,
  camera e statistiche, senza DOM.
- `apps/frontend/src/app/features/caccia/prova/caccia-map.ts` — manifest, scena,
  `walk.bin`, pezzi PNG.
- `scripts/caccia/personaggi.py` — fogli personaggio per tutti i temi.
- `scripts/caccia/render_tv.py` — `render_map(..., labels=False, chrome=False)` per il
  render del telefono.
- `scripts/caccia/publish.py` — pezzi del telefono e campi del manifest.
- `scripts/caccia/misura-telefono.mjs` — misura Playwright della tabella qui sopra.
- `scripts/caccia/catture-luoghi.mjs` — catture 2× del telefono nei luoghi, col
  riquadro allargato.

## Cosa non c'è ancora

- **Tesori, X e punti**: sono del server (C-3, C-4). L'HUD mostra `0 / —` e `0` come
  segnaposto, e il timer di prova è locale.
- **Suoni**: arrivano con la C-2 (Game Boy, m4a, catalogo esistente).
- **Scelta del tema in admin** (D10) e **navigazione automatica** delle route (D1,
  C-4).
- Su iPhone lo schermo intero e il blocco dell'orientamento non si possono forzare: il
  pannello «GIRA IL TELEFONO» copre il caso.

## Come rifare i controlli

```
npm run caccia:palata
npm run caccia:personaggi
npm run caccia:test
cd apps/frontend && npx ng test --include "src/app/features/caccia/prova/*.spec.ts" --watch=false
cd apps/frontend && npx ng build
```

Poi si serve `apps/frontend/dist/quizzone-fe/browser` su `127.0.0.1` e si lancia
`npm run caccia:misura -- http://127.0.0.1:4300/caccia/prova?misura=1`: aspetta i
60 secondi e stampa `window.__cacciaFrameStats`. La misura non chiede schermo
intero, quindi non lascia avvisi in console.

![Scelta del personaggio](screens/caccia/telefono-scelta.png)
