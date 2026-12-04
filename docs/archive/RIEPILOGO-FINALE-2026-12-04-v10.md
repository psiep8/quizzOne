# quizzOne — RIEPILOGO FINALE v10 (04/12/2026) · cosa resta + Musica/Pubblicità + Caccia nel flusso + 4.0.0

Riferimento: `main` a `c6f6fa3b`, VERSION **3.9.1**. Sostituisce il v9. Questo file è **autosufficiente**: una chat nuova parte da qui.
Regole invariate: un fix = un commit con test, `fix|feat|chore(<area>): <cosa> [N-xx|T-xx|C-xx]`, niente storia riscritta di `main` (mai `push --force`), niente soluzioni nei payload dei telefoni, `framesOver50 === 0` in TV, un proprietario per canale audio, niente denaro nel gioco. **Priorità assoluta: finire tutti i fix; test rossi/verdi, versionamento e allineamento solo alla fine (§6).**

---

## 1. Stato rispetto al v9 (verificato sui commit)

| Voce v9 | Stato |
|---|---|
| T-6, T-5 (Colonne sonore chiede il titolo dell'opera), T-2, C-6, C-7, T-1, B1 (banco 500/1000), B8/B10/B12, N-09, N-52/53/55, Caccia refresh, N-41 | **Fatto** (corsa piena verde il 03/12) |
| N-36 Cavallo 8 manche per categoria | **Da verificare** (AI: dimostra con test, non a parole) |
| B2 Pop/Latino con 1 solo brano difficile | **Aperto** (Pop ha ancora 1 difficile) |
| B3 dettagli, N-07b / N-42 / N-43 | **Aperti** (solo diagnostica, causa non riprodotta: restano aperti) |
| Piano rename → `quizzOne`, tag finale | **Aperto** (vedi §6) |
| Versione | AI ha messo 3.9.1; io voglio **4.0.0** |

## 2. Controllo del mio push Musica (`ba48f1b1`): NON coincide ancora

`node scripts/audit-banche.mjs --ci` è **ROSSO**:
- **120 campi mancanti**: 45 brani Colonne sonore senza `work`/`workKind` (×2) + 30 Pubblicità senza `campaign`.
- «tema Colonne sonore / Pubblicità non regge il mix 2 hit + 2 medi + 1 difficile con artisti e soluzioni non ripetuti».

**Causa:** ho rigenerato `music-themes.json` con `scripts/banche/tagga-musica.mjs` partendo da `scripts/banche/musica-catalogo.json`, che **non contiene** `work`/`workKind`/`campaign`. Così i dati del T-5 (fatti da `work-colonne-sonore.mjs`) sono stati cancellati. Altre banche OK (Quiz 1143, Timeline 222, Azzardo 360, Ruota 62, Bomba 110).

**Cosa deve fare l'AI (M-1…M-5, in quest'ordine):**
- **M-1** Rendere la rigenerazione **idempotente**: `work`/`workKind`/`campaign` vivono **nel catalogo** (o `tagga-musica` fonde i dati di `work-colonne-sonore.mjs`). Una rigenerazione non deve mai perdere campi; aggiungere regola nell'audit + test che rigenera e confronta.
- **M-2** Completare `work`/`workKind` (film/serie/cartone) per **tutti i 45** Colonne sonore, compresi i miei nuovi: The Avengers, The Simpsons Theme, Naruto Shippuden, Cornfield Chase (Interstellar), The Pink Panther, Hedwig's Theme, Jurassic Park, Raiders March, The Imperial March, Over the Rainbow, Danger Zone (Top Gun), He's a Pirate, Mission: Impossible, The X-Files, Married Life (Up), Succession, Buongiorno Principessa, The Godfather Waltz, A Whole New World, California, Yo Home to Bel-Air, Now We Are Free, The Power of Love, I Don't Want to Miss a Thing… **Verifica una per una** (titolo opera, tipo, anno); se una associazione non è certa, la segna e mi chiede, non inventa.
- **M-3** Mix per round: ogni tema deve reggere 2 hit + 2 medi + 1 difficile con un artista per round e **opere/campagne distinte** (`sameWork`, `sameCampaign`). Dove non regge, aggiungere/ribilanciare brani (Colonne sonore oggi 15/15/15, Pubblicità 10/10/10: ok come numeri, il problema sono i campi e le ripetizioni di artista/opera). Tabella finale «round pieni per tema/serate» nel registro.
- **M-4** **B2**: Pop (27 hit/17 medi/**1 difficile**) e Latino: portare i difficili ad almeno quanto serve a un mix pieno (proposta ★: ≥ 8 per tema), con brani veri e verificati.
- **M-5** Test: `MusicRoundTest`, `music-work.spec.ts`, `e2e/musica-colonne-sonore.spec.ts` verdi; i file m4a **non sono versionati** (i controlli sui file restano «salta con avviso», `--require` in serata). `audit:banche --ci` **verde** prima di toccare altro.

## 3. Pubblicità: completare le 30 canzoni (la categoria è a metà)

Oggi i 30 brani sono quasi tutti classici 1958–1990 **senza campagna associata**: non rispondono alla mia richiesta. Voglio **30 canzoni di pubblicità diventate molto virali in Italia negli ultimi 5, 10, 15, 20 anni** (2006–2026). **Possono essere straniere**; conta la pubblicità, non la lingua.

Regole:
- Ogni brano ha `campaign` = «Marca — nome spot/slogan (anno)» **verificata su fonti** (archivi spot, liste tipo sorrisi.com «le canzoni delle pubblicità» mensili, Rockit, Il Post, pagine ufficiali dei brand). **Vietato inventare l'associazione**: se non è verificabile, il brano non entra e lo segna in `docs/fix/MUSICA-DA-DECIDERE.md`.
- Sostituire i brani che non rientrano nella finestra (eventuali classici fuori finestra solo se lo spot è tornato virale negli ultimi 20 anni e lo dimostra la fonte).
- Distribuzione: 10 hit / 10 medi / 10 difficili (o la distribuzione che regge il mix per round, §2 M-3), campagne **tutte diverse**, artisti non ripetuti più del necessario.
- Domanda: «Da quale pubblicità?»; rivelazione: **marca/campagna grande**, canzone e artista più piccoli. Il telefono **non riceve mai** la campagna prima della fine. Test già esistenti (`ilTemaPubblicitaChiedeLaCampagnaENonLaCanzone`, `ilRoundPubblicitaNonRipeteLaStessaCampagna`) devono restare verdi; aggiungere test «ogni brano Pubblicità ha campagna e anno nella finestra».
- Nota (non sono avvocato): i file audio li gestisco io in locale; niente audio o loghi dei brand nel repo; testi/loghi delle campagne solo come testo.
- Aggiornare manuale, demo, DESCRIZIONE-GIOCO e tabella temi.

## 4. NUOVO: la Caccia al tesoro entra nel flusso (atto 3) e il Casino va tutto all'atto 5

### 4.1 Nuovo ordine dei bonus (da `schedule.ts` / `bonus-type.ts`)
Oggi: 1 Karaoke · 2 Sette e mezzo · **3 Casino 5 manche** · 4 Cavallo · **5 Casino numero (3 girate)**.

Nuovo:

| Atto | Bonus |
|---|---|
| 1 | Karaoke |
| 2 | Sette e mezzo |
| **3** | **CACCIA AL TESORO** (al posto del Casino) |
| 4 | Cavallo di battaglia |
| **5** | **CASINO UNICO a 7 manche** |

**Casino atto 5 = 7 manche:** le 4 manche di prima (colore, dozzina, parità, alto/basso) **+ 3 manche «numero secco»**. Il numero secco si sceglie **una volta sola** per le 3 manche (regola già decisa: scelta prima delle girate; se esce paga 1000, una sola volta). La vecchia 5ª manche «numero secco» dell'atto 3 **sparisce** (è assorbita dalle 3 finali): l'AI lo dichiara nel registro. `CASINO_FIVE` e `CASINO_NUMBER` diventano un solo tipo (proposta ★: `CASINO`, con migrazione di etichette, test, demo, manuali).

Vincoli (già nel codice, da mantenere con test): mai due giochi in tempo reale di fila, mai due giochi a prenotazione di fila, bonus piazzato con `planBonusSlots` nel punto casuale dell'atto. Verificare che Caccia (movimento in tempo reale) non cada accanto a un altro gioco in tempo reale.

### 4.2 Cosa serve per far entrare la Caccia (oggi è solo admin, fuori scaletta)
- `BonusType.CACCIA` + etichetta «CACCIA AL TESORO»; slot in `BONUS_AFTER_ACT` (atto 3); `planBonusSlots` e relativi test/sim (`scripts/sim`).
- Ciclo di vita dentro il flusso: entrata (scena d'ingresso con regole, selfie opzionale come già N-52), avvio, durata, **stop automatico**, pausa/ripresa, **refresh TV e telefoni, riconnessione** (già esistente per la Caccia: va ricollegato al round manager), uscita verso la classifica/ripresa del gioco.
- **Punti nel registro dei punteggi** (non più «solo se `assignPoints`»): conversione tesori → punti con **tetto per squadra**; regole in funzione pura + tabella max/min in `docs/PUNTEGGI-MASSIMI-MINIMI.md` e `scoring-rules.ts`; **prima** la funzione, poi la UI.
- La mappa del paese resta dati **fuori dal repo** (decisione B8: nessun OSM/rilievo committato).
- Mantenere l'accesso da admin per i test. Mantenere audio loop con un solo proprietario del canale.
- Aggiornare: demo (N-53), manuali TV/telefono/presentatore, `TEMPI-SERATA` (durata bonus + effetto su durata serata), `PUNTEGGI-MASSIMI-MINIMI`, `DESCRIZIONE-GIOCO`, presentazione.
- Test: unit sul piano bonus, backend (`CacciaService` con punti nel ledger), Playwright: TV + telefoni attraversano l'atto 3 con la Caccia, con refresh a metà e riconnessione; `caccia:test` verde.

### 4.3 Punto che l'assistente ha chiarito
Avevo il dubbio su che fine facesse il bonus dell'atto 5: dal codice è **Casino numero (3 girate)**, quindi si **fonde** con il Casino dell'atto 3 e non resta nulla da spostare. Se invece nella tua testa l'atto 5 ospitava altro (es. Karaoke), dimmelo (D-3).

## 5. Decisioni per me (compilare; l'AI usa la ★ se non rispondo, e lo scrive)

| # | Decisione | Proposta ★ | Mia scelta |
|---|---|---|---|
| D-1 | Durata Caccia in serata | ★ 5 minuti + 1 di regole | {{ }} |
| D-2 | Punti Caccia: scala e tetto per squadra | ★ come gli altri bonus: max ±1000 per squadra, tesori valgono uguale, tetto 1000 | {{ }} |
| D-3 | Bonus dell'atto 5 prima del cambio | ★ Casino numero (si fonde, nulla da spostare) | {{ }} |
| D-4 | Numero di tesori e tema della mappa in serata | ★ come ora (tema scelto in regia, ≥ 8 tesori) | {{ }} |
| D-5 | Brani Pubblicità dubbi (non verificabili) | ★ scartare e sostituire | {{ }} |
| D-6 | Tag finale | ★ tag annotato locale `v4.0.0`, **senza push** | {{ }} |
| D-7 | LTS: Java e Node | ★ ultima LTS **verificata sulle fonti ufficiali alla data di oggi**; se un framework non la supporta, mi dice quale | {{ }} |

## 6. Allineamento finale e versione 4.0.0 (SOLO a fine fix, tutto in blocco)

1. **Versione 4.0.0**: cambiare solo `VERSION`, poi `node scripts/versione.mjs` propaga agli 11 file (package, pom, Dockerfile, README, script, tag/UI); `check:versione` verde.
2. **Ultima LTS, backend e frontend**: l'AI controlla **da fonti ufficiali** le versioni LTS attuali (Java, Spring Boot linea supportata, plugin Maven; Node LTS, Angular, TypeScript, Playwright e tutti i pacchetti npm) e aggiorna: non indovina. Un aggiornamento per area = un commit; dopo ognuno `ng build` + test backend. Se un aggiornamento rompe qualcosa, torna indietro per quell'area e me lo dice con la causa. `npm audit` e `mvn dependency` puliti dove possibile.
3. **Tutti gli MD allineati**: intestazione «Versione di gioco 4.0.0 · data»; consolidare CHANGELOG (3.x → 4.0.0); eliminare i file obsoleti (v3–v9 in `docs/fix/`, archiviati in `docs/archivio/`); `STATUS` finale datato; registro fix con tutte le voci chiuse/aperte.
4. **Manuali** TV, telefono, presentatore; **punteggi** (`PUNTEGGI-MASSIMI-MINIMI`, `scoring-rules.ts`, `TEMPI-SERATA`, demo): ricontrollare ogni gioco, incluse Caccia (atto 3) e Casino 7 manche (atto 5); adesivi/PDF, crediti e licenze (ODbL ecc.) aggiornati.
5. **Passata finale unica**: unit, backend, `scripts/sim`, `caccia:test`, `audit:banche --ci`, `check:docs`, `check:manuali`, `check:versione`, `ng build`, `e2e:full` (~27 min, 5 shard) e `e2e:frame`. Il rosso «da carico» già noto resta annotato; ogni altro rosso si sistema **in blocco** qui.
6. Piano rename → `psiep8/quizzOne` pronto (non eseguito senza mio OK); tag secondo D-6; comandi di backup scritti.

## 7. Ordine di lavoro
M-1…M-5 (audit verde) → §3 Pubblicità → §4 Caccia + Casino (funzioni pure e tabelle punteggi, poi UI, poi E2E) → residui v9 (N-36, B3) → §6 allineamento, 4.0.0, LTS, passata finale. A fine lavoro: STATUS, tabella voce → stato → commit → test, elenco di ciò che non è chiuso e perché.

---

# PROMPT DA INCOLLARE ALL'AI (nuova chat)

```
Nuova chat: leggi RIEPILOGO-FINALE-2026-12-04-v10.md (mettilo in docs/fix/, archivia i precedenti), docs/STATUS-2026-12-03.md, docs/fix/REGISTRO-V9.md. Regole: un fix = un commit con test, fix|feat|chore(<area>): <cosa> [id], niente push --force, niente soluzioni nei payload dei telefoni, framesOver50 = 0 in TV. Priorità assoluta: finire tutti i fix; test, versionamento e allineamento solo alla fine.
Mie decisioni: D-1 {{ }}, D-2 {{ }}, D-3 {{ }}, D-4 {{ }}, D-5 {{ }}, D-6 {{ }}, D-7 {{ }}. Dove lascio vuoto usa la proposta ★ e scrivilo nel registro.
Ordine: (1) M-1…M-5: audit-banche --ci è rosso per il mio push ba48f1b1 (work/workKind/campaign persi dalla rigenerazione). Metti i campi nel catalogo o fondi work-colonne-sonore nel generatore, rendi la rigenerazione idempotente con test, completa e verifica una per una le opere dei 45 Colonne sonore, sistema il mix per round e i brani difficili di Pop/Latino. (2) Pubblicità: porta a 30 brani di spot diventati virali in Italia negli ultimi 5-20 anni (anche stranieri), ognuno con campaign verificata su fonti, mai inventata; scarta ciò che non è verificabile e segnalalo in docs/fix/MUSICA-DA-DECIDERE.md. (3) Caccia al tesoro nel flusso: atto 3 al posto del Casino; Casino unico all'atto 5 con 7 manche (4 attuali + 3 numero secco, numero scelto una volta sola, paga 1000 una volta); BonusType, planBonusSlots, ciclo di vita, refresh/riconnessione, punti nel registro con tetto, funzioni pure + tabella max/min prima della UI, demo, manuali, TEMPI e PUNTEGGI, sim, Playwright. (4) Verifica N-36 e B3. (5) Solo alla fine: VERSION 4.0.0 con scripts/versione.mjs, ultima LTS verificata da fonti ufficiali per backend e frontend (un commit per area, build e test dopo ognuno), allinea tutti gli MD, manuali, punteggi, STATUS e CHANGELOG, passata finale completa, tag secondo D-6 senza push. Finisci sempre ciò che hai iniziato e dimmi cosa resta aperto e perché.
```
