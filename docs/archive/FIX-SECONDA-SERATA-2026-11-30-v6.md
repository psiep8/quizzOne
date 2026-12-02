# quizzOne — ROADMAP FIX v6 (30/11/2026, ore 17:40) · controllo dei push del pomeriggio

Riferimento: `main` a `52877983` (30/11 17:30), VERSION 3.2.0, nessun tag (`v1.0.0`, `v2.4.0`). `git status` pulito.
Sostituisce il v5 (che l'AI ha già messo in `docs/fix/`). Dettaglio: `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md` (N-17…N-55), registro `docs/ROADMAP-SECONDA-SERATA.md`, stato `docs/STATUS-2026-11-30.md`.
Regole invariate: un fix = un commit con test, `fix|feat|chore(<area>): <cosa> [N-xx]`, causa nel registro, **nessun tag senza il mio OK**, niente fix collaterali, prova UI con Playwright vero a 4/8/10/14/20 squadre, **D2 (Timeline) non si tocca**.

---

## A. Cosa è chiuso oggi (verificato sui commit e sullo STATUS)

| Voce | Esito | Commit |
|---|---|---|
| **M-03** lobby: il rosso a 14 squadre era la misura, non il layout | Chiuso | `863cb16e` |
| **N-10b** Musica: `frame=17ms/0` (prima 384 ms/5) | Chiuso **in isolamento** (vedi C1) | `828a55f8` |
| **N-33** schermata bianca / entrata | Chiuso: unit 157/157, Playwright 5/5 a 4/8/10/14/20 + 20 telefoni veri | `b06a7719` |
| **N-46** flash «riconnessione» | Chiuso: badge 4/4, `cls=0 shift=0` | `98babb79` |
| **N-07b / N-42 / N-43** | **Diagnostica attiva, causa NON riprodotta** (giusto non chiuderle): `?diag=1`, `window.quizzOneDiag()` | `0c42abe2`, `c91a518d`, `f80aa1da` |
| `check:docs` + `check:versione` in `npm test`; lock/Dockerfile/avvio seguono `VERSION` | Chiuso | `f7ec6452`, `cdd827da`, `bf504dca` |
| Piano rename con il remote reale (`psiep8/quizzOne`) | Chiuso | `7cf472c5` |
| **Suite Playwright piena: 36 passati, 0 falliti (31 min)**; `npm test` 968 passati; `ng build` ok | Verde | — |

Bene: oggi nessun rosso. **N-13** è **chiuso** (`434dbe60` primo round che aspetta i telefoni, `380a07dc` classifica rapida dopo il bonus); **N-15** è **chiuso** (`0b5a8088`, `d1984bcb`): flash, classifica da film con statistiche, suono e coriandoli di carta dal 5° e dal 4° posto; l'avanzamento in regia è «CHIUDI RIEPILOGO». L'AI ha anche **corretto lo STATUS** («F non è bloccato dal JDK»).

## B. Decisioni che aspettano me (l'AI non le prende)

| # | Decisione | Proposta dell'assistente |
|---|---|---|
| **B1** | Banco del Sette e mezzo (oggi squadra al 37,7%) | **Pareggio alla squadra → 41,7%** (altre: banco fermo da 5,5 → 42,7%; da 6 → 44,6%) |
| **B2** | Musica: Pop e Latino hanno **1 solo brano difficile** | Ora: il difficile si pesca da un altro tema; poi aggiungere brani |
| **B3** | `check:karaoke` rosso (mancano `lyrics-bonus-it.json` e 64 clip) | Opzione (b) dello STATUS: **salta con avviso se i media mancano, fallisce con `--require` in serata** |
| **B4** | Lobby a **20 squadre a 720p**: l'ultima riga è ritagliata (`.lobby` ha `overflow: hidden`) | **Griglia auto-fit a 4 colonne × 5 righe, righe più strette, niente scorrimento** |
| **B5** | D2 Timeline (4/6/8 opzioni, gioco che la sostituisce nell'atto 1) | Resta bloccata |
| **B6** | Tag v3.2.0 | Dopo la prova in sala |

→ **Rispondo io con una riga per ognuna** (es. «B1 pareggio, B2 a, B3 b, B4 ok»): l'AI applica subito la scelta con commit e test. Finché non rispondo **non cambia** quelle regole.

## C. Controlli da fare sul lavoro già «chiuso» (non fidarsi del verde)

1. **N-10b è chiuso solo in isolamento.** Lo STATUS dice che il costo del primo render è stato **spostato durante il rullo, non eliminato**, e che restano **~60 ricalcoli di stile al secondo**. Il 29/11 il **flusso reale** misurava 433 ms/27 frame. Richiesta: misura anche **`ingressi` nel flusso reale** (TV + 3 telefoni, round Musica a metà partita, CPU 4×, 1280×720) **e** il rullo stesso (un salto durante il rullo si vede in sala quanto uno all'ingresso). Se nel flusso reale `framesOver50` ≠ 0, N-10b **si riapre**. Poi ridurre i 60 ricalcoli/s (animazioni solo `transform`/`opacity`, niente `getBoundingClientRect` in ciclo).
2. **Diagnostica N-07b/N-42/N-43:** aggiungi in regia un pulsante **«SCARICA DIAGNOSTICA»** (file JSON con ora, round, fase, modalità, `inputReady` e motivo, loop audio accesi) e un riquadro «ultimi 20 eventi» dietro `?debug=1`, così dopo la serata mi basta **un file** per capire. Test: il file non contiene soluzioni né token di sessione.
3. **Storia git riscritta:** `52877983` dice che `origin/main` aveva gli stessi 13 commit con **hash diversi** e ha fatto un merge. Chiedi a me **chi ha riscritto il remoto** e non riscrivere mai la storia di `main` (niente `push --force`). Controlla che il branch della mappa (`feature/treasure-hunt-godot`, base `df268e98`) abbia ancora una base valida (`git merge-base`) e dimmelo; **non toccare quel branch**.
4. **JDK:** `.tools/` non c'è in questa copia, ma il JDK di sistema risponde. Se il JDK deve essere portabile per il PC della serata, aggiungi a `SETUP-LOCALE.md` il comando che lo ricrea e **provalo da zero** (clone pulito → `npm test` → backend parte).

## D. F — prossimi gruppi (ordine per valore in sala)

Per **ogni voce**, prima di scrivere codice, nel registro **3 righe**: stato attuale nel codice (file, valori), cosa cambia, test che lo prova. Poi: test che fallisce → fix → test verde (UI dove si vede) a 4/8/10/14/20 → tabella N-xx → stato → commit → test. Se una voce cambia i punteggi: **prima** una funzione pura + tabella max/min in `docs/PUNTEGGI-MASSIMI-MINIMI.md`, poi la UI.

| Gruppo | Voci | Criteri di accettazione principali |
|---|---|---|
| **2 Quiz** | **N-17** 4 manche, 60 s reali, round ±1000, quote per difficoltà 1/2/3 (oggi 3×15 s) · **N-41** penalità = premio (±500…±100; oggi la mancata vale −metà) · **N-18** respiro fra manche e barra tempo | `scoring-rules.ts`, manuale, demo e `PUNTEGGI` coerenti; sparisce la riga «fino a 1500»; test che somma massimo e minimo del round; una domanda in più per round senza sforare 60 s |
| **3 Indovina chi** | **N-20** un ambito primario per persona (Beyoncé non esce in «storia/letteratura»), audit Wikidata con lista delle incoerenze · **N-21** 4 manche (arte-lett-storia-scienza · musica · cinema-TV-spettacolo-attualità · sport-motori) ±500, round ±2000, ≥60 persone per ambito · **N-22** indizi rilevanti (vita, carriera, eventi), non la data di nascita | Test della banca: ogni manca estrae solo persone del suo ambito; conta persone per ambito; indizi senza date di nascita nei primi tre |
| **4 Ruota** | N-26 2 manche ±500, 2 proverbi · N-34 niente ripetizioni (bandiere e proverbi) · N-27 bersaglio **prima in TV** poi telefoni (≤100 ms, stesso `showAt`) | Banca sufficiente per 3 serate; test dell'ordine TV → telefono |
| **5 Bomba** | N-29 banca più difficile e crescente · N-30 scoppio con suono a tutto schermo, anche con `prefers-reduced-motion` e audio non sbloccato (F-22 riaperta) · N-31 nessun malus se restano solo bombe (disinnesco festoso) | Test UI dello scoppio con audio; test regola «solo sceglie bomba con casella sicura» |
| **6 Azzardo** | N-37 niente fiches scelte in TV · N-38 **punta tutte le fiches** (le non puntate valgono perse), copertura ×1 / 0,75 / 0,5 / 0,25, perdite invariate, contatore «fiches da puntare» · N-39 descrizione approfondita | Sim 10 000 prima; UI telefono con contatore; leggibile a 3 m |
| **7 Riepiloghi** | N-25 · N-28 (dal peggiore al migliore, con suspense) · N-32 · N-35 (F-31, riaperta) · N-40 · N-44 | Pagine con 4→20 squadre; il test guida la UI vera |
| **8 Biglie/Arena/Cavallo/Casino** | N-45 entrata + corsa (non solo le prime 6) · N-47 salti proporzionali (avanti F×(0,6+0,8d), indietro B×(1,4−0,8d); sim 10 000) · N-48 Arena **±10 a risposta**, via piazzamento, punteggio finale chiaro al 40° · N-36 Cavallo 8 manche · N-49 · N-51 | Sim con tabella; Playwright |
| **9 Timeline** | N-23 · N-24 | **Blocco B5 (D2)** |
| **10 Feature** | N-52 selfie/poster · N-53 demo (si ferma al Quiz per il mio OK) · N-54 temi Gold/Black/K-pop · N-55 diploma | |

Riepiloghi e flusso: l'AI proceda nell'ordine 2 → 3 → 4 → 5 → 6 → 7 → 8; il 9 solo dopo B5; il 10 per ultimo.

## E. A fine giro
STATUS datato, tabella N-xx → stato → commit → test, elenco di ciò che non è chiuso e perché, comando del tag **non eseguito**. Se non c'è tempo per un gruppo intero, **chiudi il gruppo che hai iniziato** (non lasciarlo a metà) e dimmi dove sei arrivato.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi FIX-SECONDA-SERATA-2026-11-30-v6.md (mettilo in docs/fix/ e rimuovi il v5; è lo stesso backlog aggiornato), docs/STATUS-2026-11-30.md, docs/ROADMAP-SECONDA-SERATA.md e il file del 27/11. Regole: un fix = un commit con test, fix|feat|chore(<area>): <cosa> [N-xx], causa nel registro, NESSUN tag, niente fix collaterali, Playwright vero a 4/8/10/14/20 squadre. D2 (Timeline) non si tocca. Non riscrivere mai la storia di main e non fare push --force.
Fai in quest'ordine. (1) §C: misura N-10b anche nel FLUSSO REALE (TV + 3 telefoni, Musica a metà partita, CPU 4x, 1280x720) e il rullo; se framesOver50 non è 0, N-10b si riapre; riduci i ~60 ricalcoli di stile al secondo. Aggiungi in regia "SCARICA DIAGNOSTICA" (JSON con ora, round, fase, modalità, inputReady col motivo, loop audio accesi; niente soluzioni né token) e il riquadro ultimi 20 eventi dietro ?debug=1. Dimmi chi ha riscritto la storia del remoto, verifica la base del branch feature/treasure-hunt-godot senza toccarlo. Prova da zero il ripristino del JDK portabile e scrivilo in SETUP-LOCALE.md. (2) Applica B1-B4 SOLO quando ti scrivo la scelta; fino ad allora non cambiare banco, Musica Pop/Latino, check:karaoke e lobby a 20 squadre. (3) §D, gruppi 2,3,4,5,6,7,8 nell'ordine: prima di ogni voce scrivi nel registro 3 righe (stato attuale nel codice con file e valori, cosa cambia, test che lo prova); poi test che fallisce, fix, test verde con la UI vera, tabella N-xx -> stato -> commit -> test. Se una voce cambia i punteggi: prima funzione pura + tabella max/min in docs/PUNTEGGI-MASSIMI-MINIMI.md, poi la UI. N-07b, N-42, N-43 restano aperte finché non c'è la causa. Finisci sempre il gruppo che hai iniziato. A fine lavoro: STATUS datato, elenco di ciò che non è chiuso, comando del tag pronto ma NON eseguito.
```
