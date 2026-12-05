# quizzOne — REFACTORING TOTALE DOCUMENTI (05/12/2026): README, manuale della serata, PDF del presentatore

Da fare dopo demo, versioni e T-7 (vedi V_FINALE 1 e 2), prima della passata finale. Riferimento: `main` a `38934d1`, 4.0.0.

## 0. Stato di partenza (letto nel repo)
- `README.md` 391 righe, 15 sezioni, molte gallerie e flussi tecnici mescolati al resto: non è un README professionale.
- `docs/manuale-serata.html/.pdf` (8 pagine, 7 titoli: «Chi fa cosa», «40 round», «La TV chiede», «Tempo, nervi», «Rischio, sfide», «Cinque bonus», «Punteggi ufficiali»): **raggruppa i giochi per tema, non ha una scheda per ogni gioco**, gli screenshot non sono per gioco.
- `docs/PRESENTATORE.md` 198 righe, **nessun PDF del presentatore**; è una guida di regia, non un copione di serata.
- Gli screenshot attuali: foto demo (59, sono illustrazioni «a battuta») e 4 «foto di partita vera» (`e2e/foto/partita.spec.ts`). **Non esiste uno screen vero di TV + telefono per ogni gioco e bonus.**

Regola unica: **ogni cosa scritta viene dal codice** (regole e punti da `scoring-rules.ts`, scaletta da `schedule.ts`, tempi da `game-timings.ts`); le tabelle si generano da lì, mai a mano, e un test fallisce se un numero non coincide.

## 1. Prima gli screenshot veri (blocco G): 1 TV + 1 telefono per ogni gioco e bonus
Un solo spec nuovo, `e2e/foto/manuale.spec.ts`, fuori dal giro pieno come `partita.spec.ts`. Per **ogni** voce di `scheduledModes()` (tutti i giochi) **e** per i 5 bonus (Karaoke, Sette e mezzo, Caccia al tesoro, Cavallo di battaglia, Casino 7 manche):
- si **gioca davvero** la partita con TV a 1280×720 e un telefono vero (iPhone 14 emulato, 390×844) accanto, arrivando al momento significativo: **in corso** (domanda/scena attiva) e, dove cambia, il **reveal**. Minimo **2 foto per voce: TV in gioco, telefono nello stesso istante**; una terza (TV reveal/risultato) dove il flusso lo mostra.
- niente route `/demo`, niente fixture finte: stessa regola di `partita.spec.ts` («le foto si giocano, non si recitano»). Dati veri, **nessuna soluzione di una domanda scoperta da un telefono prima del reveal**; nessun dato personale vero (nomi tavolo di prova).
- Musica: una foto per **tema** non serve; basta un brano (e una per Pubblicità, per mostrare la marca) e una per Colonne sonore (opera).
- Nomi file: `docs/screens/manuale/<gioco>-tv.png`, `<gioco>-telefono.png`, `<gioco>-reveal.png`.
- Test: il file di spec fallisce se manca una voce di `scheduledModes()` o di `BONUS_TYPES`; ogni foto citata nei documenti esiste (`check:docs`, già presente) **e** ogni voce ha le sue due foto (nuovo controllo).
- Ogni foto viene guardata una per una (non solo «il test è verde»): niente schermi vuoti, niente caricamenti, niente testo ritagliato, stile app corretto.

## 1-bis. ANCHE LE DEMO USANO GLI SCREEN VERI (aggiunta del 05/12, 16:29)
Oggi le demo (3 battute: GUARDA / TOCCA / PUNTI) disegnano scene con dati finti. Devono diventare **chiarissime per i giocatori in sala** mostrando **lo schermo vero del gioco**, non una ricostruzione.
- **Fonte unica:** le stesse partite giocate di §1 producono, per ogni gioco e bonus, una **sequenza di 3–5 fotogrammi veri** (TV 1280×720 e telefono 390×844 nello stesso istante): *inizio / azione del tavolo / reveal o risultato*. Nomi: `docs/screens/manuale/<gioco>-seq-1…5-{tv,telefono}.png`; stessi file per manuale, PDF, README e demo (un solo scatto, niente doppioni).
- **La demo li anima:** GUARDA = la TV vera che avanza tra i fotogrammi (dissolvenza netta o taglio, niente blur), con **una freccia o un cerchio** (colori palette) sul punto che conta e una riga di sottotitolo (≤ 10 parole, ≥ 40 px). TOCCA = il telefono vero accanto alla TV, con il dito che tocca il pulsante giusto. PUNTI = tre cifre grandi da `SCORING_RULES` sopra l'ultimo fotogramma (il risultato vero).
- **Evidenziazioni:** il punto da guardare si dichiara in un file di dati (`demo-annotazioni.json`: per fotogramma, rettangolo e testo), non nel CSS a mano; un test controlla che ogni fotogramma abbia un'annotazione dentro i bordi dell'immagine.
- **Niente soluzioni prima del reveal:** i fotogrammi pre-reveal non mostrano la risposta; i dati personali sono di prova.
- **Sempre aggiornate:** se la grafica di un gioco cambia, `npm run foto:manuale` rigenera i fotogrammi; `check:docs` fallisce se una demo cita un fotogramma mancante o più vecchio di `VERSION`.
- **Peso:** WebP/PNG ottimizzati, ≤ 250 KB a fotogramma, precaricati all'apertura della demo; la demo non parte finché i fotogrammi non sono caricati; funziona offline (file serviti dall'app, non dal web).
- **Fallback:** se un gioco non ha un fotogramma significativo, il registro lo dice e la demo usa la scena reale con dati finti (com'è oggi) per quella voce.
- **Prova:** Playwright apre ogni demo e controlla che i fotogrammi siano quelli giusti (nome, dimensioni, nessun 404), che testo ≥ 40 px e annotazione siano visibili, uno screenshot per battuta in `docs/screens/demo/` (sostituisce le 59 attuali); guardarle una per una.

## 2. MANUALE DELLA SERATA (HTML + PDF, versione colori e B/N)
Pubblico: chi gioca e chi organizza. Generato da **un solo sorgente** (`docs/manuale/…`) con uno script, PDF col Chromium come ora; i numeri (punti, durate) vengono da `scoring-rules.ts`/`game-timings.ts`.
**Struttura:**
1. Copertina (nome, versione 4.0.0, data), indice.
2. La serata in una pagina: 40 round in 5 atti da 8, i 5 bonus nel loro ordine (Karaoke → Sette e mezzo → Caccia → Cavallo → Casino 7 manche), classifiche rapide (4/12/20/28/36) e dettagliate (8/16/24/32/40), durata prevista (da `TEMPI-SERATA.md`).
3. Come si usa il telefono (abbinamento, tema, squadra, pausa, riconnessione), come si legge la TV.
4. **Una scheda a pagina per OGNI gioco e per OGNI bonus** (tutti, nell'ordine della scaletta; niente raggruppamenti per tema). Ogni scheda **identica nella forma**:
   - **Titolo + icona + quante volte esce e in quale atto**
   - **Descrizione** (3–4 righe: cosa è, cosa si prova)
   - **Come si gioca** (passi numerati: cosa fa la TV, cosa fa il telefono, tempi)
   - **Punteggi** (tabella: corretto / sbagliato / non risposta / massimo / minimo del round, dai dati ufficiali)
   - **Regole particolari** (pareggi, prenotazioni, malus, cosa succede in pausa)
   - **Screen**: TV e telefono affiancati (le foto vere di §1), didascalia di una riga
5. Classifiche, reveal e pause: cosa si vede e cosa significano.
6. Tabella finale **PUNTEGGI UFFICIALI** (tutti i giochi e i bonus, massimi e minimi), con rimando a `PUNTEGGI-MASSIMI-MINIMI.md`.
7. Domande frequenti dei giocatori (5–8) e regole di buona condotta.
Controlli: `check:manuali` verifica che ci sia una scheda per ogni voce di `scheduledModes()` e `BONUS_TYPES`, che i numeri coincidano, che non compaiano termini vecchi («Blackjack», «Casino 5 manche», «.5»); PDF con N pagine attese; font ≥ 10 pt; ogni immagine ≥ 1000 px di larghezza.

## 3. PDF DEL PRESENTATORE (nuovo, completo): «Guida e copione del presentatore»
Pubblico: chi conduce. Sorgente `docs/PRESENTATORE.md` (aggiornato) → PDF `docs/presentatore.pdf` (+ versione B/N da stampare). Non è un manuale di tecnica: è **cosa dire e cosa fare**, minuto per minuto.
**Parti:**
1. **Prima di iniziare**: pre-volo (5 min), abbinamento regia, TV, telefoni, audio, controllo dei tavoli (riuso §3 di oggi, verificato sul pannello vero).
2. **Copione di apertura** (30–60 s, testo da dire) e introduzione delle regole.
3. **Ogni gioco e ogni bonus, una scheda a pagina**, stessa forma: *Cosa dire prima* (1–2 frasi pronte), *Cosa succede in TV*, *Cosa fare in regia* (quali pulsanti, quando, cosa NON toccare), *Come gestire il reveal* (cosa dire, quanto aspettare), *Errori comuni dei tavoli*, *Punti in una riga* e le stesse foto TV/telefono di §1 più una foto del **pannello regia** in quel momento. Dove c'è una decisione del presentatore (Sette e mezzo, Karaoke giusto/sbagliato, Indovina chi giusto/sbagliato), la procedura passo per passo.
4. **Comportamento nei momenti trasversali**: pausa (quando farla, cosa dire, come si riprende e cosa vedono i telefoni), classifica rapida e dettagliata (come leggerla, la suspense «dal peggiore al migliore»), spiegazioni/demo (quando lanciarle, quando saltarle), reveal in generale, cambio atto e ingresso del bonus, riconnessione di un telefono, tavolo che si ritira, errore o schermo bloccato (azioni di recupero, diagnostica `?diag=1`).
5. **Chiusura della serata**: classifica finale, premiazione, diploma/poster, foto, ringraziamenti, spegnimento.
6. **Frasi pronte** per ogni momento (cambio gioco, bonus, pausa, tensione, errore tecnico), brevi e leggibili al volo.
7. Appendice: **tabella di una pagina** con i 40 round e i bonus, i tempi e le classifiche; scorciatoie tastiera della regia.
Formato PDF: A4 verticale, **una scheda a pagina per gioco/bonus**, testo ≥ 11 pt, immagini nitide, segnapagina e indice; versione B/N leggibile. Controllo: stesso test del manuale (una scheda per ogni voce, nessun termine vecchio, numeri coincidenti, PDF generato dall'ultimo sorgente: **se il sorgente è più recente del PDF, `check:docs` fallisce**).

## 4. README professionale e allineatissimo
Obiettivo: chi apre il repo capisce in 30 secondi cosa è, lo avvia in 5 minuti e sa dove andare.
**Struttura (ridurre da 391 righe a ≈ 200; il resto sposta in `docs/`):**
1. Titolo, una frase, badge (versione 4.0.0, licenza, test) e **uno screenshot hero** (TV vera dal blocco §1).
2. Cos'è e per chi (casa/pub, squadre, TV + telefoni).
3. **I giochi e i bonus**: **una tabella** (nome, atto/quante volte, durata, punti max/min, come si gioca in una riga) con **tutti** i giochi e i 5 bonus, generata dai dati; sotto, **galleria TV + telefono** (foto vere di §1, due per voce, a griglia leggibile).
4. Come si svolge la serata (40 round, 5 atti, 5 bonus, classifiche) in 8 righe.
5. **Avvio rapido** (Docker e npm), requisiti con le versioni vere (Java 25, Node, npm da `package.json`/`pom.xml`).
6. Architettura in uno schema + tecnologie (versioni reali).
7. Test e qualità (comandi, esito attuale), audio, contenuti e licenze (con ODbL e crediti, senza consulenze legali).
8. Mappa dei documenti: manuale della serata, **PDF del presentatore**, punteggi, tempi, setup, roadmap/registro.
9. Licenza e contatti.
I flussi tecnici (round, scena, recupero, riconnessione) vanno in `docs/ARCHITETTURA.md`. Nessun link rotto, nessuna immagine mancante, nessun termine vecchio; versione e data uguali ovunque (`check:versione`, `check:docs`).

## 5. Altri allineamenti
`DESCRIZIONE-GIOCO.md`, `PRESENTAZIONE-QUIZZONE.md`, `MANUALE-TELEFONO.md`, `PANNELLO-ADMIN.md`, `PUNTEGGI-MASSIMI-MINIMI.md`, `TEMPI-SERATA.md`: stessi numeri, stessi nomi, stesse foto (nessuna copia duplicata di immagini: una sola cartella `docs/screens/manuale/`). Eliminare gli screenshot non più citati.

## 6. Commit (uno per gruppo) e prove
(1) `e2e/foto/manuale.spec.ts` e foto vere · (2) generatore comune delle tabelle (punti/tempi/scaletta) con test · (3) manuale della serata (HTML+PDF colori e B/N) · (4) PDF del presentatore · (5) README + `ARCHITETTURA.md` · (6) altri documenti e pulizia · (7) controlli `check:docs/manuali` nuovi. In fondo: `npm test`, `check:*`, apertura dei PDF generati e controllo visivo pagina per pagina (rasterizzare e guardare almeno tutte le pagine di gioco).
Se un tipo di gioco non si può fotografare in modo significativo (es. un bonus che richiede audio/microfono), l'AI **lo dice** nel registro e usa il momento più vicino vero, senza finti.

---

# PROMPT DA INCOLLARE ALL'AI
```
Aggiungi al giro finale, prima della passata di test, il refactoring totale dei documenti descritto in REFACTORING-DOCUMENTI-2026-12-05.md (mettilo in docs/fix/). Ordine: (1) e2e/foto/manuale.spec.ts: per OGNI gioco di scheduledModes() e per OGNI bonus (Karaoke, Sette e mezzo, Caccia, Cavallo, Casino 7 manche) gioca davvero la partita e fotografa a 1280x720 la TV e, nello stesso istante, il telefono (iPhone 14), più il reveal dove serve; niente route demo né fixture finte; controlla ogni foto guardandola; test che fallisce se manca una voce. (2) Generatore comune delle tabelle da scoring-rules.ts, game-timings.ts e schedule.ts. (3) Manuale della serata (HTML, PDF a colori e B/N): una scheda a pagina per OGNI gioco e bonus con descrizione, come si gioca, punteggi (tabella ufficiale), regole particolari e le due foto vere TV e telefono; più pagine su telefono, classifiche, reveal, pause e tabella finale dei punteggi. (4) PDF del presentatore completo (docs/presentatore.pdf e versione B/N): preparazione, copione di apertura, una scheda a pagina per ogni gioco e bonus con cosa dire, cosa succede in TV, cosa fare in regia, come gestire il reveal, errori comuni, punti e foto con il pannello regia; comportamento su pausa, classifica rapida e dettagliata, demo, cambio atto, riconnessione, imprevisti, chiusura; frasi pronte e tabella dei 40 round. (5) README professionale e allineatissimo (~200 righe): hero, tabella di tutti i giochi e bonus generata dai dati, galleria TV+telefono con le foto vere, avvio rapido, versioni reali, mappa dei documenti; sposta i flussi tecnici in docs/ARCHITETTURA.md. (6) Allinea gli altri documenti, una sola cartella di immagini docs/screens/manuale, rimuovi le immagini non citate. (6-bis) Rifai le demo sui fotogrammi veri: per ogni gioco e bonus una sequenza di 3-5 fotogrammi veri TV+telefono presi dalle stesse partite, animata con frecce/cerchi dalla palette e sottotitolo >= 40 px, annotazioni in demo-annotazioni.json con test, npm run foto:manuale per rigenerare, nessuna soluzione prima del reveal, niente doppioni di immagini, fallback dichiarato nel registro, screenshot di ogni battuta in docs/screens/demo guardati uno per uno. (7) Estendi check:docs e check:manuali: una scheda e due foto per ogni voce, nessun termine vecchio (Blackjack, Casino 5 manche, .5), numeri coincidenti, PDF non più vecchio del sorgente. Un commit per gruppo. Rasterizza i PDF e guarda le pagine. Se qualcosa non si può fotografare, scrivilo nel registro e usa il momento più vicino vero. Finisci ciò che inizi.
```
