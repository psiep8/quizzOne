# AZZARDO — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:44–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (azzardo), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round AZZARDO dal TEST LOCALE: domanda numerica, otto manche, dodici fiches da 50, quota ×2, timer 30 s.
- Campagna completa, screenshot TV/telefono, layout, stile.
- Serata: 10 puntate bot, 2 puntate con fiches invalide respinte.

## Bug

### BUG-AZZARDO-01 — MEDIA — FLUSSO — CHIUSO (duplicato di BUG-TRASV-01)
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Passi:** avviare AZZARDO subito dopo SPEED RUSH.

**Atteso:** i telefoni passano ad AZZARDO quando la TV mostra la domanda.

**Osservato:** per ~6 s la TV mostra la domanda e il timer a 30 s, mentre il telefono è ancora su SPEED RUSH («INTRUSO Tocca l'intruso»). Alle 10 s il telefono mostra «IN PAUSA», alle 16 s finalmente AZZARDO. Chi tocca nella finestra perde la puntata (409/round chiuso). Vedi BUG-TRASV-01.

**Evidenza:** `dati/campagna.json` → `azzardo.fasi[0..3]`.

**Chiusura verificata (9 dicembre 2026):** è lo stesso difetto di BUG-TRASV-01. La TV manda `ROUND_INTRO` appena la scaletta avanza, prima di montare la scena; il telefono lascia Speed Rush e mostra AZZARDO senza aspettare il primo stato del gioco. E2E `transizioni.spec.ts`: AZZARDO dopo Speed Rush, `questionType` del telefono aggiornato **9 ms** dopo il round nuovo, nessun testo del gioco vecchio, nessun «ROUND FINITO» o «IN PAUSA».

### BUG-AZZARDO-02 — BASSA — STILE — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** lo scanner trova un `radial-gradient(circle, rgb(255,197,61) …)` su una fiche («50»). È un oggetto fisico, quindi il cerchio è ammesso, ma il gradiente non è un token `--grad-*`. **IPOTESI:** lucido della fiche; da confermare.

**Correzione (9 dicembre 2026).** La fiche usa una faccia piena `var(--mustard)` (o `var(--acid)` / `var(--tomato)`), bordo `var(--coal)` e il cerchio tratteggiato interno. Il gradiente radiale è stato rimosso; il gettone resta un oggetto fisico riconoscibile.

**Verifica:** `azzardo.component.spec.ts` 4/4; `npm run audit:design` non segnala più gradienti sull'Azzardo.

**Evidenza:** `dati/campagna.json` → `azzardo.style.gradients[1]`.

### BUG-AZZARDO-03 — BASSA — VISIVO — SUPERATO
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Osservato:** 22 nodi TV sotto i 40 px (etichette «LIVELLO 1 · FACILE · ×2», «MANCHE 1/8», timer) e 20–21 nodi telefono sotto i 16 px. Nessuno scroll.

**Stato al 10 dicembre 2026 — superato.** La regia TV non mostra più il livello, la quota né il titolo di fase. La domanda è più grande, manche e countdown sono ingranditi e il media sta in colonna: domanda, immagine, titolo sotto. Verifica: `azzardo.component.spec.ts` 6/6, suite Azzardo 41/41, schermo 1280×720 senza scroll con quattro squadre.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Domanda numerica e quattro risposte in TV | OK |
| Timer 30 s per manche e quota ×2 | OK |
| Tabellone fiches sul telefono, 12 fiches da 50 | OK |
| Puntata con fiches invalide respinta (2/2 in serata) | OK |
| 10 puntate bot accettate in serata | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori gravi | OK |

## Non verificato / non verificabile

- **Punteggi +500 / −500:** nessuna manche è stata rivelata nella prova (le puntate non sono state confermate dal banco); delta tutti 0. Regole non verificate sul campo.
- **Otto manche complete, due giri di categorie, tetti ±4000:** non osservati.
- **Puntate simultanee di quattro telefoni:** non misurate.
- **Puntata lasciata sul banco e malus:** non provati.
