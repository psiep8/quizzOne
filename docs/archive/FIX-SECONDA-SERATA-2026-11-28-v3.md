# quizzOne — FIX v3 (28/11/2026) · 7 e mezzo · Musica · N-10b · Versioni · Pulizia · Sticker

Riferimento: `main` a `07133b63` (VERSION 3.1.1). Questo file **si somma** a `FIX-SECONDA-SERATA-2026-11-27.md` (testo completo di N-17…N-55): quello **non va cancellato**, va spostato in `docs/fix/` e resta la fonte di dettaglio. §10 elenca TUTTE le voci aperte.
Regole di lavoro (invariate): **un fix = un commit con test**, messaggio `fix|feat|chore(<area>): <cosa> [N-xx|M-xx]`, la **causa** scritta in `docs/ROADMAP-SECONDA-SERATA.md`, **nessun tag** fino al mio ok, nessuna correzione collaterale. Le interfacce si provano con il **banco Playwright vero** (TV + telefoni), non solo con i test unitari: con **4, 8, 10, 14, 20 squadre**. Una voce non è «Fatto» finché il test che guida la UI non passa.

Stato dichiarato dal registro: N-16 fatto, N-17…N-48 aperte, D2 (Timeline) non toccata, N-07 aperta, N-09 parziale, N-10b rossa. **Nessuna di queste va dichiarata chiusa senza prova.**

---

## 1. SETTE E MEZZO al posto del Blackjack (PRIORITÀ MASSIMA)

### 1.1 Stringhe: «E MEZZO», MAI «.5» o «,5» (bug visibile oggi)
Trovato: `remote.component.html` righe ~728 e ~746 stampano `blackjackState()?.handTotal` grezzo → il telefono mostra «5.5». Le righe ~679–698 sono ancora il vecchio markup a 21.

**Fix M-01 — un solo formattatore.** Crea `formatSetteEMezzo(total: number): string` in `features/games/sette-e-mezzo/` (puro, testato) e usalo **ovunque**: TV, telefono, regia, riepilogo, classifica, demo, manuale, audit, test. Tabella obbligatoria:

| valore | testo |
|---|---|
| 0,5 | `MEZZO` |
| 1 | `UNO` (o `1`, ma sempre uguale ovunque) |
| 1,5 | `UNO E MEZZO` |
| 5,5 | `CINQUE E MEZZO` (cifre ammesse: `5 E MEZZO`, ma scegli UN formato e usalo ovunque) |
| 7 | `SETTE` |
| 7,5 | `SETTE E MEZZO` |
| >7,5 | `SBALLATO` (+ il valore nello stesso formato) |

- Anche le etichette carta: le figure valgono «MEZZO», la carta non porta «½» in cifra; la matta (vedi 1.3) si chiama «LA MATTA».
- **Test «niente punto»:** un test che renderizza TV, telefono, regia e riepilogo per **tutti i totali possibili** (0,5…7,5 e sballi) e fallisce se nel testo compare `/\d[.,]5/` o `½`. Più un `grep` in CI su `features/**` per `handTotal` stampato senza formattatore.
- Anche gli **annunci vocali / etichette ARIA** e la `console`-less UI: stesso formato.

### 1.2 Banco: regola da giustificare (non lasciare 7,25)
Trovato: `BANCO_SOGLIA = 7.25` e commento «il banco pesca sul 7, sta sul 7,5, squadra 42–45%». **Il banco che pesca sul 7 non è naturale** e si legge come un trucco.
- Riesegui `scripts/sim/sette-mezzo.mjs` con **più strategie di squadra** (sempre sotto 5,5 / sotto 6 / sotto 6,5 / casuale / ottimale) e **più soglie del banco** (5,5 / 6 / 6,5 / 7). Scrivi in `docs/ROADMAP-SECONDA-SERATA.md` la **tabella delle percentuali di vittoria della squadra**.
- Obiettivo: squadra **42–45%** con strategia ragionevole **e** banco che sembra una regola da gioco vero (es. «il banco pesca fino a 5 e mezzo e si ferma da 6»). Se serve la soglia 7 per stare nella forbice, **non deciderla tu**: riportami la tabella e le alternative (es. pareggio al banco, 7 e mezzo reale che vince tutto).
- Testo regola: il manuale (`shared/manual/manual-content.ts` ~271–272, «7,5», «7,25») e la TV devono dire la stessa cosa del codice. Niente «7,25» visibile a giocatori.

### 1.3 Matta
La spec dice: Re di denari = matta, valore **scelto in automatico** nel modo migliore per la mano. Il codice dice «½ o 1». Verifica con un test **esaustivo** (tutte le mani da 1 a 6 carte con matta) che la scelta sia davvero la migliore sotto 7,5 e che il caso «matta + figura = sette e mezzo reale» sia gestito. Se la regola è un'altra, correggi codice o spec **e scrivi quale**.

### 1.4 Autorità e ripresa
Il mazzo e le carte coperte sono nella TV, non nel server (deviazione dalla spec). Minimo richiesto: test E2E che (a) la **carta coperta non arriva mai agli altri telefoni** (ispeziona i payload STOMP), (b) **refresh TV** e **refresh telefono** riprendono la **stessa mano**, (c) pausa/ripresa e timeout (≤45 s a squadra) non cambiano il mazzo. Se (b) fallisce, sposta mazzo e mano in `GameStateService` (server) con seed salvato.

### 1.5 Codice Blackjack morto
Rimuovi tutto ciò che è irraggiungibile: `features/games/blackjack/*`, `features/bonus/blackjack/*`, `e2e/blackjack-refresh.spec.ts` (sostituito da uno Sette e mezzo), menzioni in `scoring-rules.ts`, `round-durations.ts`, `game-mode-type.ts`, `ws-action.ts`, `audio-lab`, `bonus-entrance`, `tv-timing.ts`, `demo-scripts.ts`, `round-recap-model.ts`, `test-doubles.ts`, markup ~679–698 del telefono, `GameType.BLACKJACK` e usi backend (PartyGameService, GameStateService, ReliabilityController, WebSocketConfig).
- Canali `BLACKJACK_STATE`, `BLACKJACK_ACTION`, blob `blackjack-hand`: **rinominali** in `SETTE_MEZZO_*` oppure lasciali con un commento e una voce nel registro (decidi tu, ma niente nome «Blackjack» in testi visibili). Il rename del protocollo va in un commit a parte con test di compatibilità WebSocket.
- Un commit per area (frontend codice, backend, e2e). Dopo: `git grep -i blackjack` = **0** fuori da CHANGELOG/registro storico.

### 1.6 E2E obbligatorio Sette e mezzo (TV + 3 telefoni)
Mano normale; sballo; sette e mezzo reale; timeout; refresh TV; refresh telefono; pausa; 4/10/20 squadre; il totale in lettere sempre in formato «E MEZZO»; premio bar (nessun punto, nessuna cifra di denaro). Più `scripts/sim` ancora verde.

### 1.7 Allineamento testi
`GUIDA-SECONDA-SERATA.md`, `DESCRIZIONE-GIOCO.md`, `docs/PRESENTATORE.md`, `docs/MANUALE-TELEFONO.md`, `docs/TEMPI-SERATA.md`, `docs/PUNTEGGI-MASSIMI-MINIMI.md`, README, PDF/presentazione, demo: «Sette e mezzo», regole, premio bar. Carte: `LICENZE.md` CC0 mantenuto, `scarica-napoletane.mjs --check` verde.

---

## 2. MUSICA — verifica completa (4 round × 5 manche)

Struttura da **dimostrare con test e tabella nel registro** (non basta il codice):
1. **4 round da 5 manche** = 20 brani a partita (con Musica 4 volte); in ogni **round un tema**; **10 temi** in un sacchetto, estratti **senza ripetizione**; temi persistiti **lato server** e ripresi dopo refresh TV e pausa.
2. **Un artista per round** e **mix 2 hit + 2 medi + 1 difficile** per round. Calcola e metti in tabella il mix reale per ognuno dei 10 temi, **compresi i 3 temi per epoca** (mai misurati) e **Pop/Latino che ha un solo brano difficile** (impossibile il mix → dì cosa fai: pesca da fuori tema o riduci). 6 brani **senza epoca**: assegnali o escludili.
3. **Nessun brano ripetuto nella partita**; brani Karaoke esclusi; `startAt` rispettato.
4. Tempi: ascolto 1 = **4 s**, ascolto 2 = **12 s**, rivelazione 8 s; **+200/+100**, malus **−50 solo al secondo ascolto**; finestra di risposta **5 s**; audio pulito (un solo proprietario, `?audiodebug=1` senza canali doppi).
5. **Nessuna soluzione** nei payload dei telefoni (`cleanValue` ricorsivo, test sui frame STOMP).
6. `npm run audit-banche -- --ci` **verde** (incolla l'output nel registro); `check:karaoke` verde.
7. E2E `musica-5-manche.spec.ts` esteso a **4 round** con temi diversi, refresh TV a metà round, pausa, 4 e 14 squadre. In sala: nessun tick infinito (N-07 resta aperta: **non chiuderla** senza riproduzione).

## 3. N-10b — budget frame (resta ROSSO)
Oggi: 100 ms/1 frame oltre 50 ms in isolamento, **433 ms/27** nel flusso reale. **Vietato** togliere o allargare il controllo. `e2e/ingressi.spec.ts` resta rosso finché `framesOver50 === 0` a 1280×720, CPU 4×.
Ordine: (1) ledger/classifica, (2) striscia fasi, (3) box audio. **Una causa per commit**, con la misura prima/dopo nel registro (tabella). Poi misura **anche** rivelazioni, feedback card e aperture domanda in tutti i giochi. Solo sole dissolvenze/transform/opacity; niente layout in animazione.

## 4. VERSIONAMENTO TOTALE
1. Oggi: VERSION e `package.json` = 3.1.1; Maven/`pom.xml` e `Dockerfile`, README, CHANGELOG, `scripts/*`, `PUBGAME_TAG`: **verifica uno a uno** (il `4.2.0` nel pom può essere il parent Spring, non il progetto).
2. Una sola fonte (`VERSION`) letta da build; script `scripts/versione.mjs` che propaga a package/pom/README e **test di coerenza** che fallisce se divergono.
3. Versione proposta per questo giro: **3.2.0** («Sette e mezzo, Musica 4×5»). CHANGELOG con sezione datata, in italiano, senza marketing.
4. **Tag:** NON crearli. A fine lavoro prepara `git tag -a v3.2.0 -m …` come comando e aspetta il mio OK. Tag mancanti storici (v2.5.0, v3.0.0, v3.1.x): ricostruiscili solo se i commit sono identificabili, e dimmelo.
5. La UI mostra «quizzOne vX.Y.Z» (dock debug/regia) dalla stessa fonte.

## 5. RENAME (livello 2) — SOLO dopo la prova, con backup
232 file contengono ancora pubgame/pub_game/pub game. **Non adesso.** Ora: scrivi il piano (package Java, Maven, volumi, file DB, env `PUBGAME_TAG`, chiavi localStorage con migrazione, nome repo) e il comando di backup. Controllo finale futuro: `git grep -i -E "pub_?game|pub game"` = 0 fuori dal CHANGELOG storico.

## 6. PULIZIA (verifica ogni file prima di cancellare, un commit `chore(docs)`)
- **Elimina/unisci se confermato obsoleto:** `docs/FIX-PRE-SERATA.md` (14/11), `docs/REPORT-PARTITA-FRONTEND-2026-11-24.md`, `docs/REPORT-GIRO-HTML-TV-MOBILE-2026-11-23.md`, `docs/REPORT-SERATA-40-8-2026-11-23.md`, `docs/PULIZIA-REPORT.md`, `docs/STRESS-REPORT.md`, `docs/PROVA-DEVICE-F02-F01-F13-F12.md`, `docs/SETUP-SERATA-OGGI.md` (unisci in `SETUP-LOCALE.md`), `docs/ROADMAP-POST-PRIMA-SERATA.md` se superata, `docs/BRAINSTORMING.md` se vecchia. **`FIX-SECONDA-SERATA-2026-11-27.md`: NON cancellare**, sposta in `docs/fix/` (dettaglio di N-17…N-55).
- **Rinomina** `PRESENTAZIONE-PUBGAME.md` → `PRESENTAZIONE-QUIZZONE.md` e aggiornala (7 e mezzo, 40 round, 5 atti).
- **Tieni e aggiorna:** README, CHANGELOG, DESCRIZIONE-GIOCO, AGENTS, PRODUCT, DESIGN, STATUS (nuovo file con data, vecchio archiviato), ROADMAP-SECONDA-SERATA, TEMPI-SERATA, PUNTEGGI, MANUALE-TELEFONO, PRESENTATORE, AUDIO-*, CREDITI-*, LICENZE.
- File spurii: `screenshot-sette-table*.png` nella radice, `test-results*`, artefatti IDE: cancella e aggiungi a `.gitignore`. **Non toccare** `.claude/skills/impeccable/reference/*`.
- File non committati (round-recap, fixtures e2e, `scripts/e2e/backend.mjs`): **chiedimi** prima di committarli o scartarli, con l'elenco e un rigo ciascuno.
- Ogni md tenuto riporta in cima «Versione di gioco: 3.2.0 · aggiornato: data». Un test/script `check:docs` che segnala md con link rotti o menzioni di Blackjack/PubGame.

## 7. STICKER — allineamento
Esistono già `scripts/stickers/build.mjs`, `temi.json`, `sticker.json` e molti SVG in `docs/stickers/` (anche bomba, casino, karaoke, azzardo…). Verifica contro `SPEC-STICKER-QUIZZONE.md` quali tappe sono fatte (Tappa 1: 8 esistenti identici + Bomba/Casino/Karaoke; Tappa 2 solo dopo il mio ok) e **non andare oltre** la tappa approvata.
- **`quizzone-blackjack.svg` → «7½ · BATTI IL BANCO»**, nome file `quizzone-sette-e-mezzo.svg`; nel testo scrivi «7 E MEZZO» (come in TV), non «7.5»; PNG e PDF rigenerati; sostituisci in `sticker.json` e nei fogli.
- «Casino» e «Azzardo»: nessun riferimento al denaro; tagline coerenti col gioco attuale. Elenco sticker = elenco giochi della scaletta di oggi (Quiz, Musica, Ruota, Time Buzzer, Indovina chi, Timeline, Speed Rush, Ultima spiaggia, Azzardo, Biglie, Tennis, Arena, Bomba, Cavallo, Karaoke, Sette e mezzo): togli quelli di giochi che non esistono più, segnala quelli mancanti.
- `docs/stickers/README.md`: versione 3.2.0, come generare, crediti e licenze (Anton OFL, Phosphor MIT, carte CC0 se citate).

## 8. ORDINE DEI COMMIT
1. M-01 formattatore + test «niente punto» → 2. matta (test esaustivo) → 3. banco (tabella, **stop se serve la mia scelta**) → 4. ripresa/carta coperta E2E → 5. rimozione Blackjack morto → 6. E2E Sette e mezzo + testi → 7. Musica (tabella + test + E2E) → 8. N-10b una causa per volta → 9. versionamento (senza tag) → 10. pulizia md → 11. sticker → 12. piano rename.
D2 (Timeline) **non si tocca**: chiedimi prima.

## 9. A FINE LAVORO
STATUS nuovo con data; tabella voce → commit → test; elenco di ciò che **non** è stato chiuso e perché; comando del tag pronto, **non eseguito**.

## 10. BLOCCHI C, D, E — TUTTO APERTO (dettaglio in `docs/fix/FIX-SECONDA-SERATA-2026-11-27.md`)
Dopo i §1–§9 si riparte da qui, **in quest'ordine di gruppi**, un commit per voce, con test UI. N-16 è fatta. Le decisioni D1/D3/D4/D5 sono prese; **D2 (Timeline) no: chiedi**.

| Gruppo | Voci |
|---|---|
| **Quiz / punteggi** | N-17 4 manche da 60 s reali, ±1000/round, `scoring-rules.ts` e manuale · N-41 penalità = premio (±500…±100) · N-42 un round su 5 non giocato: trova la causa · N-43 giocatori che non riescono a rispondere (6+ telefoni) |
| **Indovina chi** | N-20 categorie (Beyoncé in storia/lett.), un ambito primario per persona, audit Wikidata · N-21 4 manche (arte-lett-storia-scienza · musica · cinema-TV-spettacolo-attualità · sport-motori), ±500, round ±2000, ≥60 per ambito · N-22 indizi rilevanti (non la data di nascita) |
| **Timeline** | N-23 4/6/8 opzioni negli atti 2/4/5 **(dipende da D2: chiedi)** · N-24 opzioni che a volte non escono: riproduci |
| **Ruota** | N-26 2 manche ±500, 2 proverbi · N-34 niente ripetizioni (bandiere/proverbi) · N-27 bersaglio prima in TV, poi telefoni (≤100 ms) |
| **Bomba** | N-29 banca più difficile e crescente · N-30 scoppio con suono a tutto schermo (riaperta F-22) · N-31 nessun malus se restano solo bombe |
| **Cavallo / Celebrità** | N-36 8 manche (2 storia, 2 geografia, 2 musica, 2 celebrità), tetti +1500/−1000 |
| **Azzardo** | N-37 niente fiches scelte in TV · N-38 punta tutto, copertura ×1,0/0,75/0,5/0,25 · N-39 descrizione approfondita |
| **Biglie / Arena** | N-45 entrata più lunga, corsa in alto oltre le prime 6 · N-47 salti proporzionali alla posizione (simula 10 000 partite) · N-48 Arena ±10, via piazzamento, punteggio finale chiaro al 40° |
| **Riepiloghi e flusso** | N-18 respiro fra manche + barra tempo · N-25/N-28/N-32/N-35/N-40/N-44 riepilogo (N-35 riaperta F-31: a pagine con tante squadre, peggiore→migliore con suspense) · N-33 entrata migliore, niente schermata bianca · N-46 «riconnessione» a flash, caricamento lungo fra domande |
| **D** | N-49 Casino · N-50 **Sette e mezzo (ex Blackjack: coperto dal §1)** · N-51 Cavallo |
| **E** | N-52 selfie tavoli e poster · N-53 demo (si ferma alla demo Quiz per il mio ok) · N-54 temi Gold/Black/K-pop · N-55 solo diploma stampabile |

Ordine consigliato: Quiz → Indovina chi → Ruota → Bomba → Azzardo → Riepiloghi → Biglie/Arena → Cavallo → D → E. Nel registro tieni una tabella N-xx → stato → commit → test, aggiornata a ogni commit; una voce senza test UI resta «Da fare».

---

# PROMPT DA INCOLLARE ALL'AI

```
Leggi FIX-SECONDA-SERATA-2026-11-28-v3.md (mettilo in docs/fix/ insieme al 27/11, che NON va cancellato) e docs/ROADMAP-SECONDA-SERATA.md. Regole: un fix = un commit con test, messaggio fix|feat|chore(<area>): <cosa> [N-xx|M-xx], causa scritta nel registro, NESSUN tag, nessuna correzione collaterale, D2 (Timeline) non si tocca. Le UI si provano con Playwright vero (TV + telefoni) a 4, 8, 10, 14, 20 squadre: niente "Fatto" senza test che guida la UI.
Segui l'ordine del §8. PRIORITÀ 1, Sette e mezzo: un solo formattatore formatSetteEMezzo usato ovunque (TV, telefono, regia, riepilogo, manuale, demo): "MEZZO", "CINQUE E MEZZO", "SETTE E MEZZO", MAI ".5" o "," o "½"; oggi il telefono (remote.component.html ~728/746) stampa handTotal grezzo; aggiungi il test che fallisce se compare /\d[.,]5/ o ½. Poi matta (test esaustivo), regola del banco (7,25 non è naturale: riesegui sim con più strategie e soglie, scrivi la tabella nel registro e FERMATI a chiedermi se la forbice 42–45% richiede un banco poco naturale), ripresa dopo refresh TV/telefono e carta coperta mai sui payload degli altri telefoni, rimozione totale del codice Blackjack morto (git grep -i blackjack = 0), E2E Sette e mezzo, testi/manuale/guida allineati.
PRIORITÀ 2, Musica: dimostra con test e tabella 4 round x 5 manche, 10 temi senza ripetizione, 1 artista per round, 2 hit + 2 medi + 1 difficile (anche per i 3 temi per epoca e Pop/Latino), nessun brano ripetuto, stato su server, nessuna soluzione nei payload telefono, audit-banche --ci verde, E2E a 4 round. N-07 resta aperta senza riproduzione.
N-10b: resta ROSSO finché framesOver50 === 0 a 1280x720 CPU 4x; una causa per commit con misura prima/dopo; vietato togliere o allargare il controllo.
Versionamento: fonte unica VERSION, script di propagazione, test di coerenza, proposta 3.2.0, CHANGELOG; prepara il comando del tag ma NON eseguirlo. Pulizia: segui §6 verificando ogni file prima di cancellare, rinomina PRESENTAZIONE-PUBGAME.md, rimuovi i file spuri; per i file non committati chiedimi. Sticker: segui §7 (blackjack -> "7 E MEZZO · BATTI IL BANCO", fermati alla tappa approvata). Rename tecnico: solo il piano, non eseguirlo. Finiti i §1–§9 passa al §10: tutte le voci N-17…N-55 sono ancora aperte, usa il testo completo del file del 27/11, un commit per voce, D2 chiedimela. A fine lavoro: STATUS datato con tabella voce -> commit -> test e l'elenco di ciò che non è chiuso.
```
