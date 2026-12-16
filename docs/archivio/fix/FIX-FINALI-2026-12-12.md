# quizzOne — FIX FINALI dopo la simulazione (12/12/2026)

Riferimento: `origin/main` a `86bbb90` (12/12 15:19). Nota: il file `VERSION` dice ancora **4.0.0** mentre esiste il tag `v4.0.1`: va riallineato (vedi §7). Questo file raccoglie **tutti** i bug trovati nella prova a un round alla volta, ognuno con la stessa struttura: *sintomo (parole mie) → dove cercare → comportamento atteso → prova*. Regole invariate: **un fix = un commit con test che prima fallisce**, `fix(<area>): <cosa> [FF-xx]`, niente soluzioni nei payload dei telefoni, `framesOver50 = 0` in TV, stile AGENTS.md, mai `push --force`, nessun fix collaterale.

## 0. Come lavorare (importante)
1. **I bug iPhone vanno riprodotti con WebKit.** Tre bug (Bomba, Azzardo, Musica) sono comparsi su iPhone: aggiungere a Playwright il progetto **webkit con `devices['iPhone 14']`** (e `iPhone SE`), installare WebKit se manca, e provare **tutti e tre** su WebKit **prima** di toccare il codice. Cercare **una causa comune iOS** (eventi touch/pointer, `click` sintetizzato, `touch-action`, ricarichi dello stato che rimontano i pulsanti, `:hover` sticky, 100vh, `passive` listeners, `MediaElement`/audio unlock) prima di fare tre fix separati.
2. **Prima di scrivere codice**: nel registro (`docs/fix/REGISTRO-FF.md`) per ogni voce 3 righe: causa trovata (file e riga), cosa cambia, test. Incrociare con `docs/test-autonomo/*.md` (BUG-xxx già noti) e citare l'ID se coincide.
3. **Ordine = gravità**: P0 (la serata si ferma) → P1 (comportamento sbagliato) → P2 (mappa Caccia). Dentro ogni gruppo, tutte le voci hanno lo stesso livello di cura: nessuna si salta.

---
## P0 — La serata si blocca

### FF-01 · Bomba: su iPhone lampeggia e non si può cliccare
- **Dove:** `bomba` sul telefono (`remote.component.*`, componente Bomba), commit recenti `5cc3a1e` («stop allo stato in cache») e `8bd6dd8`: verificare che i fix siano davvero in produzione.
- **Ipotesi da provare, non da credere:** rimontaggio continuo dei pulsanti per snapshot/tick di stato; `animation` che ricomincia a ogni render; overlay trasparente sopra le caselle.
- **Atteso:** caselle stabili (nessun lampeggio), toccabili al primo tocco, una sola scelta, conferma visibile.
- **Prova:** WebKit iPhone 14: 4 telefoni, 10 turni, nessun cambio di DOM dei pulsanti fra i tick (contare i `MutationObserver`), tocco → invio entro 100 ms.

### FF-02 · Musica rotta (suono irriconoscibile, pulsanti non premibili, banche non complete)
Tre sintomi distinti, **tre voci**:
- **FF-02a Pulsanti non premibili da remoto:** stessa famiglia di FF-01 (iPhone?). Atteso: prenotazione/risposta sempre toccabile quando `inputReady`. Prova WebKit + Chromium, tutti i temi.
- **FF-02b Irriconoscibile:** verificare **due cause possibili**: (1) la nuova curva di storpiatura (`SPEC-MUSICA-STORPIATURA`) è troppo dura o non scende nei tempi giusti → portare `FC_START` a 650–700 Hz, controllare che al **reveal e dopo 20 s** il brano sia pulito; (2) il file usato è sbagliato/degradato/mancante (fallback a un'anteprima diversa). Misurare con spettro e RMS per tre tratti (0–8, 8–20, 20+) su **un brano per tema**; scrivere nel registro cosa era.
- **FF-02c Banche e media nel locale:** in modalità **locale/kit** ogni serata deve avere **tutti i dati che servono, serviti dallo stesso server**: domande, Musica (m4a, copertine), Indovina chi, Karaoke (basi, testi), mappe. Aggiungere un **controllo di completezza** all'avvio del kit e del pre-volo (manifest ↔ file reali ↔ riferimenti nelle banche: titolo→file per ogni brano/foto/lyrics) con elenco dei mancanti e **blocco dell'avvio se mancano i file richiesti dalla scaletta della serata**; test che fallisce se un brano di `music-themes.json` non ha il file; i telefoni **non** scaricano mai media da fonti esterne in locale (nessuna richiesta fuori dall'origine).

### FF-03 · Karaoke non è partito
- **Dove:** `bonus/karaoke`, avvio bonus dalla scaletta e da TEST LOCALE; log del server e della TV.
- **Cercare:** media/lyrics mancanti (collega a FF-02c), errore silenzioso all'avvio, stato che non passa a «in corso», audio non sbloccato, regia senza il pulsante giusto.
- **Atteso:** il Karaoke parte da solo all'ingresso del bonus; se manca qualcosa, **errore chiaro in regia** (non TV muta) e il flusso salta al bonus successivo senza bloccare la serata.
- **Prova:** Playwright: bonus completo (prenotazione, clip, testi, punti); caso «file mancante» → messaggio e salto.

### FF-04 · Azzardo: su iPhone il giocatore non poteva puntare, **puntava da solo tutte e 12 le fiches sulla prima casella a ogni manche**
- **Dove:** `remote.component.ts` (~r.2675–2780: fiches locali, `azzardoChipFiches`, invio puntata), eventi touch/click sulle caselle; stato iniziale che preseleziona la prima casella e invia.
- **Ipotesi:** il tocco/click sintetizzato di iOS ripete «aggiungi fiche» finché finiscono; il rimontaggio manda l'invio automatico; la puntata parte al timeout con valori di default.
- **Atteso:** **mai invio automatico**: una puntata parte solo dopo tocco esplicito di conferma, con le fiches scelte; senza scelta nessuna puntata (non tutte sulla prima); le fiches si distribuiscono una per tocco.
- **Prova:** WebKit iPhone: 12 fiches distribuite su 3 caselle diverse, conferma, nessun invio senza conferma; allo scadere senza conferma = nessuna puntata (come da regola N-38: non puntate = perse); test per 20 manche consecutive.

### FF-05 · Arena: dopo l'arrivo (riepilogo e finale) il telefono tiene i tasti premibili e non compare la card «PRIMO POSTO»
- **Atteso:** quando il giocatore ha finito/è eliminato **e** durante riepilogo e finale: **nessun pulsante di gioco**; al **primo classificato** compare la **card PRIMO POSTO** (in stile AGENTS.md, sul telefono della squadra e in TV nel riepilogo); gli altri vedono posizione e «guarda la TV».
- **Prova:** Playwright 4 telefoni: dopo l'arrivo i controlli sono assenti (`disabled` + nascosti); la card compare **solo** al primo; ripetere con pareggio e con un solo concorrente.

### FF-06 · Ruota della fortuna
- **Sblocco alla seconda manche:** chi sbaglia la prima manche **resta bloccato anche nella seconda**. Atteso: il blocco vale **solo nella manche in cui si sbaglia**; a ogni nuova manche tutti ripartono sbloccati (stato per manche, non per partita). Prova: sbaglio in manche 1 → manche 2 bottone attivo; sbaglio in manche 2 → bloccato solo lì; regia che dà «sbagliato» a un tavolo; refresh del telefono a metà.
- **Durata:** **ogni manche della Ruota dura 60 secondi** (sostituisce il valore attuale). Aggiornare `game-timings.ts`, barra del tempo TV e telefono, simulazioni (`scripts/sim`), `docs/TEMPI-SERATA.md`, manuale e presentatore; **dire nel registro quanto cambia la durata della serata** e se la scaletta va ricalcolata.

---
## P1 — Comportamento da correggere

### FF-07 · Timeline: prima si vedono gli eventi **in ordine corretto**, poi il riepilogo
- **Atteso:** al reveal la TV mostra la **linea del tempo completa** con gli eventi nell'ordine giusto (con data), con una breve pausa di lettura (≥ 6 s, tempo da `game-timings.ts`), **poi** il riepilogo della manche (punti per squadra). Non il contrario e non insieme.
- **Prova:** Playwright: sequenza fasi `REVEAL_ORDINE → RIEPILOGO`, durate, telefoni che mostrano «guarda la TV». Aggiornare demo e manuale.

### FF-08 · Cavallo di battaglia: **togliere la scadenza del tempo per le risposte**
- **Atteso:** nessun timer sulle risposte del Cavallo, né barra né auto-chiusura: la risposta resta aperta finché la regia chiude la domanda (o tutti hanno risposto). Verificare che i punti e la scaletta non dipendano più dal tempo; se oggi il tempo serve a far avanzare il gioco, **dire come avanza ora** (chiusura dalla regia o «tutti hanno risposto»). Aggiornare `TEMPI-SERATA`, `scoring-rules`, manuale, presentatore, demo, sim.
- **Prova:** Playwright: una squadra non risponde → il gioco aspetta la regia e non chiude da solo; regia chiude → punteggio coerente.

### FF-09 · Time Buzzer (quattro modifiche)
1. **Nessun sottofondo musicale** durante tutto il gioco (anche in TV); un solo proprietario del canale audio, bed spento.
2. **Niente tick del conto alla rovescia verso la fine:** nessun suono (né battito, né accelerazione) che faccia capire ai concorrenti che il tempo sta finendo; anche visivamente **nessun indicatore che anticipi la fine** (barra, colore, pulsazione) se oggi lo rivela. Resta il suono della prenotazione e dell'esito.
3. **Le manche avanzano da sole**, senza pulsante di regia («AVANTI» tolto per questo gioco); pausa fra manche breve e leggibile.
4. **Nessun riepilogo finale** (togliere la schermata e il test `time-buzzer-riepilogo.spec.ts`; la serata passa al gioco successivo). Aggiornare scaletta, tempi, demo, manuale, presentatore e punteggi.
- **Prova:** Playwright: nessun audio attivo (stato dell'engine) durante il gioco; nessun suono nelle fasi finali; manche avanzano senza intervento; dopo l'ultima manche si passa oltre.

### FF-10 · Casino: **nessun sottofondo musicale e nessun rumore mentre la ruota gira**
- Spegnere il bed del Casino e il suono di rotazione (restano i suoni brevi di esito se presenti: puntata, vincita, perdita). Prova: stato audio engine in ogni fase (puntata, giro, esito, numero secco) = nessun loop e nessun suono continuo.

---
## P2 — Caccia al tesoro

### FF-11 · Telefono: in verticale, zoom più ampio, senza schermo intero «a forza»
- **Oggi** (`caccia-play.component.ts`, `caccia-phone.component.ts`): blocco in **orizzontale** (`orientation.lock('landscape')`) e schermo intero forzato, che con le barre di Safari/Chrome è fastidioso.
- **Atteso:** si gioca **in verticale**; **zoom mappa più ampio** (si vede più contesto attorno al personaggio, valore regolabile); **nessun blocco di orientamento e nessun schermo intero obbligatorio**: se il telefono ruota, il layout si adatta; lo schermo intero resta **facoltativo** con il toggle della spec `SCHERMO INTERO SÌ/NO`. Joystick sotto il pollice in verticale, barre del browser gestite con `100dvh` e area sicura.
- **Prova:** Playwright a 390×844, 360×640, 320×568, 412×915 in verticale e girati; nessun elemento tagliato; WebKit iPhone.

### FF-12 · Telefono: i personaggi laggano (avanti-indietro, avanzano pochissimo)
- **Ipotesi:** correzione del server contro la previsione locale (rubber-banding): il telefono predice, il server valida e riporta indietro; velocità/delta incoerenti; frequenza di invio ~10 Hz con tick diverso; collisioni troppo strette.
- **Cercare:** `CacciaService` (validazione posizioni, velocità massima, tolleranza), predizione nel client, riconciliazione (ripetizione degli input non ancora confermati), clamp ai bordi della mappa.
- **Atteso:** movimento fluido e proporzionale al joystick; nessuna correzione visibile salvo vero scarto; velocità reale = velocità attesa (documentare m/s).
- **Prova:** Playwright + rete con 150 ms di latenza e 2% di perdita: percorso di 30 s col joystick → distanza percorsa ≥ 90% dell'attesa, numero di «snap» indietro ≤ 1; con 4 telefoni insieme.

### FF-13 · Mappa Palata: modifiche ai luoghi (`data/caccia/palata/luoghi.json`)
| Azione | Voce |
|---|---|
| **Togliere** | `triworks` («Triworks») |
| **Aggiungere** | «**Campetto**» **vicino al punto di Triworks** (lat 41.88685, lon 14.78406): l'AI prende le coordinate reali da OSM (`leisure=pitch`) o, se non trova nulla di certo, usa quelle di Triworks come punto di partenza e **mi chiede conferma** nel registro con la proposta |
| **Spostare** | `boschetto` nella **posizione reale** (oggi 41.88505, 14.79490): cercare in OSM e su immagini disponibili; se non determinabile con certezza scrivere **BLOCCO + 2 candidati** e non inventare |
| **Togliere** | `bar-pinti` |
| **San Rocco** | **tenere solo `piazza-san-rocco`**, **togliere `san-rocco`** (la chiesa) |
Poi rigenerare la mappa, verificare che i tesori e le X non cadano su luoghi eliminati, rigenerare le anteprime e aggiornare test e manuale. Nessun dato OSM nel commit oltre al `luoghi.json` già nel repo.

### FF-14 · TV: il segnale del personaggio che cammina è **troppo invadente**
- **Atteso:** **un puntino piccolo** (≈ 6–8 px a 1280×720) con bordo sottile, senza scia né alone, **colore della squadra**, nome solo su richiesta o in classifica; i luoghi e il rilievo restano leggibili con 20 squadre.
- **Prova:** screenshot TV a 4 e a 20 squadre guardati uno per uno; `framesOver50 = 0`.

---
## 7. Allineamento totale (alla fine, un solo passaggio)
1. **Versione:** riconciliare `VERSION` (4.0.0) con i tag (`v4.0.1`) e fissare la **prossima patch** (★ `4.0.2`, oppure `4.1.0` se in questo giro entrano anche attese, storpiatura e schermo intero); `scripts/versione.mjs` su tutti i file; `check:versione` verde.
2. **CHANGELOG** con una voce per ogni FF-xx; **registro** e `docs/STATUS` aggiornati e coerenti con i commit.
3. **Documenti** (README, DESCRIZIONE-GIOCO, manuale della serata e PDF, PDF del presentatore, manuale telefono, PUNTEGGI, TEMPI, demo, sticker se cambiano nomi): riflettere **Ruota 60 s**, **Cavallo senza scadenza**, **Time Buzzer senza riepilogo e a manche automatiche**, **Timeline con ordine prima del riepilogo**, **Casino e Buzzer senza sottofondo**, **Caccia in verticale**, **Palata aggiornata**. Rigenerare le tabelle da `scoring-rules.ts`/`game-timings.ts`, le foto vere dei giochi toccati e `check:docs`/`check:manuali`.
4. **Pacchetti/dipendenze:** `npm outdated`/Maven: aggiornare solo ciò che è patch/minor sicuro e verificare (un commit per area); niente salti maggiori senza build e test.
5. **Passata finale unica:** unit, backend, sim, `caccia:test`, `audit:banche --ci`, `check:*`, `ng build`, `e2e:full`, `e2e:frame`, **più i test WebKit iPhone dei bug FF-01/02/04**. Poi tag annotato della patch e push solo a test verdi. Se qualcosa non si chiude: cosa e perché nel registro.

## 8. Cosa NON fare
Nessuna nuova funzione (attese, storpiatura, schermo intero, kit, sito sono specifiche a parte: se già in corso non vanno toccate qui). Nessun cambio di punteggi oltre a quelli indicati. Nessuna correzione «già che c'ero».

---
# PROMPT DA INCOLLARE ALL'AI
```
Leggi FIX-FINALI-2026-12-12.md (mettilo in docs/fix/) e docs/test-autonomo/INDICE.md. Sono i bug trovati nella mia prova a un round alla volta. Lavora in questo ordine: (0) aggiungi a Playwright il progetto WebKit con iPhone 14 e iPhone SE e riproduci su WebKit i bug FF-01 (Bomba lampeggia e non si clicca), FF-02a (Musica: pulsanti non premibili) e FF-04 (Azzardo: non si puo' puntare e punta da solo tutte e 12 le fiches sulla prima casella): cerca prima una causa comune iOS e scrivila nel registro. (1) P0: FF-01 Bomba, FF-02 Musica (a pulsanti, b suono irriconoscibile = verifica curva di storpiatura e file, c in locale tutte le banche e i media sullo stesso server con controllo di completezza che blocca l'avvio se mancano i file della scaletta), FF-03 Karaoke non parte, FF-04 Azzardo, FF-05 Arena (dopo l'arrivo niente tasti, card PRIMO POSTO), FF-06 Ruota (blocco solo nella manche dell'errore, ogni manche 60 secondi). (2) P1: FF-07 Timeline (ordine corretto prima, riepilogo dopo), FF-08 Cavallo (niente scadenza), FF-09 Time Buzzer (niente musica di sottofondo, niente tick o indizi di fine, manche automatiche senza pulsante, niente riepilogo finale), FF-10 Casino (niente sottofondo e niente rumore mentre gira). (3) P2: FF-11 Caccia telefono in verticale con zoom piu' ampio e senza schermo intero obbligatorio ne' blocco orientamento, FF-12 lag dei personaggi (rubber-banding: analizza previsione client contro validazione server), FF-13 mappa Palata (togli Triworks, aggiungi Campetto vicino, sposta il Boschetto nella posizione reale con fonte o BLOCCO con candidati, togli Bar Pinti, tieni solo Piazza San Rocco senza la chiesa), FF-14 TV: personaggio che cammina come puntino piccolissimo. Per ogni voce prima scrivi nel registro causa, cambio e test; test che fallisce, fix, test verde; un commit per voce con messaggio fix(<area>): <cosa> [FF-xx]; nessun fix collaterale e nessuna nuova funzione. Alla fine (§7): riallinea VERSION con i tag (v4.0.1 esiste, VERSION dice 4.0.0), prossima patch, CHANGELOG, registro, STATUS, manuali, presentatore, PUNTEGGI, TEMPI, demo, README e foto vere dei giochi toccati; passata finale completa con anche i test WebKit; tag annotato e push solo a test verdi. Se qualcosa non si chiude scrivi cosa e perche' nel registro. Finisci sempre cio' che inizi.
```
