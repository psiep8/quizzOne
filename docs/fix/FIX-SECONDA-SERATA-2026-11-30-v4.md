# quizzOne — ROADMAP FIX v4 (30/11/2026) · controllo degli ultimi push

Riferimento: `main` a `df268e98` (29/11 23:57), VERSION 3.1.1, tag solo `v1.0.0` e `v2.4.0`.
Sostituisce l'elenco «cosa resta» del v3 (28/11) ma **non** i testi di dettaglio: restano `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md` (N-17…N-55) e `docs/fix/FIX-SECONDA-SERATA-2026-11-28-v3.md`.
Regole invariate: un fix = un commit con test, `fix|feat|chore(<area>): <cosa> [N-xx|M-xx]`, causa nel registro, **nessun tag senza il mio OK**, niente fix collaterali, test UI con Playwright vero (TV + telefoni) a 4/8/10/14/20 squadre. **D2 (Timeline) non si tocca: chiedi.**

---

## A. Cosa risulta fatto (verificato sui commit)

| Voce | Esito | Commit |
|---|---|---|
| M-01 formattatore «a parole» | **Fatto**: telefono e TV usano `formatSetteEMezzo`; nel codice «niente ½ in carta». Il CHANGELOG è rimasto indietro (vedi B1) | `a666841d`…`a4e4baa7`, `7ca9340c` |
| M-03 matta | **Fatto**: valore migliore da 0,5 a 7 | `7541b4ba` |
| M-02 banco | **Rifatto**: il banco gioca **dopo** la squadra e chiama finché la batte, il pareggio è suo; coperto se la squadra sballa | `4d8f870b`→`cf2ea375`, `122bc985` |
| M-05 E2E Sette e mezzo | **Verde** dentro la suite intera (27/30) | `6e55629f`…`f9f30e75` |
| Blackjack morto | **Tolto** (modalità, bonus, server `GameType`, scalette, sim); restano solo tavolo e canale del Sette e mezzo | `ea60386e`…`dc71a3e7` |
| N-03, N-06 | **Fatti** (prenotazione per round+manca, refresh bonus) | `0bb11ce4`, `e5582321` |
| N-07 (Musica: telefono lasciato allo snapshot) | **Corretto** (`00207c15`). **Attenzione:** il vecchio N-07 era il «tick infinito», **non risolto**: tieni due voci separate (**N-07a** snapshot = fatto, **N-07b** tick infinito = aperto, nessuna causa) | `00207c15`, `1992ce40` |
| N-09, N-10 (layout), N-11…N-16 | Fatti/parziali come da registro | — |

## B. Da correggere SUBITO sul Sette e mezzo (piccoli, ma visibili)

1. **CHANGELOG e docs dicono ancora «banco a 7,25»** (`CHANGELOG.md` riga 9, `docs/STATUS-2026-11-28.md` riga 29 è storico ma va marcato). Riscrivi la voce: «il banco gioca dopo la squadra e chiama fino a batterla; il pareggio è del banco». Aggiorna anche manuale, PRESENTATORE, MANUALE-TELEFONO, DESCRIZIONE-GIOCO, demo: **la stessa frase ovunque**, con `grep -r "7,25\|7.25"` = 0 fuori dai registri storici.
2. **Decisione per me (non decidere tu):** con la regola vera la squadra vince **al massimo il 37,7%** (strategia ottimale: stare da 3 in su), non più il 42–45%. Il naturale 7 e mezzo (7,2%) paga il doppio. L'AI propone di non toccare le probabilità e di regolare i **punti** (250/500). **Prepara per me due-tre alternative con numeri** (es. pareggio alla squadra; banco che si ferma da 5,5 anche se non batte; premio più alto) in una tabella da 100 000 mani; poi aspetta la mia scelta.
3. **Mano pilotata dal tavolo** (`3a7b4382`, `3074d1c2`, M-05): verifica con un test che **in produzione** (senza `?sim=1`) la mano pilotata **non esiste** e il timer ≤45 s a squadra funziona.
4. **Residui «blackjack» nel codice (29 file):** classifica ognuno in una tabella — canale/protocollo da tenere (`BLACKJACK_STATE`, `BLACKJACK_ACTION`, blob `blackjack-hand`, checkpoint) / nome di file da rinominare / testo da correggere. Fai **un commit di rinomina** con compatibilità WebSocket testata: `features/games/blackjack/` → `sette-e-mezzo-tavolo/`, `blackjack-refresh.spec.ts` → `sette-mezzo-refresh.spec.ts`, canali `SETTE_MEZZO_*`. Controlla in particolare `bed-loops.ts`, `bonus-entrance`, `demo-scripts.ts`, `round-recap-model.ts`, `test-doubles.ts`, `assets/audio/FONTI.txt`, `reliability.service.ts`. Poi `git grep -i blackjack` = 0 fuori dai registri storici.
5. Lo sticker `docs/stickers/quizzone-blackjack.svg` esiste ancora: **«7 E MEZZO · BATTI IL BANCO»**, file `quizzone-sette-e-mezzo.svg`, PNG/PDF rigenerati (non andare oltre la tappa approvata dello `SPEC-STICKER`).
6. E2E mancanti da riesaminare: carta coperta mai nei payload degli altri telefoni (sbalzo e mano normale); 4/10/20 squadre; pausa a metà mano; timeout.

## C. MUSICA — la struttura **non è ancora dimostrata** (dall'ultimo giro nessun commit di verifica)
Esiste il sacchetto dei temi e `MusicRoundService` salva lo stato, ma il registro **non ha la tabella** 4 round × 5 manche. Dati misurati oggi su `music-themes.json` (236 brani, 10 temi: 3 per epoca + 7 famiglie):

| Tema | hit | medio | difficile | artisti | max brani/artista |
|---|--:|--:|--:|--:|--:|
| Colonne sonore | 8 | 8 | **2** | 17 | 2 |
| Dance & disco | 9 | 12 | 4 | 22 | 4 |
| Italiano | 14 | 40 | 12 | 25 | 5 |
| Latino & tormentoni | 10 | 9 | **1** | 17 | 2 |
| Pop | 27 | 17 | **1** | 25 | 5 |
| Rap & trap | 7 | 8 | **2** | 16 | 2 |
| Rock | 21 | 16 | 8 | 26 | 5 |

Problemi concreti: (a) con **1 solo brano difficile** Pop e Latino non possono dare il mix 2 hit + 2 medi + 1 difficile **più di una volta in tutta la vita del gioco** (e mai senza ripetizioni su 3 serate); Rap e Colonne sonore reggono 2 serate. Decidi con me: pesca il «difficile» da un altro tema, oppure aggiungi brani. (b) **6 brani senza epoca**. (c) i 3 temi per epoca **si sovrappongono** alle famiglie: la chiave «nessun brano ripetuto» deve essere per **brano**, non per tema (`songKey`). (d) «un artista per round»: dimostrare che le 5 manche hanno 5 brani con **5 artisti diversi**.
Da consegnare: test backend + tabella nel registro per **ogni tema** (mix reale, artisti, brani liberi per serata); simulazione di 3 serate di fila (4 round, 10 temi, nessun tema ripetuto nella serata, nessun brano ripetuto, nessun artista doppio nel round); stato su server dopo refresh TV e pausa; nessuna soluzione nei payload dei telefoni; tempi 4 s / 12 s / 8 s, +200/+100, −50 solo al secondo ascolto, finestra 5 s; `audit-banche --ci` e `check:karaoke` verdi, output incollato; `musica-5-manche.spec.ts` esteso a **4 round** con temi diversi, refresh TV a metà round e 14 squadre. **N-07b (tick infinito)** resta aperto finché non si riproduce.

## D. N-10b — budget frame: ROSSO, nessuna causa affrontata
`framesOver50` = 1–2 in isolamento (ledger, striscia fasi, box audio). **Vietato** togliere o allargare il controllo. Una causa per commit con misura prima/dopo in tabella. Poi misura rivelazioni, feedback e aperture domanda di tutti i giochi. Due flake nella suite (`ingressi` badge, `tv-telefoni` N-03 Indovina chi): `df268e98` li ha toccati, **rilancia la suite intera** (30 test, 8 file) e riporta l'esito.

## E. Versionamento, pulizia, rename (nessun avanzamento dal v3: tutto ancora da fare)
- **Versione:** `VERSION`, `package.json` (radice e frontend) = 3.1.1; fonte unica `VERSION` + `scripts/versione.mjs` + test di coerenza; proposta **3.2.0**; CHANGELOG con sezione datata. Il CHANGELOG ha solo la voce «28 novembre» in testa: aggiungi 29/11 e 30/11. **Nessun tag**: prepara solo il comando.
- **Pulizia** (verifica ogni file prima di cancellare): `docs/FIX-PRE-SERATA.md`, `REPORT-GIRO-…23`, `REPORT-PARTITA-…24`, `REPORT-SERATA-40-8-…23`, `PULIZIA-REPORT.md`, `STRESS-REPORT.md`, `PROVA-DEVICE-F02-…`, `SETUP-SERATA-OGGI.md` (unisci in `SETUP-LOCALE.md`), `ROADMAP-POST-PRIMA-SERATA.md`, `BRAINSTORMING.md`; rinomina `PRESENTAZIONE-PUBGAME.md` → `PRESENTAZIONE-QUIZZONE.md` e aggiornala (7 e mezzo, 40 round, 5 atti); cancella `screenshot-sette-table-2.png` dalla radice e aggiungi a `.gitignore`. Ogni md tenuto porta in cima «Versione di gioco · data». Script `check:docs` per link rotti e parole vietate (Blackjack, PubGame, 7,25).
- **Rename tecnico (livello 2):** solo il piano, dopo la prova, con backup e migrazione dati.

## F. N-17 → N-55: **TUTTE APERTE** (nessun commit con queste sigle in tutta la storia)
Testo completo in `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md`. Per ognuna: leggi, scrivi **causa/stato attuale** nel registro, poi un commit con test UI.

| Gruppo | Voci | Stato |
|---|---|---|
| Quiz / punteggi | N-17 (4 manche, 60 s, ±1000) · N-41 penalità = premio · N-42 round non giocato · N-43 telefoni che non rispondono | Da fare |
| Indovina chi | N-20 categorie (Beyoncé) · N-21 4 manche ±500 · N-22 indizi rilevanti | Da fare |
| Timeline | N-23 4/6/8 opzioni · N-24 opzioni che non escono | **Chiedi D2** |
| Ruota | N-26 2 manche ±500 · N-34 niente ripetizioni · N-27 bersaglio prima in TV | Da fare |
| Bomba | N-29 banca più difficile · N-30 scoppio con suono (F-22 riaperta) · N-31 nessun malus con sole bombe | Da fare |
| Cavallo/Celebrità | N-36 8 manche, tetti +1500/−1000 | Da fare |
| Azzardo | N-37 niente fiches in TV · N-38 punta tutto + copertura ×1/0,75/0,5/0,25 · N-39 descrizione | Da fare |
| Biglie/Arena | N-45 entrata, corsa in alto · N-47 salti proporzionali · N-48 Arena ±10 | Da fare |
| Riepiloghi/flusso | N-18 · N-25 · N-28 · N-32 · N-35 (F-31) · N-40 · N-44 · N-33 · N-46 | Da fare (N-16 fatto) |
| D/E | N-49 Casino · N-50 coperta da §B · N-51 Cavallo · N-52 selfie/poster · N-53 demo (si ferma al Quiz) · N-54 temi · N-55 diploma | Da fare |

Ordine: **B → C → D → E → F** (nel F: Quiz → Indovina chi → Ruota → Bomba → Azzardo → Riepiloghi → Biglie/Arena → Cavallo → D/E). Aggiorna a ogni commit la tabella N-xx → stato → commit → test; una voce senza test UI resta «Da fare». A fine giro: STATUS nuovo datato, elenco di ciò che non è chiuso, comando del tag pronto e **non eseguito**.

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi docs/fix/FIX-SECONDA-SERATA-2026-11-30-v4.md (copialo lì), il v3 del 28/11, il file del 27/11 e docs/ROADMAP-SECONDA-SERATA.md. Regole: un fix = un commit con test, messaggio fix|feat|chore(<area>): <cosa> [N-xx|M-xx], causa nel registro, NESSUN tag, niente fix collaterali, test UI con Playwright vero a 4/8/10/14/20 squadre. D2 (Timeline) non si tocca: chiedimela.
Ordine: B, C, D, E, F del file v4. B: CHANGELOG/manuale/demo/presentazione dicono ancora "banco a 7,25": scrivi la regola vera ("il banco gioca dopo e chiama fino a batterti, il pareggio è suo") ovunque; la squadra vince al massimo il 37,7%: preparami 2-3 alternative con tabella da 100 000 mani e ASPETTA la mia scelta; verifica che la mano pilotata esista solo con ?sim=1; classifica i 29 file con "blackjack" e rinomina cartella, spec e canali in SETTE_MEZZO_* con test di compatibilità WS; sticker blackjack -> "7 E MEZZO · BATTI IL BANCO". C: Musica non è dimostrata: test e tabella per ogni tema (mix hit/medio/difficile, artisti, brani liberi), simulazione di 3 serate (4 round x 5 manche, 10 temi senza ripetizione, nessun brano o artista doppio, chiave per brano), Pop e Latino hanno 1 solo brano difficile (proponi la soluzione), 6 brani senza epoca, stato su server dopo refresh, E2E a 4 round, audit-banche --ci e check:karaoke con output incollato; separa N-07a (fatto) da N-07b (tick infinito, aperto). D: N-10b resta rosso, una causa per commit con misure prima/dopo, vietato togliere o allargare il controllo; rilancia la suite intera e riportala. E: fonte unica VERSION, script di propagazione, test di coerenza, proposta 3.2.0, CHANGELOG 29 e 30/11, pulizia md (verifica prima di cancellare), rinomina PRESENTAZIONE-PUBGAME.md, via lo screenshot dalla radice; rename tecnico solo il piano. F: N-17…N-55 sono tutte aperte: per ognuna scrivi causa/stato attuale nel registro e poi un commit con test UI, nell'ordine del file. A fine lavoro: STATUS datato, tabella N-xx -> stato -> commit -> test, elenco di ciò che non è chiuso e comando del tag pronto ma NON eseguito.
```
