> **Versione di gioco 4.0.0 — 9 dicembre 2026.**

# Registro della regia quad

Questo file dice cosa è stato **verificato davvero** sulle tre superfici di
`apps/frontend/public/quad.html`: ADMIN, TV, REMOTE. Non elenca ciò che
«dovrebbe funzionare».

## Come lavoriamo

1. **Un task = una voce.** La segnalazione arriva da una partita vera giocata in
   `quad.html`: gioco o bonus, superficie, cosa si è visto. Nessun altro dato
   serve per aprire la voce.
2. **Prima la riproduzione, senza toccare il codice.** Si misura con la sonda
   (`npm run quad:sonda`) e con il percorso del gioco. L'evidenza resta su disco:
   riga di console, frame WebSocket, stato HTTP, screenshot alla viewport vera.
3. **Se non si riproduce, la voce è `NON RIPRODOTTO`.** Si scrive cosa si è
   visto e si chiedono i passi esatti. Non si corregge a intuito.
4. **Si corregge la causa**, con la modifica più piccola. Se la modifica tocca
   la grafica, vale `AGENTS.md`: token di `styles.css`, carta e inchiostro,
   bordi pieni, ombre offset, niente blur/glow/gradienti liberi.
5. **Si verifica due volte:** prima il caso che deve fallire, poi lo stesso caso
   che deve passare. Poi la sonda di nuovo su tutte e cinque le superfici. Per i
   difetti grafici serve uno screenshot prima/dopo; se cambia la UI,
   `npm run audit:design`.
6. **Si chiude solo con un comando e un esito.** La voce registra il comando
   eseguito e il risultato. Senza, resta `APERTO`.
7. **Ordine dentro un gioco:** console, poi funzione, poi grafica. I messaggi a
   console spesso mostrano la causa degli altri due.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm run quad:sonda` | Apre TV 1280×720, ADMIN 1280×800 e tre telefoni 390×844 sulle rotte vere. Scrive errori e avvisi a console, pageerror, richieste fallite e screenshot in `docs/quad/<data>/`. Esce **1** se una superficie ha un errore a console o un pageerror. |
| `QUAD_GIOCO=QUIZ npm run quad:sonda` | Come sopra, ma avvia il gioco dal TEST LOCALE della regia, completa la prova dei telefoni, tocca i telefoni e misura la partita per 30 s. |
| `QUAD_BONUS=CAVALLO npm run quad:sonda` | Come sopra, con un bonus. |
| `QUAD_SECONDI=60 QUAD_GIOCO=QUIZ npm run quad:sonda` | Allunga la finestra di gioco (default 30 s). |
| `npm run test:frontend` | Test unitari del frontend (`vitest`). |
| `npm run audit:design` | Controllo di stile con Impeccable. |

La sonda **avvia i suoi server** (`playwright.quad.config.ts`): backend vero su
8095 con H2 in memoria, frontend `ng serve` su 4295. Non usa e non tocca la
serata aperta sul dev server (4200/8080) e non entra in `npm run test:e2e`.
I referti in `docs/quad/` restano su disco e non sono versionati: qui in registro
ci sono i numeri e i percorsi, non le catture.

Per giocare in `quad.html` serve il segreto di regia: dal 9 dicembre 2026 il
workspace ha un `.env` con `CONTROL_SECRET` (48 caratteri, ignorato da git). Il
backend lo legge all'avvio, quindi dopo aver creato o cambiato il file va
riavviato. La sonda no: ha un banco suo (`playwright.quad.config.ts`) con il
segreto noto del banco E2E.

La regia di `quad.html` si abbina da sola quando ha il segreto: lo legge da
`?regia=<segreto>` oppure dal pulsante **ABBINA REGIA** (un prompt, poi resta in
`localStorage`), chiede il codice al server e apre `/admin?pair=<codice>`. Senza
segreto il pannello resta su REGIA NON ABBINATA. Verifica: test Playwright
temporaneo su banco isolato, admin senza pannello di abbinamento e pulsante su
REGIA OK.

Differenze dichiarate da `quad.html`: ogni telefono ha un contesto del browser
separato invece del sottodominio `anna.localhost`, e il database è vuoto. Rotte,
viewport e flusso sono gli stessi. I media non versionati (`static/media/`) qui
mancano: MUSICA e KARAOKE possono mostrare 404 che sono dell'ambiente, non del
codice.

## Legenda

- **Superfici:** `ADMIN` (regia), `TV`, `REMOTE` (telefono).
- **Tipi:** `GRAFICA`, `FUNZIONE`, `CONSOLE`.
- **Gravità:** `BLOCCANTE` (non si gioca), `ALTA` (si gioca male), `MEDIA`
  (difetto visibile o dato sbagliato), `BASSA` (rifinitura).
- **Stato:** `APERTO`, `CORRETTO` (modifica fatta, verifica in corso),
  `CHIUSO` (verificato con comando), `NON RIPRODOTTO`.
- **ID:** `Q-<GIOCO>-<NN>`, per esempio `Q-QUIZ-01`. Un ID non si riusa.
  `Q-TRASV-NN` vale per tutte le superfici.

## Prima sonda — 9 dicembre 2026

| Prova | TV | ADMIN | Anna | Bruno | Carlo | Esito |
|---|---|---|---|---|---|---|
| Lobby, `npm run quad:sonda` (`16-47-35`) | 0 errori, 0 avvisi | 0 · 0 | 0 · 0 | 0 · 0 | 0 · 0 | **verde** (exit 0, 53 s) |
| Gioco QUIZ, `QUAD_GIOCO=QUIZ` (`16-43-12`) | 0 errori, 0 avvisi | 0 errori, **3 avvisi** | 0 errori, **1 avviso** | 0 errori, **1 avviso** | 0 · 0 | **verde** (exit 0, 1,5 min) |

Nessun `pageerror`, nessuna richiesta fallita, nessun errore a console in en­trambe
le prove. La lobby è pulita; gli avvisi arrivano giocando.

Le partite finte della sonda dicono anche che il flusso regge: i tre telefoni
completano la prova pulsanti, il round QUIZ parte, i telefoni passano da
`round-intro` a `LOCKED` rispondendo, la TV mostra domanda e tema (per esempio
«NATURA E ANIMALI», «SPORT», «MUSICA»).

## Aperti

### Q-TRASV-01 — BASSA — CONSOLE — CORRETTO
**Dove:** ADMIN · **Gioco:** QUIZ (vale per ogni gioco con risposte) ·
**Visto in quad:** 9 dicembre 2026, partita 2.

**Osservato:** per ogni risposta di una squadra la console della regia stampa
`⚠️ Azione sconosciuta: QUIZ_ANSWER`. Tre risposte, tre avvisi. Non è un errore e
il gioco va avanti, ma la console si sporca proprio mentre si cerca un difetto.

**Riproduzione:** `QUAD_GIOCO=QUIZ npm run quad:sonda`; i telefoni rispondono da
soli entro 30 s.
**Evidenza:** `docs/quad/2026-12-09T16-43-12/report.json` → `avvisi`.

**Causa:** il server pubblica sul canale di stato l'azione `QUIZ_ANSWER`
(`QuizController.java:85`). La regia ignora in silenzio solo le azioni elencate
in `WsAction` (`admin.component.ts:116` e `:390`), e `QUIZ_ANSWER` non è
nell'elenco: la TV la riconosce con una stringa scritta a mano
(`game.component.ts:1088`). L'avviso è un falso allarme.
**Correzione:** `QUIZ_ANSWER` è in `WsAction` (`ws-action.ts`) e la TV usa la
costante (`game.component.ts`). La regia lo ignora in silenzio.

**Verifica:** test `admin.component.spec.ts`: falliva prima («Azione
sconosciuta: QUIZ_ANSWER»), 26/26 dopo. La sonda `QUAD_GIOCO=QUIZ` è da rifare.
**Stato:** CORRETTO. Conferma e restringe **BUG-TRASV-04** di
`docs/test-autonomo/TRASVERSALI.md`, che citava anche `ADMIN_START_BONUS`,
`JOIN_GAME`, `SELECT_THEME`, `BONUS_STARTED`, `BONUS_ENDED`,
`ADMIN_REQUEST_STATE`: oggi resta solo `QUIZ_ANSWER`.

### Q-TRASV-02 — BASSA — CONSOLE — APERTO
**Dove:** REMOTE (Anna e Bruno, non Carlo) · **Gioco:** QUIZ, durante l'attesa.

**Osservato:** una volta per telefono:
`matter-js: Matter.Engine.update: delta argument is recommended to be less than or equal to 16.667 ms.`
La fisica dei giocattoli di attesa funziona; l'avviso è della libreria.

**Riproduzione:** `QUAD_GIOCO=QUIZ npm run quad:sonda` (due telefoni su tre).
**Evidenza:** `docs/quad/2026-12-09T16-43-12/report.json` → `avvisi`.

**Causa:** `attesa-giocattoli.ts` chiama `Matter.Engine.update` con
`Math.min(dt, 33.34)` (righe 621 e 730), e con delta di 298 e 664 ms nella
figura statica (righe 634 e 737). La libreria avvisa sopra 16,667 ms.
**Correzione:** da fare. Candidata: passo fisso ≤ 16,667 ms con accumulatore, così
la fisica resta uguale e l'avviso sparisce. Vale l'eccezione «giocattoli di
attesa» di `AGENTS.md`: niente blur, glow, gradienti.

**Verifica:** sonda con 0 avvisi sui telefoni; `npm run check:attesa`; la figura
statica con `prefers-reduced-motion` deve restare identica.
**Stato:** APERTO.

### Q-TRASV-03 — MEDIA — CONSOLE — CORRETTO
**Dove:** TV · **Gioco:** QUIZ, IMAGE_BLUR, CACCIA · **Visto in quad:** 9 dicembre 2026, partita 1.

**Osservato:** `POST /games/1/tv-state 403` a ogni manche e `POST
/games/1/bonus-state 403` all'avvio della Caccia. La TV è la lobby, aperta senza
segreto; la regia è abbinata col codice.

**Causa:** due. Il filtro chiudeva `tv-state` e `bonus-state` alla TV senza
segreto. In più l'interceptor HTTP sostituiva `X-Session-Token` con il token
ADMIN di sviluppo, quindi il server vedeva una sessione ADMIN e rispondeva
`tv-required`.

**Correzione:** `tv-state` e `bonus-state` in `SCREEN_POST`
(`SessionAuthenticationFilter.java`); l'interceptor lascia il token esplicito
(`app.config.ts`).

**Verifica:** test del filtro 6/6; sul backend 8080 una TV di lobby riceve 409
su `tv-state` (non 403) e 400 su `bonus-state` (non 403). La prova in quad è da
rifare.
**Stato:** CORRETTO.

## Chiusi

_Nessuno._

## Non riprodotti

_Nessuno._

## Modello di una voce

```md
### Q-QUIZ-01 — MEDIA — GRAFICA — APERTO
**Dove:** TV · **Gioco:** QUIZ · **Visto in quad:** 9 dicembre 2026, partita 12.

**Osservato:** cosa si vede, con il testo esatto a schermo.
**Riproduzione:** passi minimi (gioco, superficie, tocco).
**Evidenza:** `docs/quad/<data>/report.json`, `lobby-tv.png`.

**Causa:** una frase.
**Correzione:** cosa è cambiato e in quale file.

**Verifica:** comando + esito (prima fallisce, poi passa).
**Stato:** CHIUSO il 9 dicembre 2026.
```
