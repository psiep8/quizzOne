# quizzOne — V_FINALE (04/12/2026, sera) · chiudere i fix, risolvere le discordanze, allineare tutto

Riferimento: `main` a `5c3f124` (04/12 17:46), VERSION **3.9.1**. Sostituisce il v10 (che resta in `docs/fix/` come registro). Autosufficiente: una chat nuova parte da qui.
Regole invariate: un fix = un commit con test, `fix|feat|chore|docs(<area>): <cosa> [id]`, mai `push --force`, mai storia di `main` riscritta, niente soluzioni nei payload dei telefoni, `framesOver50 === 0` in TV, un proprietario per canale audio. **Prima i fix (§1–§3), poi allineamento e versione (§4–§5), una sola passata di test alla fine.**

---

## 0. Cosa è successo (due processi in parallelo) e stato reale

Dal v10 l'AI ha chiuso molto (commit `f5d06960`…`5c3f124`): rigenerazione Musica idempotente (M-1), 45 opere Colonne sonore (M-2), 8 difficili Pop/Latino (M-4), **Caccia all'atto 3 e Casino unico a 7 manche in scaletta (M-5, `883d4eb`)**, punti Caccia (D-2), ripresa Casino (M-7), mappa dalla regia (M-8), banco Karaoke (N-09), causa del tick (N-07b). `ng test` 1156, `mvn test` 296, `test:sim` 78: verdi.

**Ma i due processi si sono incrociati. Discordanze trovate (verificate sul repo):**

| # | Discordanza | Prova |
|---|---|---|
| **X-1** | **I tuoi brani sono spariti dal catalogo.** Nel tuo push `ba48f1b` il catalogo aveva **366** brani (Dance 45, Latino 45, Rap 45, Pop 45, Colonne 45, **Pubblicità 30**). Oggi ne ha **281**: Dance 25, Rap 18, Latino 28, Pop 52, Colonne 47, **Pubblicità 0**. `music-themes.json` ne ha 277. L'AI ha lavorato da una base senza le tue aggiunte e il merge le ha perse. | `git show ba48f1b:scripts/banche/musica-catalogo.json` vs HEAD |
| **X-2** | **Pubblicità non esiste più** nei dati: nessun tema, nessuna campagna. Il registro v10 la dà «aperta»: sì, ma ora va rifatta da zero **e** va scritto il codice (domanda «Da quale pubblicità?», reveal, `campaign` mai nei payload). Dice di avere già trovato campagne nelle liste TV Sorrisi e Canzoni 2020–2024 e Billboard (spot iPod): non sono in nessun file. | `grep -i pubblicit` → solo audit e registro |
| **X-3** | **Il registro v10 si contraddice**: in alto «§4 non iniziato», più sotto M-5…M-8 fatti. Colonne sonore: 45 nel registro e in `music-themes.json`, **47** nel catalogo. | `docs/fix/REGISTRO-V10.md` |
| **X-4** | **Tutto dice ancora 3.9.1**, e DESCRIZIONE-GIOCO e PRESENTAZIONE portano «28 novembre 2026». Gli screenshot del README mostrano ancora Blackjack e Casino a 5 manche (`bonus-blackjack`, `bonus-casino5`, `bonus-numero`); **nessuno screenshot della Caccia nel flusso**, né del Casino a 7 manche. | `README.md:20`, `docs/screenshots/readme/` |

## 1. Fix aperti da chiudere (in quest'ordine)

### F-1 · Recuperare i brani persi (X-1) — prima di tutto
- Confronta per `titolo+artista` il catalogo di `ba48f1b` con HEAD. Reinserisci **tutti** i brani che avevo aggiunto (Dance, Latino, Rap, Pop, Colonne sonore, cartoni/film/serie) senza duplicare quelli che l'AI ha già messo e senza perdere le sue correzioni (Toxic 2004, La Camisa Negra 2005, anni verificati) né i suoi 8 difficili.
- Dove un brano mio ha anno/associazione non confermati: lo tieni e lo segni «da verificare» in `docs/fix/MUSICA-DA-DECIDERE.md`, non lo scarti in silenzio.
- Risolvi 47 vs 45 Colonne sonore (quale brano è in più? perché non è in `music-themes.json`?).
- Verde: `audit-banche --ci`, `musica-idempotente`, `audit-musica`, `musica-temi`, rigenerazione che non cambia nulla al secondo giro. **Test nuovo**: il catalogo non scende mai sotto il numero di brani per tema dichiarato in un file (`musica-conteggi.json`), così un merge che perde brani fa fallire il test.

### F-2 · Pubblicità: 30 spot virali in Italia (2006–2026) — dati **e** codice (X-2)
- **Dati**: 30 brani, anche stranieri, ognuno con `campaign` = «Marca — spot/slogan (anno)» **verificata su fonte citata nel registro** (liste TV Sorrisi e Canzoni, archivi spot, Billboard, siti dei brand). Non verificabile → non entra (D-5). Campagne tutte diverse; 10 hit / 10 medi / 10 difficili o la distribuzione che regge il mix 2+2+1 con artisti e **campagne** distinti per round. Il tuo vecchio elenco (classici 1958–1990 senza spot) fuori finestra va sostituito, salvo spot tornato virale negli ultimi 20 anni (con fonte).
- **Codice**: tema famiglia «Pubblicità» in `tagga-musica.mjs` e catalogo; `MusicRoundService`/`LocalMediaBankService` (`campaign`, `hasCampaign`, `sameCampaign`); domanda «Da quale pubblicità?»; reveal con **marca grande**, canzone e artista piccoli; `campaign` rimossa dai payload dei telefoni (`cleanValue`) fino alla fine; frontend `music.mode.ts`, `song.component`, TV.
- **Test**: `ilTemaPubblicitaChiedeLaCampagnaENonLaCanzone`, `ilRoundPubblicitaNonRipeteLaStessaCampagna` (riscriverli se spariti), audit «ogni brano Pubblicità ha campagna e anno 2006–2026», e2e come `musica-colonne-sonore`. Audio e loghi non entrano nel repo (non sono avvocato: gli m4a li gestisco io).

### F-3 · Residui di verifica
- **N-36 Cavallo 8 manche per categoria**: un test che lo **dimostra**, non a parole.
- **N-42 / N-43** (diagnostica, causa non riprodotta): restano aperti; N-07b ora ha una causa (tick singolo, non loop): chiudere con test e dire nel registro che la raffica non è stata vista in sala.
- **Fonti brani**: 277→(dopo F-1) tutti i brani con anno e associazione; le voci non confermate vanno in `MUSICA-DA-DECIDERE.md`, non in silenzio.
- **Caccia nel flusso — prova di sala**: Playwright con TV + telefoni che attraversano l'atto 3 con refresh a metà e riconnessione; caccia con 0 tavoli saltata; punti sommati una sola volta alla chiusura; Casino 7 manche con refresh sulla 6ª/7ª manche.
- **Registro**: riscrivere `REGISTRO-V10.md` in modo coerente (tabella voce → stato → commit → test, niente «non iniziato» dove è fatto).

## 2. Decisioni (già prese, non richieste di nuovo)
D-1 5 min + 1 di regole · D-2 solo bonus 100/200/500, premi 2 × partecipanti · D-3 Casino unico · D-5 scartare i non verificabili · **D-6 tag annotato e push solo a test finali verdi** · D-7 LTS verificate da fonti ufficiali. **Ancora da decidere (★ = default se non rispondo):** V-1 versione finale **4.0.0** (★ confermata) · V-2 `psiep8/quizzOne` rinominare ora? (★ no, solo piano) · V-3 gli screenshot del README: 1280×720 TV e 390 telefono, tema di default (★).

## 3. Allineamento totale (solo dopo F-1…F-3)

1. **Versione 4.0.0**: solo `VERSION`, poi `node scripts/versione.mjs`; `check:versione` verde; `PUBGAME_TAG=4.0.0` nel README e nel docker-compose; intestazioni «Versione di gioco 4.0.0 · data» in **tutti** gli md vivi (`check:docs`). CHANGELOG consolidato 3.x → 4.0.0.
2. **Ultima LTS verificata da fonti ufficiali** (non a memoria): Java (oggi `java.version` 25, Spring Boot 4.2.0 nel pom), Node (`engines >=26.13.1`), Angular, TypeScript, Playwright e tutti i pacchetti npm / plugin Maven. Un commit per area, `ng build` + `mvn test` + `ng test` dopo ognuno; se un salto rompe, tornare indietro per quell'area e scrivere la causa. `npm audit`.
3. **Manuali e documenti da riscrivere sul gioco reale**: `DESCRIZIONE-GIOCO.md`, `PRESENTAZIONE-QUIZZONE.md`, `README.md`, **manuale della serata** (`manuale-serata.html/.pdf` e versione `-bn`), **`PRESENTATORE.md`** (ordine dei bonus Karaoke → Sette e mezzo → **Caccia** → Cavallo → **Casino 7 manche**, Pubblicità, durate), `MANUALE-TELEFONO.md`, `PANNELLO-ADMIN.md`, `PUNTEGGI-MASSIMI-MINIMI.md`, `TEMPI-SERATA.md` (Caccia 5+1 min, Casino 7 manche), `AUDIO-CATALOGO`, `CREDITI`, `LICENZE`, stato finale datato. Spostare in `docs/archive/` i file obsoleti (v3–v10, STATUS vecchi).
4. **Punteggi**: ricontrollare `scoring-rules.ts`, demo, manuale e tabella per Caccia (somma tesori, solo positivi), Casino 7 manche (max 1500; numero 1000 una volta), Sette e mezzo (banco 500/1000), Musica (+200/+100, −50 al secondo ascolto), tutto con test che somma massimo e minimo.
5. **Demo**: `/bonus-preview` e demo di serata con Caccia (atto 3) e Casino 7 manche; demo Pubblicità; si ferma al Quiz per il mio OK come deciso.
6. **Screenshot README e manuali** (da rifare con Playwright vero, 1280×720 TV e 390 telefono): sostituire `bonus-blackjack-720p`, `bonus-casino5-720p`, `bonus-numero-720p`, `tv-gioco-blackjack-720p`, `bonus-casino-720p` e le immagini del vecchio Casino; aggiungere **Caccia TV (mappa con monete e premi)**, **Caccia telefono (joystick)**, **Casino 7 manche (puntata e numero secco)**, **Musica Pubblicità**, **Musica Colonne sonore (domanda opera)**, **ingresso Caccia**, classifica; eliminare gli screenshot non più referenziati; ogni immagine citata in un md deve esistere (aggiungere il controllo a `check:docs`).
7. **Sticker**: rigenerare con lo stesso script e `scripts/stickers/temi.json`, con nome e versione 4.0.0; includere i temi Gold/Black/K-pop (SVG già allegati: editorial-acid, neon-cyberpunk, kpop-aesthetic) se non già presenti; PDF di stampa aggiornato e `docs/stickers` non vuoto.
8. **Passata finale unica**: `npm test`, `test:backend`, `test:sim`, `caccia:test`, `audit:banche --ci`, `check:docs/manuali/versione/temi`, `ng build`/`build:prod`, `e2e:full` (~27 min, 5 shard) e `e2e:frame`. Rosso «da carico» già noto: annotato; ogni altro rosso si sistema in blocco qui. Poi **tag annotato `v4.0.0` e push** (D-6), comandi di backup scritti, piano rename pronto non eseguito (V-2).

## 4. Ordine di lavoro
F-1 → F-2 → F-3 → §3 punti 1–8 → STATUS finale. A fine lavoro: tabella voce → stato → commit → test, elenco di ciò che non è chiuso e perché.

---

# PROMPT DA INCOLLARE ALL'AI (nuova chat)

```
Nuova chat. Leggi RIEPILOGO-V-FINALE-2026-12-04.md (mettilo in docs/fix/, archivia i precedenti), docs/fix/REGISTRO-V10.md e docs/STATUS-2026-12-03.md. Regole: un fix = un commit con test, fix|feat|chore|docs(<area>): <cosa> [id], niente push --force, niente soluzioni nei payload dei telefoni, framesOver50 = 0 in TV. Priorità assoluta: finire tutti i fix; test, versionamento e allineamento solo alla fine.
Mie scelte: V-1 {{ }}, V-2 {{ }}, V-3 {{ }} (se vuote usa il ★ e scrivilo nel registro).
Ordine: (1) F-1: i miei brani aggiunti nel push ba48f1b (catalogo 366 brani: Dance 45, Latino 45, Rap 45, Pop 45, Colonne 45, Pubblicità 30) sono spariti dal catalogo (oggi 281). Recuperali da quel commit senza duplicare né perdere le tue correzioni e i tuoi difficili, segna i dubbi in docs/fix/MUSICA-DA-DECIDERE.md, risolvi 47 vs 45 Colonne sonore, aggiungi un test sui conteggi minimi per tema. (2) F-2: Pubblicità, 30 spot diventati virali in Italia dal 2006 al 2026 (anche stranieri), ognuno con campaign verificata su fonte citata nel registro; scarta ciò che non è verificabile; implementa il codice (domanda "Da quale pubblicità?", reveal con marca grande, campaign mai nei payload dei telefoni) con test e Playwright. (3) F-3: N-36 con un test, N-42/N-43, fonti dei brani, prova Playwright della Caccia all'atto 3 e del Casino a 7 manche con refresh e riconnessione, riscrivi REGISTRO-V10 coerente. (4) Solo dopo: VERSION 4.0.0 con scripts/versione.mjs; ultima LTS verificata da fonti ufficiali per backend e frontend (un commit per area, build e test dopo ognuno); riscrivi README, DESCRIZIONE-GIOCO, PRESENTAZIONE, manuale della serata (html e pdf, anche bn), PRESENTATORE, MANUALE-TELEFONO, PANNELLO-ADMIN, PUNTEGGI, TEMPI, crediti, licenze sul gioco reale (Caccia atto 3, Casino 7 manche, Pubblicità); ricontrolla i punteggi con test; aggiorna le demo; rifai con Playwright vero gli screenshot del README (togli Blackjack e Casino 5 manche, aggiungi Caccia TV e telefono, Casino 7 manche, Musica Pubblicità e Colonne sonore) e fai controllare in check:docs che ogni immagine citata esista; rigenera gli sticker con versione 4.0.0; archivia gli md obsoleti; passata finale completa (npm test, mvn test, sim, caccia:test, audit:banche --ci, check:*, ng build, e2e:full, e2e:frame); poi tag annotato v4.0.0 e push (D-6) solo a test verdi. Finisci sempre ciò che hai iniziato e dimmi cosa resta aperto e perché.
```
