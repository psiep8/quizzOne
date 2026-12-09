# STILE — scanner computato

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Metodo | `getComputedStyle` su tutti i nodi della schermata (TV e telefoni), per 17 giochi/bonus, 2 risoluzioni TV e 4 telefoni |
| Dati | `dati/campagna.json` → `*.style` |
| Nota | il banco inietta un dock di prova (`.tv-dock`) e un pannello telemetrico: i suoi nodi compaiono nello scanner. Sono esclusi dal giudizio (sono del banco, non del gioco) |

## Esito sintetico

| Controllo | Esito |
|---|---|
| Scroll orizzontale o verticale involontario | **0 casi** su tutte le schermate (TV 1280×720, telefoni 390×844, 360×640, 320×568, 412×915) |
| Elementi fuori dal viewport | **0 casi** (CACCIA corretto l'8/12: `.telefono` 10..380 su 390, HUD 16/11 px) |
| `backdrop-filter` / vetro | 0 |
| `border-radius` su superfici | 0. Restano solo oggetti fisici: vinile 50%, campo Arena 50%, etichette 8 px |
| Ombre morbide / blur | **0** dopo il fix del 9/12 (prima 1 caso: Arena) |
| Glow / neon | **0** dopo il fix del 9/12 (prima 1 caso: Arena, `.circle-glow`) |
| Gradienti | 1–5 nodi per schermata. Nella maggior parte sono il **dock di prova** e i pattern di carta/strisce (ammessi). Dopo il 9/12 restano fuori tema solo la **Tennis** (tinta menta non token, IPOTESI) e un possibile lucido su una fiche dell'Azzardo, ora a faccia piena |
| Palette | i 30 `paletteOff` per schermata sono tutti sul testo del dock di prova; escluso il dock, nessun colore fuori token rilevato tranne la menta Tennis e il gradiente Arena |
| Font | `Anton`, `Space Mono`, `Bricolage Grotesque` presenti su tutte le schermate; nessun font di sistema usato per i titoli |
| Testo TV ≥ 40 px | **non rispettato** in tutti i giochi: 2–40 nodi sotto soglia per schermata (etichette, timer, badge) |
| Testo telefono ≥ 16 px | **non rispettato** in tutti i giochi: 5–21 nodi sotto soglia (9–14 px); nella Caccia i valori dell'HUD sono ora 16 px, le etichette 11 px |
| Badge «● TV» | presente su tutte le TV, 168 px fissi nella fascia alta in alto a destra; non copre più l'HUD (corretto l'8/12) |

## Bug di stile

### BUG-STILE-01 — MEDIA — VISIVO — CORRETTO
**Dove:** TV, Arena · **Riproduzione:** 1/1.

Il campo Arena usa un'ombra interna morbida da 50 px, un alone `.circle-glow` e un gradiente lineare non token. Sono i tre elementi vietati da `AGENTS.md` (glow, blur, gradiente libero) su una superficie. Dettaglio in `ARENA.md` (BUG-ARENA-01).

**Correzione (9 dicembre 2026):** il look originale resta (chip, etichette, colori, campo circolare). Sono stati rimossi solo glow, ombre con blur, `backdrop-filter` e i due gradienti CSS della griglia; la griglia ora è un disegno SVG con lo stesso segno.

**Evidenza:** `dati/campagna.json` → `arena.style.blurryShadow`, `arena.style.radius`; screenshot `img/arena/fase02-tv-1280x720.png`.

### BUG-STILE-02 — MEDIA → CORRETTO — VISIVO
**Dove:** TV, tutte le schermate · **Riproduzione:** 17/17.

Il badge di connessione è un elemento fisso da 168 px che stava a 88 px e copriva l'HUD in alto a destra di Timeline, Tennis, Speed Rush e Caccia. Ora sta nella fascia alta a 16 px, come `round-info`; la dock della regia gli si affianca a sinistra (`right: calc(16px + 168px + 12px)`) e la testata dell'intro e quella embedded della Caccia gli riservano la colonna (180/192 px). Non è un elemento di debug: è `app-connection-badge` in `game.component.html`.

**Evidenza:** screenshot `img/timeline/fase02-tv-1280x720.png`, `img/tennis/fase02-tv-1280x720.png`, `img/speed-rush/fase02-tv-1280x720.png`.

### BUG-STILE-03 — BASSA — VISIVO
**Dove:** TV e telefoni, tutte le schermate · **Riproduzione:** 17/17.

Le soglie del mandato (TV ≥ 40 px, telefono ≥ 16 px) non sono rispettate. Non è un difetto di un singolo gioco: è una costante del sistema tipografico (etichette mono 9–14 px). Elenco per gioco nei report.

### BUG-STILE-04 — BASSA — VISIVO
**Dove:** TV, Tennis · **Riproduzione:** 1/1.

Colore `rgb(217,240,234)` (menta chiara) fuori dai token; **IPOTESI** tinta del tema tennis.

### BUG-STILE-05 — BASSA — VISIVO — CORRETTO
**Dove:** TV, Azzardo · **Riproduzione:** 1/1.

`radial-gradient(circle, rgb(255,197,61) …)` sulla fiche «50»: oggetto fisico, ma gradiente non token. **IPOTESI** lucido della fiche.

**Correzione (9 dicembre 2026):** la fiche ha faccia piena in token, bordo `var(--coal)` e cerchio tratteggiato interno; il gradiente radiale è stato rimosso.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Nessuno scroll orizzontale/verticale su 17 schermate × 5 risoluzioni | OK |
| Nessun `backdrop-filter`, vetro, neon (fuori da Arena) | OK |
| Nessun radius su superfici (fuori da oggetti fisici) | OK |
| Font display/mono coerenti (Anton/Space Mono/Bricolage) | OK |
| Pattern di carta e strisce diagonali usati come da linguaggio | OK |
| Ombre piene offset (`6px 6px 0`, `10px 10px 0`) sulle superfici | OK (Arena inclusa dal 9/12) |

## Non verificato

- **Contrasto misurato** (WCAG) su ogni nodo: lo scanner non calcola il rapporto di contrasto; non posso dire «conforme AA».
- **Layout shift / flash bianchi:** non misurati con PerformanceObserver.
- **Safe-area iOS reale:** emulata via viewport, non su dispositivo fisico.
- **Zoom browser e schermo ruotato:** provati solo sul Quiz (orizzontale 844×390), non su tutti i giochi.
