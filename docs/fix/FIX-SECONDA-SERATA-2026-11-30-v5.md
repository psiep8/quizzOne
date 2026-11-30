# quizzOne — ROADMAP FIX v5 (30/11/2026, ore 12:50) · controllo degli ultimi push

Riferimento: `main` a `91270cc5` (30/11 12:40), VERSION **3.2.0**, nessun tag creato (`v1.0.0` e `v2.4.0` soli).
Sostituisce il v4. Restano la fonte di dettaglio `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md` (testo di N-17…N-55) e `docs/ROADMAP-SECONDA-SERATA.md` (registro delle cause).
Regole invariate: **un fix = un commit con test**, `fix|feat|chore(<area>): <cosa> [N-xx|M-xx]`, causa nel registro, **nessun tag senza il mio OK**, niente fix collaterali, test UI con Playwright vero (TV + telefoni) a 4/8/10/14/20 squadre. **D2 (Timeline) non si tocca.**

---

## A. Cosa è chiuso (verificato sui commit)

| Blocco | Esito | Commit / test |
|---|---|---|
| **B1** una sola frase sulla regola del banco in ogni testo («il banco gioca dopo e chiama fino a batterti; il pareggio è suo») | Fatto | `7b77bed5`, `regola-banco.test.mjs` 4/4 |
| **B2** alternative al banco su 100 000 mani | Fatto (tabella); **regola non cambiata, attende me** | `946c017a` |
| **B3** mano pilotata solo con `?sim=1` | Fatto | `add876d2` |
| **B4** rinomina Sette e mezzo (cartella, canali `SETTE_MEZZO_*`, blob, endpoint, audio, E2E); `git grep -i blackjack` = 0 | Fatto | `06d983b1` |
| **B5** sticker «7 E MEZZO · BATTI IL BANCO», logo tondo con carte napoletane | Fatto | `1b45a94e`, `529a1c99` |
| **C** Musica misurata: 10 temi + 3 serate simulate | Fatto (misura); **un problema aperto** (§B2) | `9e765565`, `musica-temi.test.mjs` 5/5 |
| **E** versione unica 3.2.0, `check:docs`, `check:versione`, CHANGELOG 29/30, pulizia md, piano rename | Fatto | `ecf63943` |
| Suite frontend | 948 passati, 2 saltati; `ng build` verde; `audit:banche --ci` OK | — |
| **JDK** portabile in `.tools` → Maven e Playwright **ora girano** | Fatto | `0ae75f4c` |

**Attenzione:** lo STATUS del 30/11 dice «F bloccato dal JDK»: **non è più vero** (JDK in `0ae75f4c`). Aggiornalo: F parte ora.

## B. Decisioni che servono a ME (l'AI non le prende)

**B1 — Banco (B2 di ieri).** Vittorie della squadra con strategia ottimale:

| Regola | Squadra vince |
|---|--:|
| Banco gioca dopo, chiama fino a batterti, pareggio al banco (**attuale**) | **37,7%** |
| Stessa regola, **pareggio alla squadra** | 41,7% |
| Banco si ferma da 5,5 | 42,7% |
| Banco si ferma da 6 | 44,6% |

Proposta dell'assistente (non vincolante): **pareggio alla squadra (41,7%)**, perché non tocca l'aspetto naturale del banco e basta una riga di regola. → **Scegli tu**; finché non rispondo, l'AI non cambia nulla.

**B2 — Musica: Pop e Latino hanno 1 solo brano «difficile».** Opzioni: (a) il difficile si pesca da un altro tema (solo codice, subito); (b) aggiungere brani (servono i media); (c) accettare la ripetizione fra serate. Proposta: **(a) ora, (b) quando ci sono i file**. → **Scegli tu.**

**B3 — D2 Timeline** (4/6/8 opzioni negli atti 2/4/5 e gioco che la sostituisce nell'atto 1). Resta bloccata (blocca N-23).

**B4 — Tag v3.2.0:** pronto, **non eseguito**; lo do io dopo la prova in sala.

## C. Rossi veri emersi dalla prima suite Playwright (30 test: **25 ok, 4 rossi, 2 non eseguiti**)

Priorità **alta**, prima di F, perché possono essere difetti reali di serata:
1. **`liste-squadre › 14 squadre`: rosso dopo 14,5 minuti di lobby.** Con 14 squadre vere la lobby non si completa: **non è un flake finché non lo dimostri**. Leggi il log, riproduci con 8 e 14, trova la causa (ingresso, STOMP, rendering, tempo di `waitFor`?). Se è un difetto reale è anche la prima ipotesi per **N-43** (telefoni che non rispondono).
2. **`sette-mezzo › M-01/M-02`: rosso dopo 10 minuti** (era verde il 29/11 dopo `e738d00f`/B4): rilancia dopo la rinomina; se rosso, causa nel registro.
3. **`tv-telefoni › N-03 Indovina chi`: rosso dopo 2,9 minuti** (stesso test già flaky il 29/11). Dopo `ba83741e` rilancia **tre volte**; se una su tre cade, non è chiuso.
4. **`ingressi › N-10 Musica isolata`**: è la misura di N-10b (vedi D). 
5. Il processo ha chiuso i server mentre i dettagli si stavano ancora scrivendo: **rilancia la suite piena con `--reporter=list,html` e salva il report**, così i rossi hanno motivo scritto.
6. **`check:karaoke` rosso** per file assenti (`lyrics-bonus-it.json` manca, 64 clip non versionate): decidi con me se servono in repo o se il controllo salta con avviso quando i media non ci sono.

## D. N-10b — budget frame (ancora ROSSO, ora misurabile)

Dato di oggi: Musica isolata, **5 frame oltre 50 ms, massimo 384 ms**. Il fix `91270cc5` (niente `AudioContext` senza brano) ha eliminato il task lungo a t=106 ms **ma la misura non scende** (179/305 ms): il costo dominante è il **primo render della scena**, comune a tutte le scene a CPU 4×.
Piano obbligatorio (un commit per causa, misura prima/dopo in tabella):
1. **Profila** il primo render con il tracciato di Chrome (Performance, CPU 4×, 1280×720): chi occupa i 300 ms (template troppo grande? `@for` non tracciato? immagini senza `decode`? stili ricalcolati?).
2. **Struttura:** scena montata **prima** e mostrata solo con `opacity` (pre-render nascosto), `@defer`/`ChangeDetectionStrategy.OnPush` sui blocchi pesanti, nessun ricalcolo di layout durante l'ingresso (solo `transform`/`opacity`).
3. Poi ledger, striscia fasi, box audio (come da v4).
4. Misura anche rivelazioni, feedback, aperture domanda in tutti i giochi.
Vietato togliere o allargare il controllo `framesOver50 === 0`.

## E. Versionamento, pulizia, rename — chiusi; verifiche di rifinitura
- `check:docs` e `check:versione` devono diventare **parte della CI/di `npm test`** (se non lo sono già) e fallire su «Blackjack», «PubGame», «7,25» fuori dallo storico.
- **Rename tecnico:** solo il piano (`docs/RENAME-TECNICO.md`). Il repo GitHub sembra già rinominato (`psiep8/quizzone`, il branch della mappa è lì): aggiorna il piano con lo stato reale di remote, README, link e badge, e **verifica `git remote -v`**.
- `git status` pulito: nessun file non committato lasciato (round-recap, fixtures e2e, `scripts/e2e/backend.mjs`): elenca cosa resta e chiedimi.

## F. N-17 → N-55 — tutte da fare, ora con Playwright disponibile

Nessuna voce ha un commit. Il registro (sezione F) ha lo stato attuale di ognuna. **Ordine di lavoro (valore per la prossima serata):**

| # | Gruppo | Voci | Nota |
|---|---|---|---|
| 1 | **Affidabilità** | N-42 round non giocato · N-43 telefoni che non rispondono · N-46 flash «riconnessione» · N-33 schermata bianca | Prima di tutto: sono i danni visibili. Si legano a §C1 |
| 2 | **Quiz** | N-17 (4 manche, 60 s reali; oggi 3×15 s) · N-41 penalità = premio (oggi la mancata vale −metà) · N-18 respiro | Cambia `scoring-rules.ts`, manuale, demo |
| 3 | **Indovina chi** | N-20 categorie · N-21 4 manche ±500 (oggi 3×333) · N-22 indizi rilevanti | Serve anche la banca per ambito (≥60 persone) |
| 4 | **Ruota** | N-26 2 manche ±500 · N-34 niente ripetizioni · N-27 bersaglio prima in TV | |
| 5 | **Bomba** | N-29 banca · N-30 scoppio con suono (F-22 riaperta) · N-31 nessun malus con sole bombe | |
| 6 | **Azzardo** | N-37 niente fiches in TV · N-38 punta tutto + copertura ×1/0,75/0,5/0,25 · N-39 descrizione | Sim 10 000 prima |
| 7 | **Riepiloghi** | N-25 · N-28 · N-32 · N-35 (F-31) · N-40 · N-44 | Pagine con tante squadre, peggiore→migliore con suspense |
| 8 | **Biglie/Arena/Cavallo** | N-45 · N-47 (sim 10 000) · N-48 Arena ±10 · N-36 · N-49 · N-51 | |
| 9 | **Timeline** | N-23 · N-24 | **Blocco D2** |
| 10 | **Feature** | N-52 selfie/poster · N-53 demo (si ferma al Quiz) · N-54 temi · N-55 diploma | |
| — | **Aperte senza causa** | N-07b tick infinito · N-42 · N-43 | Serve riproduzione o log di sala: se non riproducibili, **dillo** e chiudi con «non riproducibile» + strumento di diagnosi (log con orario e stato), non con «Fatto» |

Per ogni voce: causa/stato attuale nel registro → test che fallisce → fix → test verde (UI dove l'utente vede il difetto) → tabella N-xx → stato → commit → test.

## G. Ordine dei commit di oggi
1. §C1 (14 squadre) · 2. §C2/C3 (rilancio e cause) · 3. §D profilo + struttura · 4. F gruppo 1 → 2 → 3 … · 5. `check:*` in CI · 6. STATUS nuovo datato (togli «bloccato dal JDK»).
Quando rispondo a §B, l'AI applica subito la scelta con commit e test (banco: `sette-e-mezzo-rules.ts` + testi + sim; Musica: `MusicRoundService` + test 3 serate).

**A fine giro:** STATUS datato, tabella voce → commit → test, elenco di ciò che non è chiuso e perché, comando del tag **non eseguito**.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi docs/fix/FIX-SECONDA-SERATA-2026-11-30-v5.md (copialo lì; sostituisce il v4), il file del 27/11 e docs/ROADMAP-SECONDA-SERATA.md. Regole: un fix = un commit con test, fix|feat|chore(<area>): <cosa> [N-xx|M-xx], causa nel registro, NESSUN tag, niente fix collaterali, Playwright vero a 4/8/10/14/20 squadre. D2 (Timeline) non si tocca. B e C del 28-29/11 sono chiusi; il JDK è in .tools, quindi F NON è più bloccato: correggi lo STATUS.
Ordine: (1) §C: il rosso "14 squadre" dopo 14,5 minuti di lobby va trattato come difetto reale fino a prova contraria (riproduci a 8 e 14, trova la causa, è anche l'ipotesi per N-43); rilancia sette-mezzo M-01/M-02 e tv-telefoni N-03 tre volte ciascuno; rilancia la suite piena con report HTML salvato; decidi con me il caso check:karaoke (file assenti). (2) §D N-10b: la Musica isolata fa 5 frame oltre 50 ms (max 384 ms), il costo è il primo render della scena a CPU 4x: profilo con Chrome Performance, poi fix strutturale una causa per commit con misura prima/dopo, vietato allargare o togliere il controllo. (3) §F nell'ordine della tabella (affidabilità, Quiz, Indovina chi, Ruota, Bomba, Azzardo, Riepiloghi, Biglie/Arena/Cavallo, poi Timeline che attende D2 e feature). Per ogni voce: causa/stato nel registro, test che fallisce, fix, test verde con la UI vera. N-07b, N-42, N-43 se non riproducibili: scrivilo e aggiungi diagnostica (log con orario e stato), non chiuderle come Fatto. (4) check:docs e check:versione dentro npm test; aggiorna il piano rename con lo stato reale del remote GitHub; elenca i file non committati e chiedimi. ATTENDI le mie scelte su banco (§B1) e Musica Pop/Latino (§B2): non cambiare quelle regole prima. A fine lavoro: STATUS datato, tabella N-xx -> stato -> commit -> test, elenco di ciò che non è chiuso, comando del tag pronto ma NON eseguito.
```
