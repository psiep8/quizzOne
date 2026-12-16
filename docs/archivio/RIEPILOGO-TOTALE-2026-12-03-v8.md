# quizzOne — RIEPILOGO v8 (03/12/2026, ore 00:45) · stato dei push + Playwright più veloce

Riferimento: `main` a `931c8a1e` (03/12 00:07), VERSION **3.3.0**, nessun tag (`v1.0.0`, `v2.4.0`). Sostituisce il v7 (che resta la fonte del dettaglio di T-1…T-6, C-6, C-7: **non riscriverlo, leggilo**). Mettilo in `docs/fix/` e archivia il v7 dopo la lettura.
Regole di lavoro (invariate): un fix = un commit con test, `fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx|V-xx]`, causa nel registro con **3 righe prima di ogni voce**, **nessun tag senza il mio OK**, niente fix collaterali, budget frame TV `framesOver50 === 0`, non riscrivere la storia di `main`.

---

## A. Cosa è stato fatto dal v7 (verificato sui commit e su `docs/STATUS-2026-12-02.md`)

| Voce | Esito | Commit |
|---|---|---|
| **A2** STATUS datato, versione **3.3.0** (11 file, `versione --check` ok), pulizia, CHANGELOG 29/30/2/12 | Fatto, nessun tag | `054a7f7c`, `c1add80a`, `ad3694db` |
| **T-4 Tennis** il killer point chiude con **un solo punto** | Fatto | `ec2bd6d9` |
| **T-3 Speed Rush e Arena** a telefono: esito e posizione, eliminato dall'arena; prova a 4/8/20 telefoni | Fatto | `d3bf9130`, `b34fb97a`, `931c8a1e` |
| **N-10b** nel flusso vero: la copertina con `blur(26px)` dentro il disco rotante era rasterizzata a ogni frame; corretto con un layer proprio (3 frame > 50 ms → **0**) | Fatto, asserzioni non allargate | `5fe4d23c` |
| **Suite piena 55/55 in 49,6 min** (dopo cinque corse); rossi chiusi: Azzardo refresh, cornice Indovina chi, N-28 pagine, Timeline all'apertura (`ROUND_ENDED` durante la pausa, `2ed90300`), N-05 (**disco pieno**, `ENOSPC`: ora controllo spazio prima dei webServer) | Verde, ma **troppo lenta** (§C) | `a0ad8428`…`1487ff88` |
| Verifica B–F del v4, i **nove controlli** della Caccia (§D2) | Fatto, con **buchi** dichiarati | `153b2908` |

Non ancora fatti dal v7: **T-6 (slot), T-5 (Colonne sonore), T-2 (vinile), T-1 (temi/gradienti), C-6 (telefono pixel art), C-7 (TV)**, N-09, N-36, N-52, N-53, N-55, e le tue decisioni (§B). N-07b/N-42/N-43 restano senza causa (diagnostica attiva).

---

## B. Decisioni che servono a me (l'AI NON le prende; **rispondo con una riga**)

| # | Decisione | Proposta |
|---|---|---|
| **B1** | Banco Sette e mezzo (oggi squadra 37,7%) | La tabella dell'AI dà tre strade: **(1) tenere la regola e alzare i punti a 500/1000** (EV +68,8 a mano), (2) pareggio alla squadra (41,7%), (3) banco fermo da 6 (44,6%, ma banco «cieco»). Raccomandata: **(1)** |
| **B2** | Pop e Latino hanno **1 solo difficile** | Pescare il difficile da un altro tema (solo codice), brani nuovi dopo |
| **B3** | `check:karaoke` rosso (mancano media) | Salta con avviso senza media; fallisce con `--require` in serata |
| **B7** | Gradienti (T-1): `DESIGN.md`/`AGENTS.md`/`IMPECCABLE.md` li vietano | **Eccezione scritta**: solo sfondi/superfici, sottili, statici, mai su testo, mai glow/blur |
| **B8** | `data/caccia/palata/palata.osm` (1,2 MB OSM) e `rilievo.json` nel repo pubblico | (a) restano con `LICENZA-DATI.md` (ODbL, attribuzione, fonte quote); (b) escono dal repo. Io non sono un legale |
| **B9** | Tag **v3.3.0** | Dopo la prova in sala e dopo il mio OK |
| **B10** *(nuova)* | **Regia della Caccia: i punti partono ACCESI** (`assegnaPunti = signal(true)`, `caccia-admin-panel.component.ts:108`) mentre il server è spento di default | **Spenti** (`false`) e un avviso «PUNTI IN CLASSIFICA» quando si accendono |
| **B11** *(nuova)* | Sticker 7½: oggi solo il logo tondo senza scritta | Aggiungi «**BATTI IL BANCO**» come seconda riga **sotto** il logo |
| **B12** *(nuova)* | Caccia: i telefoni **non si aprono da soli** (link «APRI TELEFONO») e a fine prova **non c'è ritorno automatico** | Telefoni navigano da soli all'AVVIA via WS e tornano alla pagina precedente alla FINE |

Finché non rispondo l'AI **non cambia** quelle regole né quei default.

---

## C. PLAYWRIGHT PIÙ VELOCE — voce **V-1** (priorità: **prima** di T-6…T-2)

Problema: oggi la suite piena sono **55 test in ~50 minuti** (`workers: 1`, `fullyParallel: false`, `ng serve` in sviluppo, timeout fino a 900 s, 17 `waitForTimeout` nel solo `ingressi.spec.ts`) e **mezza giornata** del 2/12 è andata a rilanciarla. **Obiettivi misurabili:** un fix = **≤ 3 minuti** di E2E (solo gli spec toccati); **smoke ≤ 8 min**; **suite piena ≤ 20 min**. **Timebox: 2 ore.** Si consegna una **tabella prima/dopo** (durata per spec, totale) e si passa oltre.
**Regola ferma:** nessuna asserzione tolta o allargata, nessun test cancellato per guadagnare tempo; i test di **frame budget** e quelli che verificano **durate reali** (N-17 60 s, intro, 4 s/12 s della Musica) restano **in tempo reale**.

1. **Misura prima di tagliare.** Una sola corsa piena in background con `--reporter=json,list`: tabella dei **15 test più lenti** (durata, cosa aspettano). Tutto il resto del lavoro non aspetta la corsa.
2. **Livelli con tag** (`test.describe` con `@smoke`, `@frame`, `@lungo`) e script npm: `e2e:fix` (solo gli spec cambiati: `playwright test --only-changed=origin/main`), `e2e:smoke` (un test per area: TV + 3 telefoni, Quiz, Musica, Sette e mezzo, Caccia), `e2e:frame` (budget frame, **da solo**, senza altro carico), `e2e:full` (tutto). `npm test` non lancia gli E2E.
3. **Server di prova veloce:** al posto di `ng serve` (compila a richiesta, più lento e meno fedele) usa **`ng build` + server statico** per `smoke/full`; confronta il tempo di avvio; i test di frame **girano sul build di produzione** (più vicino alla serata) e il risultato va nel registro **anche per il dev server** se diverge.
4. **Più processi in parallelo, isolati.** Le porte sono già configurabili (`E2E_FRONTEND_PORT`, `E2E_BACKEND_PORT`): scrivi `scripts/e2e/parallelo.mjs` che lancia **K shard** (default 3, ridotti se la RAM libera è poca) ciascuno con **porte proprie, H2 in memoria propria e `--output` proprio**, spec bilanciati per durata (i lenti in shard separati). `@frame` e i test sensibili al tempo **non** girano in parallelo. Aggiorna `disk-space.ts` con un controllo di **RAM** oltre ai 3 GB di disco.
5. **Togliere le attese fisse.** Sostituisci i `waitForTimeout` (ingressi 17, tv-telefoni 8, riepilogo 4, timeline 4, ecc.) con attese su una **condizione** (selettore, evento, `expect.poll`); dove il tempo è il requisito, resta com'è e va dichiarato nel commento.
6. **Setup via API, non via interfaccia:** squadre, sessioni, avvio partita, `seek` e stato per API (il token TV è già fatto in `1487ff88`); con **14/20 squadre** solo **2–3 telefoni veri** e gli altri come **client WebSocket** (`scripts/sim`), mantenendo una prova a 20 telefoni veri **nello smoke notturno**, non a ogni fix.
7. **Tempo accelerato solo nei test non temporali:** flag **solo E2E** sul backend (come `PUBGAME_CACCIA_E2E_NEAR_START`), es. `PUBGAME_E2E_TIMESCALE`, che **comprime intro, pause e timer** nei test che non misurano la durata; **spento di default**, rifiutato in produzione (test JUnit che lo dimostra), vietato in `@frame` e nei test di durata.
8. **Browser:** un solo `chromium` per worker, contesti riusati dove non serve isolamento, `storageState` per sessioni già create, **niente video** (già), trace solo sui fallimenti (già); nessun `--no-sandbox` o flag strani senza motivo scritto.
9. **Processi orfani e disco:** all'avvio lo script ferma i `ng serve`/backend rimasti sulle porte E2E (due `ng serve` hanno già falsato una misura) e controlla lo spazio (già a 3 GB).
10. **Regola di lavoro per l'AI da oggi:** **a ogni fix** si lancia **solo** i test unitari dell'area e **lo spec toccato** (`e2e:fix`); la **suite piena una volta sola**, **a fine giro**, in background, **mai due corse insieme**; se una corsa piena supera 25 minuti si **ferma e si riporta** quale test è lento, non si rilancia da capo.
11. **CI:** il job E2E usa `--shard=1/3…3/3` (matrice) e la stessa suddivisione per durata.
**Uscita:** tabella (spec, durata prima/dopo), nuovi comandi in `docs/SETUP-LOCALE.md` e `docs/` (una sezione «Come si lanciano i test»), e la prova che **la stessa suite resta verde**.

---

## D. Resto del backlog (ordine di lavoro). Dettagli in `RIEPILOGO-TOTALE-2026-12-02-v7.md`

**D1. Ordine:** V-1 → **T-6** (slot, importantissimo) e **T-5** (Colonne sonore) → **T-2** (vinile) → **T-1** (solo dopo B7) → **C-6** (tileset: **3 immagini e stop**) → C-7 → resto (N-09, N-36, N-52, N-53 che si ferma al Quiz, N-55). Un gruppo iniziato si chiude prima del successivo.
**Per tenere i tempi bassi:** T-6, T-5, T-2 si provano con **test unitari** (numero di tick, angolo del braccio, scelta del titolo) **più un solo E2E** ciascuno (`@smoke`).

### D2. Buchi lasciati dai nove controlli della Caccia (STATUS 2/12, §C1)
1. **Punti** accesi di default in regia → **B10**.
2. **TV a 20 omini: budget frame mai misurato** (non esiste lo spec): aggiungi `@frame` su `/caccia` con 20 omini, CPU 4×, 1280×720 → `framesOver50 === 0` (è un'aggiunta piccola e va nel gruppo `e2e:frame`).
3. **`screen.orientation.lock('landscape')` assente** (c'è `requestFullscreen` e il pannello «GIRA IL TELEFONO»): aggiungilo con ripiego silenzioso dove non è supportato (iPhone).
4. **Nessun E2E del refresh** di TV e telefono a metà caccia: uno spec solo (`@smoke`): ricarica TV, ricarica telefono, la partita riprende (posizione, tesori trovati, punti).
5. **Apertura automatica dei telefoni e ritorno a fine prova** → **B12**.
6. **`npm run caccia:test` non gira su questa macchina** (manca `shapely` nel Python di sistema): usa il Python portatile 3.13 in `.tools/` come per il generatore, scrivilo in `docs/SETUP-LOCALE.md` e **fai girare i test Python in CI**. I test backend della Caccia non sono stati eseguiti nel giro: eseguili e riporta.

### D3. Promemoria delle richieste ancora aperte (versione corta)
- **T-6 Slot:** rumore da slot (`slotSpin` a tick che seguono il rullo, `slotStop`, `slotWin`) su **tutti i rulli** (categorie del Quiz, **temi della Musica**, e dove altro compare); mappa di tutti i rulli nel registro; m4a nuovi con la pipeline; pausa/ripresa; un solo proprietario del canale; test con `?audiodebug=1`.
- **T-5 Colonne sonore:** campo `work`/`workKind` per i 18 brani (tabella del v7), domanda «Da quale film, serie o cartone?», opera in TV grande, **mai sul telefono prima della fine**.
- **T-2 Vinile:** solchi SVG, 33 giri, braccio che si abbassa e avanza in proporzione a `currentTime/duration`, scratch in ingresso e uscita (m4a), anelli sonori SVG con `AnalyserNode` o ritmo fisso; **solo `transform`/`opacity`, ≤ 6 elementi**, N-10b non deve tornare rosso (il blur della copertina ha già un layer proprio: **non toccarlo**).
- **T-1 Temi:** 7 toni + 3 gradienti per ognuno degli 8 temi, eccezione scritta nei tre documenti di design (B7), contrasto AA testato in 8 temi, applicati a tutto l'applicativo e alla Caccia; assorbe N-54; sostituisci `gradient-text` in `leaderboard-detailed`.
- **C-6/C-7 Caccia:** telefono a **tessere vere** (autotiling, tileset originale o CC0 ricolorato, HUD stretto, personaggio 32×32, campo ≥ 80% dell'altezza), **3 immagini e stop**; poi TV (rilievo con hillshade, vegetazione per classi, concorrenti ≥ 28 px con anello e targhetta, X bianca con bordo).

**A fine giro:** suite piena **una volta** (in background), STATUS datato (`docs/STATUS-2026-12-03.md`, archivia il precedente), tabella voce → stato → commit → test, elenco di ciò che non è chiuso e perché, comando del tag **non eseguito**.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi docs/fix/RIEPILOGO-TOTALE-2026-12-03-v8.md (copialo lì), il v7 (dettaglio di T-1..T-6, C-6, C-7), docs/STATUS-2026-12-02.md e docs/ROADMAP-SECONDA-SERATA.md. Regole: un fix = un commit con test, fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx|V-xx], causa nel registro (3 righe prima di ogni voce), NESSUN tag, niente fix collaterali, framesOver50 === 0 sulla TV, non riscrivere la storia di main. Attendi le mie scelte B1, B2, B3, B7, B8, B9, B10, B11, B12: non cambiare quelle regole né i default prima.
Prima V-1 (timebox 2 ore): rendi Playwright molto più veloce senza togliere né allargare asserzioni e senza cancellare test. Oggi 55 test in ~50 minuti con workers 1 e ng serve; obiettivi: un fix <= 3 minuti (solo gli spec toccati), smoke <= 8, suite piena <= 20. Fai in ordine: una corsa piena in background con reporter json e tabella dei 15 test più lenti; tag @smoke/@frame/@lungo e script e2e:fix (--only-changed=origin/main), e2e:smoke, e2e:frame (da solo, in tempo reale), e2e:full; build di produzione + server statico al posto di ng serve (i test di frame sul build di produzione); scripts/e2e/parallelo.mjs con K shard (default 3, meno se la RAM è poca) con porte, H2 e output propri (E2E_FRONTEND_PORT/E2E_BACKEND_PORT) e controllo RAM oltre ai 3 GB di disco; sostituisci i waitForTimeout (ingressi 17, tv-telefoni 8, riepilogo 4, timeline 4) con attese su condizione, tranne dove il tempo è il requisito; setup per API e, con 14/20 squadre, solo 2-3 telefoni veri e il resto client WebSocket; flag solo-E2E di tempo accelerato (spento di default, rifiutato in produzione con test JUnit, vietato nei test di frame e di durata); ferma i processi orfani sulle porte E2E all'avvio; matrice --shard in CI. Consegna tabella prima/dopo e una sezione "Come si lanciano i test" in docs/SETUP-LOCALE.md, con la suite ancora verde. D'ora in poi a ogni fix solo i test unitari dell'area e lo spec toccato; la suite piena una volta sola a fine giro, in background, mai due corse insieme; se supera 25 minuti ferma e riporta il test lento.
Poi, in ordine: D2 (buchi della Caccia: spec @frame della TV a 20 omini, screen.orientation.lock con ripiego, un solo E2E di refresh, Python portatile e test caccia in CI, test backend della Caccia eseguiti e riportati; B10 e B12 solo dopo la mia risposta); T-6 slot e T-5 Colonne sonore; T-2 vinile (non toccare il layer del blur della copertina); T-1 solo dopo B7; C-6 telefono Caccia a tessere: 3 immagini di prova del tileset e FERMATI; C-7 solo dopo il mio OK; poi N-09, N-36, N-52, N-53 (ferma alla demo Quiz), N-55. Per T-6/T-5/T-2 test unitari più un solo E2E @smoke ciascuno. A fine lavoro: suite piena una volta, STATUS-2026-12-03 datato con tabella voce -> stato -> commit -> test, elenco di ciò che non è chiuso, comando del tag pronto ma NON eseguito.
```
