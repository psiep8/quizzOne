## Giro del 2 dicembre 2026 — igiene, killer point, il controllo della Caccia

> **Versione di gioco 3.3.0 — 2 dicembre 2026.** Nessun tag creato. Stato
> completo in [STATUS-2026-12-02.md](STATUS-2026-12-02.md).

### N-10b nel flusso vero: il blur dentro il disco che gira — **Risolto**

**Stato attuale.** `e2e/ingressi.spec.ts` › «N-10b: Musica a metà partita»
(round 27, tre telefoni, CPU 4×, 1280×720) era **rosso**: `frame=100ms/3`,
due long task da 89 e 69 ms, `recalc=533` in 17,9 s (30/s). In
`song.component.html` la copertina ha `[style.filter]="'blur(' + blurAmount() + 'px)'"`
e vive dentro `.vinyl-disc`, che con `.spinning` ruota di 360° ogni 3 s
(`song.component.css`, `@keyframes spin`). `.album-cover` non aveva un layer
proprio: il filtro veniva rasterizzato di nuovo mentre il padre ruotava.

**Cosa cambia.** Solo `.album-cover`: `will-change: filter` e
`transform: translateZ(0)`. Il blur si cuoce una volta in una texture e la
rotazione muove quella; nessun cambio visivo, nessuna asserzione tolta o
allargata.

**Test.** Stesso spec, stessa macchina, dopo: `frame=50ms/0`, `long=[]`,
`recalc=560` (il conteggio resta ~30/s ma non produce più frame oltre 50 ms),
**1 passato in 1,5 minuti**. Nella suite piena pulita del 2/12 (13:59) il test
è **passato**: nessun artefatto di fallimento. La suite non ha però prodotto
il riepilogo (si è fermata dopo N-28): i rossi osservati sono nello
[STATUS](STATUS-2026-12-02.md). La misura prima/dopo è qui sotto.

| N-10b, Musica a metà partita | frame > 50 ms | massimo | long task |
| --- | --: | --: | --- |
| Prima | **3** | **100 ms** | 89 ms, 69 ms |
| Dopo | **0** | **33 ms** | nessuno |

### T-4 il killer point non chiudeva il game — **Risolto**

**Stato attuale.** `nextPoint` in
`apps/frontend/src/app/features/games/tennis-battle/tennis-battle.mode.ts`
(righe ~198–227): raggiunto il 40-40, il ramo finale restituiva
`{ scorerScore: 40, loserScore: 40, killerPoint: true }`. Il primo punto dopo il
pareggio veniva speso ad **armare** il killer point, quindi il game si chiudeva
solo con un secondo punto. Il test «sul 40-40 si va dritti al killer point»
asseriva proprio quel comportamento (`campo.a.score` 40 e `killerPoint` true
dopo il primo punto).

**Cosa cambia.** Il 40 che pareggia l'avversario arma subito il killer point
(`killerPoint: up === 40 && loser.score === 40`) e da 40 in su il punto chiude
sempre il game: il ramo «40 pari → ancora 40-40» non esiste più, nemmeno per un
checkpoint vecchio con 40-40 e flag spento. Manuale (`manual-content.ts`) e demo
(`demo-scripts.ts`) dicono «un solo punto decide il game».

**Test.** `tennis-battle.mode.spec.ts`: il test riscritto («sul 40-40 decide UN
solo punto») più la tabella completa delle transizioni (0→15→30→40, 40-30 che
chiude, 30-40 che arma, pareggio dai due lati, killer point dai due lati,
checkpoint legacy, secondo game che chiude la partita). **15/15 verdi**.

### E il lock in CRLF faceva rosso `test:sim` — **Risolto**

**Stato attuale.** `npm run test:sim` usciva **1** su
`scripts/checks/versione.test.mjs` con `package-lock.json: non porta 3.2.0`,
mentre il lock dichiarava 3.2.0 in tutti e tre i punti (radice, workspace `""`,
`apps/frontend`). Il file è versionato in **CRLF** (268 189 byte) e
`applyVersion` lo riserializzava in **LF** (260 430 byte): il confronto
carattere per carattere falliva per 7 759 byte di soli fine riga.

**Cosa cambia.** `scripts/versione.mjs` conserva il fine riga del file
(`text.includes('\r\n') ? '\r\n' : '\n'`), quindi `--check` confronta lo stesso
testo che riscriverebbe. Nessun altro target è toccato: le loro sostituzioni
sono su singole righe e non riserializzano il file.

**Test.** Nuovo caso «il lock con i fine riga di Windows resta identico quando la
versione è giusta» (identità a versione pari, CRLF conservato e versione scritta
a 3.3.0). `npm run test:sim` **66 passati, 1 saltato, 0 falliti**, uscita **0**;
`node scripts/versione.mjs --check` → `ok: 3.3.0 in 11 file`.

### §C1 i nove controlli della Caccia — **riportati, cinque punti aperti**

**Stato attuale.** La C-0…C-5 sono in `main` (`0e4ec105`), ma il v7 chiede di non
fidarsi del «fatto». Controllo su codice e test: **5 sì** (2, 3, 6, 8, 9),
**3 parziali** (1 punti accesi di default in regia; 5 manca
`screen.orientation.lock`; 7 nessun ritorno automatico e telefoni aperti a mano),
**1 non misurato** (4: budget frame della TV con 20 omini). Il telefono ha i
numeri veri (media 0,08 ms, massimo 1,70 ms, 0 frame oltre 20 ms su 3 599).

**Cosa cambia.** Nulla nel codice: questo giro è una fotografia con le prove, e
le cinque lacune restano aperte finché non le decidi o non le misuriamo. La
pagina della Caccia entra nei documenti controllati da `check:docs`.

**Test.** Frontend caccia **30/30** in 5 file (`caccia-tv`, `caccia-play`,
`caccia-engine`, `caccia-map`, `caccia-personaggi`); backend: i test citati nella
tabella della §C1 di [STATUS-2026-12-02.md](STATUS-2026-12-02.md).
`npm run caccia:test` non gira su questa macchina (manca `shapely`), quindi i test
Python del generatore **non** sono stati eseguiti.

### M-02 la regola del banco — **Rifatto: il banco gioca dopo**

> **Versione di gioco 3.3.0 — 2 dicembre 2026.**

**Causa trovata (doppia).** La prima: `BANCO_SOGLIA = 7.25` faceva pescare il
banco **sul 7** e lo gonfiava fino al 79,6% di sballi. La seconda, più grave e
scoperta dopo: il banco era modellato con una **soglia fissa**, come se giocasse
alla cieca contro una distribuzione. Nel Sette e Mezzo vero non è così — il
banco parla **dopo** lo sfidante e deve batterlo. Un banco che si ferma a 3 e
mezzo mentre lo sfidante sta su 6 non sta giocando: sta perdendo apposta.

**Regola nuova.** `bankShouldDraw(bankTotal, playerTotal)`: il banco chiama
finché il suo totale è **sotto** quello dello sfidante, e si ferma appena lo
raggiunge perché **il pareggio è suo**. Se lo sfidante ha sballato il banco
incassa senza nemmeno scoprire la carta. `BANCO_SOGLIA` non esiste più: la
stringa che TV, manuale e demo stampano è `BANCO_REGOLA = 'CHIAMA FINO A
BATTERVI'`.

**Misura** (`scripts/sim/sette-mezzo.mjs`, 100 000 mani per strategia, seme
2026, con il banco che reagisce al totale dello sfidante):

| Strategia squadra | Vittorie | Naturali | Squadra sballa | Banco sballa |
| --- | --: | --: | --: | --: |
| sta sempre | 35,8% | 7,2% | 27,7% | 37,9% |
| **sta a 3** | **37,7%** | 7,2% | 31,2% | 40,8% |
| sta a 4 | 37,6% | 7,2% | 35,1% | 41,8% |
| sta a 5,5 | 34,7% | 7,2% | 45,6% | 42,2% |
| sta a 6 | 32,6% | 7,2% | 50,9% | 41,8% |
| sta a 6,5 | 29,6% | 7,2% | 57,0% | 40,6% |
| random | 30,9% | 7,1% | 43,0% | 37,4% |
| **ottimale (calcolata)** | **37,7%** | 7,2% | 31,2% | 40,8% |

**Cosa dicono i numeri.** La strategia migliore è **fermarsi da 3 in su**: la
politica calcolata pesca solo fino a 2,5 e poi sta, perché sotto 3 il banco
arriva comunque e l'unica speranza è mettersi in piedi. Il banco sballa il
40,8% delle mani quando lo si costringe a inseguire un totale vero, e la scelta
conta: stare sempre rende il 35,8%, stare a 6 scende al 32,6%.

**La forbice 42–45% non si raggiunge più, ed è giusto così.** Quel numero era
stato misurato su un banco cieco: con un banco che gioca per ultimo il vantaggio
del banco è reale, e la squadra vince al massimo il 37,7%. Il naturale (7,2%)
paga il doppio e resta la vera vincita della serata. Se in sala serve un gioco
più generoso, la leva sono i punti (250 / 500), non le probabilità: cambiare le
probabilità significherebbe far sbagliare il banco apposta.

**Dove sta la regola.** `bankShouldDraw` in `sette-e-mezzo-rules.ts`, usata dal
motore della scena autonoma (`sette-e-mezzo-game.ts`) e dal bonus
(`sette-e-mezzo-bonus.component.ts`, che rivela il banco dopo la scelta del
tavolo); la simulazione la replica in `scripts/sim/sette-mezzo.mjs`.

**Banco coperto sullo sballo.** Se lo sfidante sballa, il banco incassa senza
scoprirsi: `reveal()` non pesca e `publish()` manda `bank: { cards: [], total:
null, hidden: true }`, quindi **né la TV né i telefoni ricevono le carte**. La
ripresa da checkpoint rimette il banco coperto quando l'esito salvato è `BUST`,
e la scena autonoma tiene `bankHidden` a true e stampa «banco non scoperto».
Contro un 7 e mezzo reale il banco non chiama: non può vincere se non con un
proprio naturale, che avrebbe già in mano.

**Test.** `sette-e-mezzo-bonus.component.spec.ts` → «se la squadra sballa il
banco resta coperto e non viaggia» (carte vuote, `hidden` true, `bankTotal`
null); `blackjack.component.spec.ts` → «con la squadra sballata la TV non
scopre il banco» (solo il dorso, totale «?»); `sette-e-mezzo-game.spec.ts` →
«sballare chiude subito la mano» ora controlla anche `bankHidden` e le due
carte rimaste coperte; `remote.component.spec.ts` → «con la squadra sballata il
telefono non riceve né mostra il banco» (payload senza carte né totale, tre
carte della squadra a schermo, totale a parole senza cifre).

**Testi allineati alla stessa regola.** `BANCO_REGOLA` in
`sette-e-mezzo-rules.ts` è l'unica stringa: la usano TV, tabella del bonus,
manuale della regia, demo, ingresso del bonus, punteggi, scena autonoma,
`README`, `DESCRIZIONE-GIOCO`, `PRESENTAZIONE-*` e `docs/MANUALE-TELEFONO.md`.
Nessun testo dice più «7,25».

**Test.** `sette-e-mezzo-rules.spec.ts` → «chiama finché non batte lo
sfidante» (2→6 pesca, 6→6 sta, 6→5 sta, 8→7 sta), «se lo sfidante sballa il
banco non scopre la carta», «un banco già sballato non chiama altre carte».
`sette-e-mezzo-game.spec.ts` → «il banco chiama carte finché non batte lo
sfidante» e «a parità il banco si ferma e vince la mano». Il vecchio test «il
banco non pesca mai sul 7» non esiste più: non c'è più una soglia.
`scripts/sim/sette-mezzo.test.mjs` (8): la distribuzione del banco somma a 1 e
non chiude mai sotto lo sfidante, il banco non gioca se lo sfidante sballa, la
politica calcolata pesca fino a 2,5 e sta da 3, misura ripetibile con lo stesso
seme.

### M-05 E2E del Sette e Mezzo — **verde due volte di fila, deterministico**

`e2e/sette-mezzo.spec.ts`: TV + 4 telefoni (Uno…Quattro), chiusura del QUIZ sul
server, bonus avviato dalla regia con la stessa guardia del rullo categorie,
verifica che la TV dica «IL BANCO DEVE BATTERVI», che il telefono del
tavolo mostri il totale **a parole** (nessun `/\d[.,]5/`, nessun `½`), che gli
altri telefoni non abbiano carte, che nessun totale TV sia un decimale, refresh
della TV a metà mano con le stesse carte lette da `/sync`, STAI dal telefono ed
esito senza punti.

**Cosa è stato verificato.** Il banco parte: backend Spring su 8095 con JDK 25
(SDKMAN) e `ng serve` su 4295, Chromium Playwright presente, prima prova
eseguita davvero. Tre corse, tre difetti veri trovati e corretti nello spec:

1. **la guardia del rullo** — AVANTI viene rifiutato mentre le bolle delle
   categorie girano (la diagnostica dice `rullo true`), quindi la prova non
   deve pretendere `.question-area` subito: ora aspetta `rullo false` letto da
   `.bonus-debug` prima di avviare il bonus;
2. **il codice REGIA si rinnova** — su macchina lenta il codice letto dal
   riquadro della TV è già scaduto quando la regia lo invia, e l'admin resta su
   «REGIA NON ABBINATA»: ora il codice viene riletto e rispedito fino a tre
   volte;
3. **il timeout da 180 s** non basta a questa macchina: il describe è salito a
   300 s.

**La corsa su host scarico (28/11, sera).** Load 0.21, porte 8095/4295 libere
(prima ho fermato il backend rimasto appeso da una corsa precedente: PID 1014679,
1h37 di vita). `fixme` tolto, **una corsa verde in 2.7 minuti** (tutto il
percorso: regola in TV, totale a parole sul telefono del tavolo, altri telefoni
senza carte, nessun decimale, STAI, esito senza punti, refresh TV). Le corse
successive hanno trovato difetti dello spec, non del prodotto:

1. **il confronto del nome del tavolo** — la TV scrive in maiuscolo via CSS, e
   `innerText` restituisce `QUATTRO` mentre la squadra si chiama `Quattro`:
   confronto senza badare al caso;
2. **le carte sono immagini** — sul tavolo del bonus ogni carta è un `<img>`
   dentro `.bj-card.picture`, quindi `allInnerTexts()` torna stringhe vuote, e
   in `DECIDE` la prima carta della squadra è coperta mentre il banco è solo un
   dorso: si confrontano le `src` delle immagini e si contano i dorsi;
3. **i 15 secondi della mano** — la sequenza faceva scadere la fase `DECIDE`
   mentre aspettava i telefoni, e la mano si chiudeva da sola (il test trovava
   due carte scoperte e le etichette `SBALLA` / `VINCE` invece di `SBALLATO`):
   ora lo STAI dal telefono arriva subito dopo il controllo di `DECIDE`, e i
   controlli lenti (totale a parole, altri telefoni, nessun decimale) girano a
   mano chiusa. Il refresh della TV viene verificato contro `/sync` letto nello
   stesso istante, e l'uguaglianza con lo stato pre-refresh si pretende solo se
   la mano è ancora la stessa (`index`).

**Instabilità all'avvio del bonus**, non colpa dell'host (load 0.2). Due cause
viste nelle corse dopo quella verde:

1. **il QUIZ riparte mentre il bonus si apre** — diagnostica `SETTE_E_MEZZO
   STARTED` con `fase QUIZ` e `Round 1/14` avanti: il pulsante del bonus è un
   interruttore, quindi un secondo click lo ferma (`ultimaAzione STOP`). Lo spec
   ora chiude il round prima di ogni tentativo, non clicca se il bonus è già
   `STARTED`, e mette la TV in pausa (che ferma il timer del quiz) durante
   l'avvio;
2. **il tavolo del Sette e Mezzo si disegna come blackjack** — `.bj-title`
   diceva `CONTRO IL BANCO` (`isSette()` falso). Misurato con una sonda nel DOM
   della TV: `display()` era **`null`** (con `order` e `players` già pronti), e
   il titolo cade sul default blackjack. La causa non era la riconnessione: era
   **la pausa TV messa dallo spec per non far ripartire il QUIZ**. La prima
   mano passa da `later()`, che passa a sua volta da `TvPause`: a TV in pausa la
   mano non parte mai e il tavolo resta vuoto. Ora lo spec riprende la pausa
   subito dopo aver aperto il bonus, prima di aspettare la mano.

   Nel farlo si è trovato un buco vero, che resta corretto: lo stato salvato sul
   server **non dichiarava a che gioco apparteneva**. `BlackjackMode` scriveva
   `snapshot()` e `getDisplayData()` senza `type`, mentre il bonus scrive nello
   stesso blob la propria mano con `type: 'SETTE_E_MEZZO'`: una mano dell'uno
   poteva rientrare sull'altro. Ora entrambi dichiarano il tipo e chi legge lo
   controlla — `BlackjackMode.restore` ignora una mano `SETTE_E_MEZZO`, la TV
   non riapre il bonus con una mano `type: 'BLACKJACK'`, e il tavolo del
   blackjack dichiara `type: 'BLACKJACK'` anche nel display. Test:
   `blackjack-restore.spec` («dice a che gioco appartiene», «non prende la mano
   del bonus Sette e Mezzo»), `game.component.spec` («non riapre il Sette e
   Mezzo con la mano del blackjack») e il render del bonus («la veste la sceglie
   il tipo»). Nello spec E2E titolo e regola si cercano **dentro**
   `app-sette-e-mezzo-bonus`, così un round di blackjack non può soddisfare
   l'assertion.

**Come è diventato deterministico (28/11).** Il timer della mano era la fonte
di ogni rosso: la fase `DECIDE` dura 15 secondi e scadeva mentre il test
leggeva schermo e `/sync`, e l'esito spariva prima dell'assertion. Ora la mano
si **pilota dal tavolo**: la TV accetta `?sim=1&mano=telefono`, il bonus riceve
`[manual]` e in quella modalità nessun timer chiude la sfida — la chiude solo
`STAI` del telefono, e l'esito resta a schermo (la scaletta non avanza da
sola). Il parametro vale **solo in simulazione** (`sim=1` è il flag esistente
della scaletta demo): senza, `mano=telefono` è ignorato e una TV vera non può
restare con una mano che nessuno chiude. Lo spec E2E apre la TV con
`sim=1&mano=telefono` e non ha più bisogno di pause.

Altre due cause tolte nello stesso giro: l'avvio del bonus (pulsante-
interruttore: si clicca solo se non è già `STARTED`, e si richiude il round
prima di ogni tentativo) e la scelta del tavolo, che ora viene dal telefono che
riceve davvero la mano, non dall'ordine di arrivo. Il `STAI` si ripete finché
il server non dice `REVEAL` (il pulsante può essere ancora disabilitato).

**Esito.** Quattro corse consecutive **verdi** con il gruppo tornato
`test.describe` — niente `fixme`. Le ultime due (2.5 e 2.6 min) sono girate
anche **senza `retries`**: il retry che avevo messo per i crash del browser non
serve, quindi è stato tolto.

**Attenzione, misurato.** Playwright **accende comunque** i `webServer` della
config, anche quando non c'è nessun test da eseguire: succedeva con il gruppo
`fixme` e succede anche con `--grep` che non trova niente. Non è quindi una
annotazione che evita l'avvio del banco: l'unico modo è togliere il file dalla
raccolta (`testIgnore`) o non lanciare Playwright. In `npm run test:e2e` il
costo non esiste comunque, perché gli altri sette spec hanno bisogno del banco.

### N-03 il PRENOTATI restava spento dopo la scadenza del Quiz — **Risolto**

**Causa.** La barra del Quiz arma `quizTimeUp` quando la manche arriva a zero e
nessuno lo riportava giù: `inputReady()` è `… && !quizTimeUp()`, quindi dopo un
Quiz scaduto **ogni** round di **ogni** gioco nasceva con i pulsanti spenti —
PRENOTATI di Indovina chi, caselle del Cavallo, carte del Sette e Mezzo. Il
timer della barra restava armato sulla vecchia scadenza e spegneva il gioco
anche se il flag fosse stato riazzerato una volta sola.

**Fix.** `fix(remote)` `1395df16`: ogni round che non è Quiz chiude la scadenza
del Quiz (flag, timer, barra) in `onStartVoting`. Test: «N-03: la scadenza del
Quiz non spegne i pulsanti del gioco dopo» in `remote.component.spec.ts`
(146/146 verdi). E2E `tv-telefoni` › «N-03: Indovina chi riarma il pulsante in
tutte e tre le manche»: **verde** in 3.2 minuti.

### N-06 refresh del bonus a metà mano — **Risolto nello spec (causa: pulsante che non esiste)**

**Causa.** `blackjack-refresh.spec.ts` premeva `BONUS BLACKJACK`, ma il pannello
regia non ha più quel pulsante: lo slot del bonus è il Sette e Mezzo
(`BonusType` non contiene `BLACKJACK`). `locator.click` aspetta il pulsante per
tutti i 180 s del timeout: il test moriva per timeout, non per un difetto del
prodotto.

**Fix.** `fix(e2e)` `e5582321`: lo spec usa `BONUS SETTE E MEZZO` con un tetto
sul click (10 s) dentro il solito tentativo, apre la TV con `sim=1&mano=telefono`
(la mano non scade e il refresh la trova aperta) e confronta le carte come
`src` delle immagini, non come testo. **Verde** in 1.3 minuti.

**Cosa resta rosso (cause note).** `ingressi` N-10 (`framesOver50` = 2, budget
di resa: il test deve restare rosso finché non scende).

### M-01/M-02 nella suite intera — **Risolto: la mano non è un round e il budget era corto**

**Causa, misurata.** Nella suite piena le socket cadono (badge TV: «Riconnessioni:
2», e il proxy di `ng serve` logga `ws proxy error: ECONNRESET`). A ogni
riconnessione il telefono riallinea lo stato dal server — che un bonus non lo
conosce — e lo snapshot («nessun round aperto», o un round nuovo) rimetteva il
tavolo in `WAITING`, spegnendo CARTA e STAI mentre la mano era ancora a schermo.
Il dump lo diceva chiaro: `mano=DECIDE/Quattro` su tutti e quattro i telefoni,
ma `stato=WAITING` su tre e `inputPronto=false` sul quarto. Da solo il socket non
cade, quindi non succedeva mai.

**Fix.** `fix(remote)` `9379647b`: la mano del Sette e Mezzo è autorità finché la
TV non la chiude con `FINALE`/`BONUS_ENDED`, anche contro uno snapshot con un
round nuovo. `fix(tv)` `04122727`: a ogni connessione riuscita la TV ripete ai
telefoni l'ultimo stato del bonus in scena (lo stato vive solo nella sua scheda).
Test unitari: «un riallineamento senza round non spegne la mano del Sette e
Mezzo» (147/147) e «se il socket torna, la TV ripete ai telefoni la mano del
bonus aperta» (155/155).

**Budget.** Restava il tempo: da solo il test sta in 2,5 minuti, con la macchina
a load 8 ognuna delle sue attese tocca il massimo e i 300 s non bastavano. Lo
spec ora ha 600 s (asserzioni identiche), legge `/sync` con scadenza invece di
restare appeso a una pagina congelata, e se qualcosa non torna stampa tavolo,
ordine, presenze e i segnali dei telefoni invece di un timeout muto.

**Esito.** `musica-5-manche` + `sette-mezzo` insieme (l'ordine della suite che
lo rompeva): **2 passati in 6,7 minuti**. Da solo: verde in 2,5 minuti.

### Suite E2E piena del 29/11 — **22 passati, 8 rossi: sette di isolamento, uno di carico**

Corsa intera su macchina scarica all'avvio (`load 0.08`, 4,3 GB liberi), un
worker, 53,5 minuti. Otto rossi, di cui **sei identici** (`classifica-film`, 2,0
minuti esatti ciascuno), uno di timeout sotto picco e uno nella Musica.

**`classifica-film` ×6 — non è prodotto né carico: è la partita lasciata dagli
altri spec.** La TV adotta sempre la serata attiva del server (`fetchActiveGameId`
in `ngOnInit`), quindi le sei corse si agganciavano alla partita di
`blackjack-refresh` e ne ereditavano il seguito. Il trace della pagina è
esplicito: `[BONUS] startBonus {type: SETTE_E_MEZZO, gameId: 2}` — il bonus della
corsa precedente riprende la scena, smonta il film e il test resta ad aspettare
cinque timbri che nessuno disegnerà più (snapshot a schermo: lobby, «0 squadre
collegate», «Versione stato: 3 · Riconnessioni: 1»). Da solo il file passava
perché non c'era nessun seguito da ereditare.
**Fix.** `test(e2e)`: il file crea una partita propria nel `beforeAll` (token
della lobby, `POST /games`) e la rende attiva prima di aprire la TV; la coda del
round (`startScheduledBonus`, `shouldShowLeaderboard`) resta neutralizzata come
in `riepilogo.spec.ts`. Nessuna misura di layout toccata. **Verifica:**
`blackjack-refresh` + `classifica-film` → **6 passati in 7,1 minuti** (prima 6 ×
2,0 minuti di timeout).

**`ingressi` «la card di Biglie non cambia altezza» — carico.** `Test timeout of
300000ms`, fermo su `intro.click({force:true})` che non riesce nemmeno a
risolvere `.intro-screen`. Nello stesso momento la macchina aveva **21 processi
Chromium, 6,8 GB su 7,9 usati, 1,6 GB di swap e load 23–26**: le altre quattro
corse di `ingressi` (compresa quella da 9,2 minuti) sono passate. Non è una
regressione di prodotto.

**`musica-5-manche` — il ledger non è (solo) del ledger.** Vedi sotto: il
pannello della TV avanza, è il telefono che perde la scena.

**`blackjack-refresh` N-06 — da tenere d'occhio.** Nella corsa piena è verde
(47 s); in una corsa fredda di due soli file è morto su
`app-blackjack .bj-wrap` non visibile entro 45 s dopo il refresh. Da riprodurre
prima di toccarlo: nessuna causa dimostrata.

### Musica N-07 — **il telefono non lascia più la manca allo snapshot**

Due sintomi diversi, stessa famiglia dei bonus: la scena vive nella TV e il
telefono la ricostruisce dagli annunci.

1. **Ledger fermo a `3/5`** (`manca 4 annunciata`, 30 s): visto nella suite
   piena e in una corsa a due file. In altre due corse lo stesso passo passa.
2. **Pulsante assente sul telefono** (`prenotazione della manca 4`,
   `.buzz-button.music-theme` «element(s) not found», 45 s): qui la manca 4 è
   annunciata (`4/5` sul ledger) e la TV è avanti, ma il telefono è tornato al
   remote generico — a schermo solo `ROUND 1/40` e `🔔 PRENOTATI!`. È lo stesso
   difetto di M-01 sul lato telefono: uno snapshot/riallineamento che non conosce
   la scena Musica la sostituisce con quella di base.

Lo spec ora raccoglie `pageerror` e i `console.error` della TV e, se il ledger
non avanza o il tasto non c'è, stampa ledger, fase, ascolto, `phase`, `paused`,
bonus, timer e stato del socket più il testo del telefono, invece di un timeout
muto. Una corsa `--repeat-each=3` non ha riprodotto il difetto (**3 passati in
7,1 minuti**), quindi la causa è quella che il dump precedente mostrava, non
un'altra da aspettare.

**Causa del pulsante sparito.** Il testo del telefono (`ROUND 1/40` +
`🔔 PRENOTATI!`) è la schermata di **Indovina chi**, non quella di base: quel
`🔔` esiste solo nel caso `IMAGE_BLUR` del template. Il tipo arriva dai soli
`SHOW_QUESTION`/`START_VOTING` — che la TV, in manca 4, non ha mandato — oppure
dallo snapshot del server. Ed era lo snapshot: `applySnapshot` prendeva la
scena Musica solo se `type === 'MUSIC'`, cioè solo se la scaletta del backend
era Musica; quando il server rispondeva con il proprio gioco dello stesso round
(`IMAGE_BLUR`, `roundIndex` 0) il telefono cadeva in
`onStartVoting(type, …, {resumed: true})` e adottava un gioco che la TV non
stava giocando, con la manca ancora aperta. Stessa famiglia di M-01: una
fotografia del server che si sovrappone alla scena guidata dalla TV.

**Fix.** `fix(remote)`: una manca in scena (`questionType() === 'MUSIC'`,
`roundActive`, non chiusa) resta finché lo snapshot non parla di un round
successivo (`roundIndex + 1 > roundNumber`, letto **prima** che lo snapshot
lo sovrascriva). Dentro lo stesso round la fase la detta solo `MUSIC_PHASE`,
come già diceva il commento del ramo Musica; a chiudere la manca è l'annuncio
della TV. Test: «un riallineamento non sostituisce la manca di Musica col
gioco del server», che verifica anche il rientro su un round nuovo — unit
**148/148**. Il primo sintomo (ledger fermo a `3/5`) non si è ripresentato in
questa corsa (3/3 verdi): resta da osservare, non ha una causa dimostrata.

### Suite E2E piena del 29/11, seconda corsa — **23 passati, 5 rossi, nessuno nella classifica**

49,2 minuti, un worker, macchina fra `load` 5,7 e 9,2. I tre rossi che contavano
sono verdi: `classifica-film` (nessuna partita ereditata), `blackjack-refresh` e
`musica-5-manche` con il fix del telefono. I cinque rossi, con quello che dice
il dump:

- **`ingressi` N-10 «Musica isolata» — budget aperto, carico.**
  `framesOver50`: atteso 0, misurato 1. Un frame oltre 50 ms; N-10 resta aperto
  apposta.
- **`liste-squadre` 14 squadre — non è layout.** «squadre sovrapposte nella
  lobby (2/9)». Da solo il file fa **5 passati in 6,0 minuti**; nello stesso
  tratto il log ha `ws proxy … EPIPE/ECONNRESET`, e il controllo legge i
  `boundingBox` mentre i telefoni stanno riconnettendosi alle animazioni.
- **`riepilogo` N-11 matrice — la pausa non è mai arrivata al server.** Dopo
  ESC il `paused` non torna `false` in 20 s; la TV a schermo dice «Un altro
  schermo TV è collegato a questa partita», «0 squadre collegate», 7
  riconnessioni. Il foglio e la matrice non c'entrano.
- **`sette-mezzo` M-01/M-02 — mano chiusa sul telefono, tavolo a metà.** 600 s.
  Telefono «LA TUA MANO · SBALLATO · TREDICI CARTA · STAI» con STAI spento,
  server `DECIDE`, TV `SETTE_E_MEZZO` attivo, telefono con **3 riconnessioni**:
  il telefono tiene una mano già chiusa mentre il tavolo aspetta la decisione.
  Da riprodurre: nessuna causa dimostrata, e va tenuto distinto dal fix M-01
  (quello regge, qui il difetto è lo stato vecchio che resta a schermo).
- **`tv-telefoni` N-03 manche 3 — `PLAYER_PRENOTATO` senza round.**
  `.buzz-button` «element(s) not found», telefono su `ROUND 3/14` con «Qualcuno
  si è prenotato! · Attendi…»: la prenotazione della manche 2 viaggia senza
  round né manca e, arrivando dopo l'annuncio della 3, spegne il tasto appena
  riarmato. Stessa famiglia del ledger Musica, lato Indovina chi: corretto
  subito dopo, vedi N-03 qui sotto.

### N-03 — **la prenotazione porta il round e la manca**

**Causa.** `onPlayerBuzz` mandava `PLAYER_PRENOTATO` con nome, tipo, punti e
soluzione, ma senza dire a quale manca appartenesse. Il backend lo rilancia
dentro il round — che resta aperto per tutte e tre le manche — e il telefono
faceva quello che il messaggio diceva: chi non era il prenotato andava in
`WAITING_FOR_OTHER`, cioè «Qualcuno si è prenotato! · Attendi…». La prenotazione
della manche 2 consegnata dopo il via della 3 spegneva quindi il tasto appena
riarmato, e restava spenta per il resto della manca: è il rosso di
`tv-telefoni` N-03, telefono sull'header già a `ROUND 3/14` e nessun
`.buzz-button` a schermo.

**Fix.** Su due lati, perché il difetto sta nell'identità del messaggio:

- **TV:** `PLAYER_PRENOTATO` viaggia con `round` e `manche`, presi da
  `getDisplayData()`, che tutte le modalità a prenotazione hanno (Indovina chi,
  Ruota, Musica).
- **telefono:** `prenotatoBelongsToScene()` scarta la prenotazione di un altro
  round o di un'altra manca. La manca a schermo è `sceneManche`, tenuta da
  `SHOW_QUESTION`/`START_VOTING` e da `MUSIC_PHASE`, quindi vale anche per i
  giochi che il telefono ricostruisce da sé. Chi ha già prenotato nella manca
  corrente vede il proprio blocco come prima; i messaggi senza identità (TV
  vecchie) restano validi come prima.

**Verifica.** Unit `remote.component.spec.ts` + `game.component.spec.ts`:
**304/304**, con un test che riproduce l'ordine reale — via della manca 2,
prenotazione della 1 di un'altra squadra, poi la propria, poi quella della
manche corrente, poi una prenotazione del round precedente — e controlla che il
pulsante resti premibile dove deve. E2E `tv-telefoni --grep N-03`: **1 passato
in 2,8 minuti**. Quello spec era già verde in 3 corse su 4 prima del fix,
quindi la prova è il test unitario, non la corsa.

### Mano stale del Sette e Mezzo — **la chiusura del round non spegne più la mano**

**Causa.** Il case `ROUND_ENDED`/`REVEAL` di `remote.component.ts` chiudeva la
scena senza guardare il bonus: azzerava `roundClosed`, `blackjackState` e
`blackjackStand` anche con la mano del Sette e Mezzo aperta. Il bonus vive
**fuori** dai round backend, quindi la chiusura del QUIZ precedente — recapitata
in ritardo sul WebSocket o riletta dal backlog di `/sync` a ogni riconnessione
del telefono — spegneva la mano che la TV aveva appena ripubblicato: telefono su
«ROUND FINITO · In attesa della prossima sfida», nessun `.casino-stand`, mentre
TV e server erano in `DECIDE`. È il rosso `sette-mezzo` della seconda suite
piena (telefono su «SBALLATO» con STAI spento, 3 riconnessioni), e si vede
netto con un refresh del telefono a metà mano: un rientro su due perdeva la
mano, l'altro la ritrovava — dipende dall'ordine di arrivo degli eventi.

Il percorso «tavolo N chiuso, poi tavolo N+1 in `DECIDE`» invece è sano, e ora
lo dice un test: `applyBlackjackState` riarma `blackjackStand` quando cambia la
chiave `phase:index:currentTable`, e tra due tavoli cambia sempre `index`.

**Fix.** Guardia in testa al case con `setteEMezzoBonusInPlay()`: mentre una
mano è in scena (`DECIDE`/`REVEAL`), `ROUND_ENDED`/`REVEAL` non toccano più lo
stato del telefono. La mano la chiude la TV con `FINALE`, la scena con
`BONUS_ENDED`; è la stessa famiglia delle guardie già presenti su
`SHOW_QUESTION`/`START_VOTING`.

**Seconda causa, vista dalla seconda corsa E2E.** Con la guardia del round la
mano reggeva nella prima corsa ma non nella seconda: `applyServerSnapshot`
scriveva `roundDeadlineAt` con la scadenza del QUIZ chiuso **prima** di uscire
per il bonus, e il watcher locale (500 ms) chiudeva il round appena il telefono
rientrava — «ROUND FINITO», nessun STAI, con `blackjackState` ancora `DECIDE`
(per questo il controllo sulla mano passava e quello sul pulsante no). Ora con
la mano in scena lo snapshot lascia `roundDeadlineAt` a 0: la mano non ha
scadenza, la chiude solo la TV.

**Terza causa, chiusa con la guardia d'identità.** `applyBlackjackState`
accettava qualunque `BLACKJACK_STATE`: un pacchetto del tavolo precedente
consegnato in ritardo dal radiosveglio poteva riportare indietro la mano a
schermo, e con essa spegnere lo STAI (il tasto si riarma quando cambia la chiave
`phase:index:currentTable`, e tornando indietro la chiave cambia). Ora lo stato
si confronta con quello a schermo: a parità di `type` e `total`, se `index` è
minore si scarta; a parità di `index` si scarta la fase che torna indietro
(`REVEAL` → `DECIDE`, `FINALE` → `REVEAL`). Scene diverse non si confrontano:
tutto si accetta quando lo schermo è in `FINALE` (la mano dopo), quando cambia
il tipo o il numero di tavoli, e quando `index` manca — i messaggi vecchi
restano validi come prima.

**Quarta causa, vista dalla guardia stessa.** La guardia poteva affamare la
scena dopo: perso il `FINALE` (telefono in background, o disconnesso
nell'istante sbagliato), il primo stato del bonus nuovo — `DECIDE`, `index` 1,
stessa rosa e stesso `total` — somigliava alla mano 1 della scena precedente e
veniva scartato; il telefono restava sulla coda della scena vecchia mentre il
tavolo era già ripartito. L'uscita è stretta: si riapre **solo** quando lo
schermo ha già giocato l'ultimo tavolo (`index === total`) e arriva un `DECIDE`
da tavolo 1 — la prima mano di quella scena è chiusa da `total` mani, quindi
non può essere un pacchetto vecchio. A scena non finita l'indice più basso
resta scartato e, a parità di indice, resta scartata la fase che torna
indietro: gli stati vecchi non riaprono.

**Quinta causa, chiusa con l'identità di scena.** L'eccezione dell'ultimo
tavolo lasciava fuori il telefono fermo a metà scena (per esempio a `3` di `4`)
quando il bonus ripartiva: senza un identificativo, la ripartenza non si
distingueva da un pacchetto vecchio. Ora `BLACKJACK_STATE` porta
`sceneStartedAt` (ms), generato quando la scena nasce — bonus Sette e Mezzo,
bonus Blackjack, modalità Blackjack — e conservato nel checkpoint, così un
refresh della TV non cambia scena. Il telefono confronta gli id quando ci sono
entrambi: id diverso e più vecchio → pacchetto scartato **con qualunque indice**
(chiude anche la coda della scena prima, che poteva arrivare con un indice più
alto); id diverso e più nuovo → mano nuova, anche se il telefono era indietro
di due tavoli. Senza id (TV vecchie, salvataggi anteriori) restano le regole di
indice e fase, eccezione dell'ultimo tavolo compresa.

**Cosa resta aperto.** Il telefono non può ricostruire la mano dallo snapshot:
il backend azzera `blackjackState` ai REMOTE apposta (carta coperta e mazzo
ordinato restano alla regia) e `applyServerSnapshot` esce quando il bonus è in
scena. Il rientro continua a dipendere dal republish della TV: se la TV resta
zitta (o è chiusa), il telefono tiene la mano che ha già in memoria.

**Verifica.** Unit `remote.component.spec.ts`: «M-01: la chiusura del QUIZ
precedente non spegne la mano del Sette e Mezzo aperta» (mano `DECIDE` su Anna,
poi `ROUND_ENDED` di tipo `QUIZ`: `roundClosed` resta falso, `roundActive` vero e
la mano resta `DECIDE` con lo STAI premibile), «M-01: uno snapshot in ritardo
non chiude la mano aperta con la scadenza del QUIZ» (`roundDeadlineAt` resta 0,
il round non si chiude) e «M-01: il tavolo N+1 in `DECIDE` riarma STAI dopo la
mano chiusa del tavolo N», che fissa il percorso sano, più la guardia
d'identità: «M-01: uno stato del tavolo già superato non torna indietro»
(`index` 2 a schermo, arriva la 1: resta la 2 e lo STAI resta premibile),
«M-01: una REVEAL già vista non torna DECIDE» e «M-01: una mano nuova dopo
FINALE si apre anche con index ripartito da 1». Con la guardia spenta i primi
due sono rossi (153/155), quindi guidano davvero il comportamento. La
ripartenza senza `FINALE` ha il suo test, «M-01: una mano nuova si apre anche
se il telefono non ha visto `FINALE`», e spegnendo l'eccezione si accende lui
(1 rosso, 155/156). L'identità di scena ha i suoi: «M-01: una scena nuova si
apre anche col telefono fermo a metà tavolo» e «M-01: un pacchetto della scena
prima non torna anche con un indice più alto»; con il confronto spento in un
verso o nell'altro si accende l'uno o l'altro (157/158). I produttori hanno il
loro test: `sceneStartedAt` viaggia nello stato e resta lo stesso nella
ripresa del bonus Sette e Mezzo, del bonus Blackjack e della modalità
Blackjack. Suite frontend intera: **978 passati, 2 saltati**.
E2E `sette-mezzo.spec.ts` con il probe del refresh del telefono a metà mano: due
corse verdi dopo il fix della scadenza.

### Suite E2E piena del 29/11, terza corsa — **27 passati, 2 rossi fuori da M-01**

43,7 minuti, un worker. Il bersaglio è verde: **`sette-mezzo` M-01/M-02 passa
dentro la suite intera** (2,6 minuti, con il probe del refresh del telefono),
dopo i tre fix della mano stale. I due rossi sono gli stessi flake già visti
nelle corse precedenti, e da soli tornano verdi subito dopo (**2 passati in
4,3 minuti**):

- **`ingressi` N-10 «la badge di connessione non sposta la scena» — 300 s.**
  Timeout mentre `openLobby` aspetta la `.intro-screen` da cliccare: la TV non
  ha finito di caricare, non è una misura di layout.
- **`tv-telefoni` N-03 «Indovina chi riarma il pulsante» — `.buzz-button`
  «element(s) not found».** Primo tasto della manche 1 mai comparso in 45 s, con
  `ws proxy … ECONNRESET` nel log; è la corsa che già prima del fix N-03
  falliva una volta su quattro.

Playwright conta anche **1 non eseguito**: il log non dice quale, e `--list`
conferma 30 test in 8 file.

### Blackjack — **sostituito dal Sette e Mezzo: dove vive ancora e cosa togliere**

Verifica del 29/11 sul flusso vero: scaletta, regia, bonus automatici, canale WS.

**Non è raggiungibile in serata.** La scaletta dei 40 round (`ACT_DECKS`) non ha
`BLACKJACK`, e il test lo fissa: `round-manager.service.spec.ts` si aspetta `0`
occorrenze e «keep Black Jack out of the deck». Il pannello regia ha solo
`BONUS SETTE E MEZZO` (`admin.component.html`), non più `BONUS BLACKJACK`. E i
bonus automatici non lo prevedono: `BonusType` ha cinque voci, con
`SETTE_E_MEZZO` al posto del blackjack, quindi `planBonusSlots` non può più
sorteggiarlo.

**Dove vive ancora.** Solo fuori dalla serata:

- `SIMULATION_DECK` (`round-manager.service.ts`) elenca ancora `BLACKJACK`
  all'indice 10: con `?sim=1` la TV lo avvia all'undicesimo «AVANTI». È l'unico
  percorso che lo raggiunge, ed è quello che percorrono gli E2E quando scorrono
  la scaletta ridotta.
- `BlackjackMode` è ancora nella factory (`game-mode-factory.service.ts`), con i
  suoi `case 'BLACKJACK'` in TV (`game.component.ts` e `.html`) e il ramo
  `BLACKJACK` del backend (`PartyGameService`, `GameType.BLACKJACK`).
- `BlackjackBonus` (`features/bonus/blackjack/`) non è importata da nessuno:
  resta solo il suo spec. `scripts/checks/screens.mjs` la cita ancora come
  `BONUS_BLACKJACK`.
- Documentazione ferma: `docs/PANNELLO-ADMIN.md` descrive ancora il pulsante
  `BONUS BLACKJACK` fra i cinque bonus (righe 64 e 157).

**Cosa togliere, in ordine di sicurezza.**

1. `BlackjackBonus` + il suo spec + la voce `BONUS_BLACKJACK` di
   `scripts/checks/screens.mjs`: nessun altro riferimento.
2. `'BLACKJACK'` da `SIMULATION_DECK` e da `public/sim-rounds.html` (replica la
   stessa scaletta): da lì in poi la modalità non è più avviabile da nessuna
   parte.
3. Con la modalità fuori dal flusso: `blackjack.mode.ts` +
   `blackjack-restore.spec.ts`, la voce nella factory, i `case 'BLACKJACK'` di
   `game.component.ts`/`.html`, `GameModeType.BLACKJACK`, le esclusioni
   `Exclude<GameModeType, 'BLACKJACK'>` (punteggi, durate, manuale, demo),
   `bed-map`/`audio-catalog` (`gioco-blackjack`), `tv-timing`,
   `round-recap-model`, le liste `DEMO_TYPES` degli E2E e i rami `BLACKJACK` di
   `scripts/sim/*` e del backend.

**Cosa non togliere.** `blackjack.component.ts` e `blackjack-rules.ts` sono il
tavolo del **Sette e Mezzo** (il bonus li usa nel suo template), e le azioni WS
`BLACKJACK_STATE`/`BLACKJACK_ACTION`, il blob `blackjack-hand`, il checkpoint
`blackjackState` e `applyBlackjackState` sul telefono sono il canale del Sette e
Mezzo. `blackjack-refresh.spec.ts` è il refresh TV del **bonus Sette e Mezzo**,
non del blackjack.

**Perché non c'è l'E2E del refresh in modalità Blackjack.** Sarebbe la prova di
un percorso che si sta togliendo: l'unico modo di arrivarci è la scaletta della
simulazione. Se invece la modalità resta come banco di prova, la prova da
scrivere è: `?sim=1`, dieci «AVANTI» fino a `BLACKJACK`, mano aperta, refresh
TV, `sceneStartedAt` uguale nel checkpoint prima e dopo — oggi manca.

**Fatto (29/11).** Punti 1 e 2 eseguiti: via `BlackjackBonus` e il suo spec,
via `BONUS_BLACKJACK` da `scripts/checks/screens.mjs`, via `BLACKJACK` da
`SIMULATION_DECK` e da `public/sim-rounds.html`, con il test della scaletta
ridotta aggiornato (`PLAYABLE_TYPES` senza Blackjack, nomi dei bonus riportati a
quelli veri). **Punto 3 fatto** nello stesso giro: via `BlackjackMode` e il suo
spec, la voce nella factory, i `case 'BLACKJACK'` di TV, `GameModeType.BLACKJACK`,
le esclusioni `Exclude<…>`, i sottofondi, `tv-timing`, `round-recap`, le
`DEMO_TYPES` degli E2E e i rami backend (`GameType`, `PartyGameService`, il
tetto finestra di `GameStateService`). Il tavolo (`blackjack.component`),
`blackjack-rules` e il canale `BLACKJACK_STATE` restano: sono del Sette e Mezzo.

---

# Giro del 30/11 — blocco B (Sette e Mezzo)

## B1 — la regola del banco nei testi — **Risolto** (`7b77bed5`)

**Causa.** Il codice era già giusto dal 29/11 (`bankShouldDraw`: il banco chiama
finché non raggiunge lo sfidante, il pareggio è suo), ma i testi non erano stati
riallineati tutti: `CHANGELOG.md` riga 9 diceva ancora «banco a 7,25»,
`PRESENTAZIONE-PUBGAME.md` riga 197 «pesca fino a 3 e si ferma da 3 e mezzo» e
il commento di testa di `sette-e-mezzo-bonus.component.ts` ripeteva la soglia.
Due regole diverse nei documenti sono un difetto vero: in sala il presentatore
legge una cosa e la TV ne fa un'altra.

**Fix.** La frase unica — «il banco gioca dopo e chiama finché non vi batte, il
pareggio è suo» — è ora in CHANGELOG, DESCRIZIONE-GIOCO, README, PRESENTAZIONE,
PRESENTATORE, MANUALE-TELEFONO, manuale TV (`manual-content.ts`) e demo
(`demo-scripts.ts`). `docs/STATUS-2026-11-28.md` porta in testa il timbro
«documento storico». `docs/PRESENTATORE.md` diceva anche «BLACKJACK nel 2»: ora
dice SETTE E MEZZO, con la regola e il premio del bar.

**Test.** `scripts/checks/regola-banco.mjs` + `scripts/checks/regola-banco.test.mjs`
(4 casi): nessun file vivo contiene `7,25`, «pesca fino a 3» o «si ferma da 3 e
mezzo»; ogni documento che parla al giocatore contiene le due parti della frase
(con l'enfasi Markdown normalizzata); due casi negativi dimostrano che il
controllo si accende davvero su una soglia finta e su un documento senza regola.
Aggiunto a `npm run test:sim`.

**Cosa resta fuori apposta.** `docs/fix/**`, `docs/ROADMAP-SECONDA-SERATA.md`,
`docs/STATUS-2026-11-28.md` e `docs/archive/**` sono registri storici e possono
citare il 7,25: raccontano una tappa superata, non la regola vigente.

## B2 — le alternative al banco, 100 000 mani — **in attesa della scelta**

**Causa della domanda.** La regola vera (banco che gioca dopo, pareggio suo) dà
alla squadra **37,7%** con la strategia migliore: la forbice 42–45% del primo
progetto apparteneva a un banco cieco. Non è un difetto da correggere, è un
numero da accettare o da compensare con una leva esplicita.

**Misura.** `scripts/sim/sette-mezzo-alternative.mjs`, 100 000 mani per riga,
seme 2026, strategia **ricalcolata per ogni regola** (non una strategia comune:
sarebbe un confronto finto).

| Alternativa | Vittorie | Naturali | Squadra sballa | Banco sballa | EV 250/500 | EV 500/1000 |
| --- | --: | --: | --: | --: | --: | --: |
| **A · regola attuale** (pareggio al banco) | **37,7%** | 7,2% | 31,2% | 40,8% | **−43,5** | +68,8 |
| **B · pareggio alla squadra** (il banco deve superare) | 41,7% | 7,6% | 32,7% | 44,8% | −22,3 | +101,1 |
| **C · banco fermo da 5,5** (soglia fissa, anche se non batte) | 42,7% | 7,2% | 29,1% | 39,7% | −18,6 | +106,1 |
| **D · banco fermo da 6** (soglia fissa) | **44,6%** | 7,2% | 27,7% | 43,8% | −9,1 | +120,3 |

Controllo con strategie fisse (vittorie): la scelta conta.

| Alternativa | sta sempre | sta a 3 | sta a 5,5 | migliore |
| --- | --: | --: | --: | --: |
| A · attuale | 35,8% | 37,7% | 34,7% | 37,7% |
| B · pareggio alla squadra | 39,1% | 41,7% | 38,9% | 41,7% |
| C · banco fermo da 5,5 | 42,6% | 42,2% | 36,9% | 42,7% |
| D · banco fermo da 6 | 44,6% | 43,6% | 36,6% | 44,6% |

**Le tre strade, in chiaro.**

1. **Tenere la regola vera e alzare i punti (A con 500/1000).** Probabilità
   invariate, regola onesta, EV da −43,5 a +68,8 punti a mano. La TV e il
   manuale non cambiano di una riga; cambiano `SETTE_E_MEZZO_WIN` e
   `SETTE_E_MEZZO_NATURAL_WIN` (e la perdita resta 250). È la strada che non
   tocca la regola appena approvata.
2. **Pareggio alla squadra (B).** 41,7%, appena sotto la forbice; il banco deve
   superare, quindi la regola diventa «chiama finché non ti supera». Un solo
   test da cambiare (`bankShouldDraw`), ma il pareggio non è più «suo» e va
   riscritta la frase unica in tutti i documenti.
3. **Soglia fissa da 6 (D) — o da 5,5 (C).** 44,6% / 42,7%: dentro la forbice
   senza toccare i punti. Il banco però torna a essere cieco (si ferma anche se
   sta perdendo), cioè esattamente il difetto che il 29/11 era stato tolto. In
   cambio è una regola che il tavolo capisce al volo: «il banco si ferma da 6».

**Raccomandazione dell'AI:** strada 1 (regola vera + punti 500/1000). Se il
committente vuole per forza il 42–45% di vittorie, la meno artificiale è la D
(banco fermo da 6), da dichiarare però come regola fissa, non come «chiama fino
a battervi». **Nessuna delle tre è applicata: serve la scelta del committente.**

## B4 — la rinomina del tavolo e del canale — **Risolto**

**Causa.** Il gioco in serata è il Sette e Mezzo dal 28/11, ma il codice
conservava il nome del Blackjack in tre punti che si toccano: la **cartella**
del tavolo (`features/games/blackjack/`), la **spec E2E** del refresh
(`blackjack-refresh.spec.ts`) e il **protocollo** WebSocket/REST
(`BLACKJACK_STATE`, `BLACKJACK_ACTION`, blob `blackjack-hand`, endpoint
`/blackjack-state`, campo `snapshot.blackjackState`). Non era un difetto
visibile, era un difetto di manutenzione: chi cerca il Sette e Mezzo non lo
trova, e chi trova «blackjack» non sa se è vivo o morto.

**Classificazione dei 41 file che contenevano «blackjack»** (misurati su
`add876d2`, prima della rinomina; i 29 del v4 erano un sottoinsieme senza
backend e script).

| Classe | File | Azione |
| --- | --- | --- |
| **Canale / protocollo** | `backend/config/WebSocketConfig.java` | whitelist → `SETTE_MEZZO_ACTION` / `SETTE_MEZZO_STATE` |
| | `backend/reliability/GameStateService.java` | blob `sette-mezzo-hand`, `save/setteMezzo/forgetSetteMezzoState`, campo `setteMezzoState` |
| | `backend/reliability/ReliabilityController.java` | endpoint `/sette-mezzo-state`, campo `setteMezzoState` |
| | `backend/test/.../ReliabilityIntegrationTest.java` | endpoint, campo e nomi dei test allineati |
| | `frontend/shared/enums/ws-action.ts` | chiavi e valori `SETTE_MEZZO_*` |
| | `frontend/core/services/reliability.service.ts` | `saveSetteMezzoState`, URL `/sette-mezzo-state` |
| | `frontend/shared/models/game-mode-type.ts` | `onSetteMezzoState` |
| | `frontend/shared/testing/test-doubles.ts` | `setteMezzoStates`, `saveSetteMezzoState` |
| | `frontend/features/remote/remote.component.{ts,html,spec.ts}` | `setteMezzoState/Stand/Act/Key`, `applySetteMezzoState` |
| | `frontend/features/bonus/sette-e-mezzo/*.{ts,spec.ts}` | emette `SETTE_MEZZO_STATE`, ascolta `SETTE_MEZZO_ACTION` |
| | `frontend/features/tv/game.component.{ts,spec.ts}` | `setteMezzoState`, checkpoint, guardie |
| | `e2e/sette-mezzo-refresh.spec.ts` | legge `snapshot.setteMezzoState` |
| | `e2e/sette-mezzo.spec.ts` | legge `setteMezzoState` dal componente |
| | `scripts/sim/{full-match,tv-pilot}.mjs` | scalette e nomi allineati |
| **Nome di file / cartella** | `frontend/features/games/blackjack/blackjack.component.ts` | → `features/games/sette-e-mezzo-tavolo/sette-e-mezzo-tavolo.component.ts`, classe `SetteEMezzoTavolo` |
| | `frontend/.../blackjack.component.spec.ts` | → `sette-e-mezzo-tavolo.component.spec.ts` |
| | `frontend/.../blackjack-rules.ts` + `.spec.ts` | **cancellati**: regole del 21 senza chiamanti (il tavolo usa `sette-e-mezzo-rules`) |
| | `e2e/blackjack-refresh.spec.ts` | → `e2e/sette-mezzo-refresh.spec.ts` |
| | `public/assets/audio/loop/gioco-blackjack.m4a` | → `gioco-sette-e-mezzo.m4a` (`bed-loops.ts` e `generate-loops.mjs` allineati) |
| | `docs/stickers/quizzone-blackjack.svg` | → `quizzone-sette-mezzo.svg` (vedi B5) |
| **Testo / etichetta** | `public/assets/audio/FONTI.txt` | «Sette e Mezzo — Jazz lento» |
| | `public/assets/demos/README.md` | «Sette e Mezzo» fra i cinque bonus |
| | `frontend/core/services/bed-loops.ts` | etichetta `Sette e Mezzo` |
| | `frontend/features/tv/demo-scripts.ts` | premio di Sette e Mezzo e Cavallo |
| | `frontend/features/tv/round-recap/round-recap-model.ts` | riga della tabella riepiloghi |
| | `frontend/features/bonus/bonus-entrance/*.ts` | commento dell'ingresso |
| | `frontend/core/services/round-manager.service.ts` | elenco dei cinque bonus |
| | `frontend/features/games/sette-e-mezzo/neapolitan-deck.ts` | commento del mazzo |
| | `frontend/features/games/sette-e-mezzo/sette-e-mezzo-format.spec.ts` | import del tavolo rinominato |
| | `frontend/shared/manual/timings-consistency.spec.ts` | via la voce morta `BLACKJACK: [15]` |
| | `backend/test/.../AllGamesStartupTest.java` | commento |
| | `scripts/checks/azzardo-shot.mjs` | slot bonus `SETTE_E_MEZZO` al posto di un tipo inesistente |
| | `scripts/sim/reports/build-{16p,game129,game161}-report.mjs` | commento «il round a 21» |
| | `scripts/stickers/{sticker.json,build.mjs}` | slug, titolo e logo (vedi B5) |

**Rinomina.** `git mv` della cartella e dei file; protocollo allineato in 39
file con una sostituzione ordinata (gli identificatori lunghi prima, così
`saveBlackjackState` non diventa `saveSetteMezzoState` a metà). Le regole del 21
(`blackjack-rules.ts`) sono state **cancellate**: non avevano chiamanti, il
tavolo importa `sette-e-mezzo-rules.ts`.

**Test.** `scripts/checks/protocollo-sette-mezzo.test.mjs` (3 casi): enum del
frontend, whitelist del server, endpoint e blob del checkpoint, produttore
(bonus) e consumatore (telefono, TV) devono dire tutti `SETTE_MEZZO_*`. In più
`sette-e-mezzo-bonus.component.spec.ts` → «parla SETTE_MEZZO_STATE in uscita e
ascolta SETTE_MEZZO_ACTION in entrata»: il frame viene prodotto e applicato
davvero. `git grep -i blackjack -- apps e2e scripts` = **0**.

**Verifiche eseguite.** `ng build` verde (solo gli avvisi preesistenti su
`qrcode`/`matter-js`); suite frontend **948 passati, 2 saltati** (85 file);
mirati: tavolo 3, formato 18, bonus 8, remote+game 312. **Backend non
compilato**: su questa macchina non c'è un JDK (`scripts/mvn.mjs` → «Nessun JDK
trovato»), quindi la rinomina Java è verificata a lettura e dal test di
protocollo, non da `mvn test`. Va rilanciata appena c'è il JDK.

**Compatibilità.** TV, telefono e server si aggiornano insieme (stessa build):
non esiste un client vecchio da servire. Il test di protocollo è la garanzia
che i tre lati non divergano; un nome sbagliato in `WebSocketConfig` farebbe
scartare i frame senza errore visibile.

## B5 — lo sticker del Sette e Mezzo — **Risolto**

**Causa.** `docs/stickers/quizzone-blackjack.svg` era uno sticker **logo**:
disegnava due carte ma il testo esisteva solo nel `<title>`/`<desc>`, quindi su
carta non c'era nessuna scritta «Blackjack» da correggere — e nessuna scritta
«7 E MEZZO» da leggere. Il file e lo slug erano rimasti al gioco vecchio.

**Fix (secondo giro, su indicazione del committente).** Lo sticker deve essere
**tondo come gli altri giochi**, non un badge con le scritte. Slug
`quizzone-sette-mezzo`, titolo `7 E MEZZO`, formato `logo`: dentro il cerchio
Premium Gold ci sono **due carte napoletane vere del progetto** — il **7 di
denari dietro** e **la matta (Re di denari) davanti**, ruotate di −14° e +9°.
L'arte non è ridisegnata: `build.mjs` legge l'`<svg>` interno di
`apps/frontend/public/assets/carte-napoletane/colori/{denari-07,denari-re}.svg`
e lo incastra nella cornice cream/oro/contorno d'inchiostro dello sticker, così
resta vettoriale (SVG 554 KB, PNG 300 dpi 187 KB). Il pittogramma `blackjack`
di `build.mjs` diventa `setteMezzo`. Rimossi SVG/PNG vecchi, rigenerati SVG,
PNG 300 dpi e i quattro PDF (fogli 90×42, 180×84, loghi, pack completo: 5,0
MB). Resta dentro la **tappa 2** già approvata: nessuno sticker nuovo.

**Test.** `node scripts/stickers/build.mjs --tappa 2` → 33 SVG e 33 PNG
scritti, quattro PDF rigenerati, nessun errore. Controllo visivo sul PNG: due
carte leggibili, la matta davanti.
---

# Giro del 30/11 — blocco C (Musica)

## C — la struttura è misurata su 236 brani — **Verificata; resta una scelta**

**Causa della voce «non dimostrata».** Il codice c'era (`MusicRoundService`), ma
il registro non aveva mai misurato la banca: quante bande per tema, quanti
artisti, quanti round completi senza ripetere un brano. Senza quei numeri un
tema «scarso» si scopre in sala.

**Misura.** `scripts/checks/musica-temi.mjs` legge
`apps/backend/src/main/resources/questions/music-themes.json` con le stesse
regole del servizio (10 temi, mix 2 hit + 2 medi + 1 difficile, artisti
distinti, chiave brano = artista+titolo normalizzati) e simula tre serate da
4 round.

| Tema | Brani | hit | medio | difficile | artisti | max/artista | round pieni | serate |
| --- | --: | --: | --: | --: | --: | --: | --: | --: |
| Anni '70-'80 | 57 | 26 | 25 | 6 | 38 | 5 | 6 | 6 |
| Anni '90-2000 | 73 | 31 | 34 | 8 | 50 | 5 | 8 | 8 |
| Anni 2010-oggi | 100 | 37 | 50 | 13 | 75 | 5 | 13 | 13 |
| Colonne sonore | 18 | 8 | 8 | **2** | 17 | 2 | 2 | 2 |
| Dance & disco | 25 | 9 | 12 | 4 | 22 | 4 | 4 | 4 |
| Italiano | 66 | 14 | 40 | 12 | 25 | 5 | 7 | 12 |
| Latino & tormentoni | 20 | 10 | 9 | **1** | 17 | 2 | **1** | **1** |
| Pop | 45 | 27 | 17 | **1** | 25 | 5 | **1** | **1** |
| Rap & trap | 17 | 7 | 8 | **2** | 16 | 2 | 2 | 2 |
| Rock | 45 | 21 | 16 | 8 | 26 | 5 | 8 | 8 |

«Round pieni» = round completi senza riusare un brano (limite delle bande).
«Serate» = quante serate di fila lo stesso tema regge senza ripetere un
difficile (una serata usa un tema una volta sola).

**Le tre serate simulate** (seme 2026, 4 temi diversi per serata):

| Serata | Temi | Esito |
| --- | --- | --- |
| 1 | Latino, Pop, Colonne sonore, Rap | ok: 4 round, 5 brani ciascuno, 5 artisti, nessun brano doppio |
| 2 | Anni '70-'80, Pop, Rock, Anni '90-2000 | ok |
| 3 | Anni '90-2000, Rock, Italiano, Latino | ok |

Il test fissa anche i casi negativi: ogni tema deve reggere almeno un round
completo, e la serata non deve ripetere tema o brano. **La serata regge; è la
ripetizione fra serate che scopre i temi corti.**

**I 6 brani senza epoca — non è un buco.** Sono tutti anteriori al 1970 (5
Beatles/Rolling Stones in Rock, Morricone in Colonne sonore). Le tre epoche
partono dai '70, e l'audit (`audit-banche.mjs`, righe 703-725) **pretende**
`era` vuota per un brano fuori dalle tre ere. Restano disponibili nei temi
famiglia. Nessun dato da correggere: andava scritto il perché.

**Pop e Latino: la proposta.** Con un solo difficile non reggono più di una
serata su tre; Colonne e Rap, con due, ne reggono due. Tre strade:

1. **Pescare il difficile da fuori tema (consigliata, solo codice).** Hit e
   medi restano nel tema; se il tema non ha un difficile fresco, la quinta
   manca arriva dalla banca intera (esclusi karaoke e brani già usati). Nessun
   file nuovo, nessuna modifica alla struttura 4×5. Costo: una manca su cinque
   può essere fuori tema.
2. **Aggiungere brani.** Servono +2 difficili a Pop, +2 a Latino, +1 a Colonne,
   +1 a Rap per arrivare a tre serate. Ma i file audio non sono versionati:
   servono i media e i diritti, non è un commit di codice.
3. **Accettare la ripetizione fra serate** per i temi corti e dichiararlo.

**N-07 separato come chiesto.**
- **N-07a — il telefono lasciava la manca allo snapshot: Fatto** (`00207c15`,
  fix `fix(remote)` documentato sopra).
- **N-07b — tick infinito: APERTO, nessuna causa.** Non ha una riproduzione:
  resta aperto finché non si sente di nuovo in sala o non si riproduce con
  `?audiodebug=1` campionando le sorgenti ogni 5 s. Non è stato toccato.

**Verifiche.**
- `scripts/checks/musica-temi.test.mjs` — **5/5 verdi** (banca, temi, mix,
  artisti, tre serate).
- `node scripts/audit-banche.mjs --ci` → **verde**, incollato:
  `Musica (music-themes.json): 236 brani, 147 artisti, doppioni: 0 campi
  mancanti: 0 problemi: 0` · `CI banche: doppioni 0, segnalazioni 0, campi
  mancanti 0` · `Audit banche: OK`.
- `npm run check:karaoke` → **rosso per file mancanti, non per il codice**:
  `lyrics-bonus-it.json: ENOENT` e 64 clip `/media/music/*.m4a` assenti (i media
  non sono versionati). `solo 0 canzoni hanno testi completi (servono 5)`.
  Exit code 1. Va rilanciato sulla macchina con i media.
- **Stato su server dopo refresh:** coperto da
  `MusicRoundTest.loStatoDellaPartitaSopravviveAlRiavvio` (backend) e dal blob
  `music-round`; **non eseguito qui** (vedi sotto).
- **E2E a 4 round: bloccato.** `e2e/musica-5-manche.spec.ts` copre **un round**
  (5 manche, TV + 3 telefoni). Portarlo a 4 round richiede backend e `ng serve`:
  su questa macchina **non c'è un JDK** (`java: command not found`,
  `scripts/mvn.mjs` → «Nessun JDK trovato»), quindi nessun test Playwright può
  girare. Non ho scritto uno spec nuovo che non posso eseguire: resta il primo
  lavoro del prossimo giro con il JDK installato.
---

# Giro del 30/11 — blocco E (versione, documenti, pulizia)

## E — una versione, documenti che non puntano al vuoto — **Fatto**

**Causa.** La versione era scritta a mano in sei posti e ne bastava uno
dimenticato perché la build dicesse 3.1.1 e il manuale 3.2.0. Ne ho trovato uno
vero: `deploy/docker-compose.service.yml` aveva `PUBGAME_TAG:-3.1.1` come
default, quindi il compose di servizio avrebbe tirato su l'immagine vecchia
anche dopo il bump. I documenti, intanto, si erano accumulati: dieci rapporti
delle prime prove restavano in `docs/` come se fossero vivi, la presentazione si
chiamava ancora `PRESENTAZIONE-PUBGAME.md` e uno screenshot di lavoro stava in
radice.

**Cosa c'è ora.**
- **`VERSION` è la fonte unica.** `scripts/versione.mjs` la propaga a:
  `package.json`, `apps/frontend/package.json`, `apps/backend/pom.xml`,
  `deploy/docker-compose.service.yml`, `README.md` (frase e `PUBGAME_TAG`),
  `DESCRIZIONE-GIOCO.md`, `PRESENTAZIONE-QUIZZONE.md`, `docs/SETUP-LOCALE.md`.
  `--check` non scrive ed esce 1 se uno resta indietro. Il pom cambia solo la
  versione del progetto, non il parent Spring (4.2.0): c'è un test apposta.
- **Versione 3.2.0 applicata** (proposta, **nessun tag**): 8 file allineati.
- **CHANGELOG**: due sezioni nuove, 29 e 30 novembre, con le voci del backlog e
  i numeri veri (37,7% del banco, 948 test frontend, 236 brani).
- **Pulizia verificata prima di cancellare.** Rimossi dieci documenti superati:
  `FIX-PRE-SERATA.md`, `REPORT-GIRO-HTML-TV-MOBILE-2026-11-23.md`,
  `REPORT-PARTITA-FRONTEND-2026-11-24.md`, `REPORT-SERATA-40-8-2026-11-23.md`,
  `PULIZIA-REPORT.md`, `STRESS-REPORT.md`,
  `PROVA-DEVICE-F02-F01-F13-F12.md`, `SETUP-SERATA-OGGI.md`,
  `ROADMAP-POST-PRIMA-SERATA.md`, `BRAINSTORMING.md`. Prima ho controllato ogni
  riferimento vivo: README, DESCRIZIONE, PRESENTATORE e AVVIO ora puntano a
  `ROADMAP-SECONDA-SERATA.md`, `SETUP-LOCALE.md` §6 e `PRESENTAZIONE-QUIZZONE.md`.
  La checklist di `SETUP-SERATA-OGGI` era già nella prova dei dieci minuti di
  `SETUP-LOCALE` §6: nessuna informazione persa.
- **Presentazione rinominata** `PRESENTAZIONE-QUIZZONE.md` e aggiornata: titolo,
  bonus dell'atto 2 (Sette e Mezzo), nessun «Blackjack» nei testi vivi.
- **Screenshot fuori dalla radice**: `screenshot-sette-table-2.png` →
  `docs/screenshots/readme/bonus-sette-mezzo-tv-720p.png` (le due immagini del
  README ora puntano lì). `.gitignore` copre `/screenshot-*.png`.
- **`check:docs`** (`scripts/checks/docs.mjs`): link relativi rotti, loop audio
  citati ma assenti (il caso vero: `gioco-blackjack.m4a` citato dopo la rinomina
  in `gioco-sette-e-mezzo.m4a`), parole vietate nei documenti che leggono
  presentatore e squadre (Blackjack, PubGame, 7,25) e versione in testa a ogni
  documento vivo. 29 documenti controllati.
- **Versione in testa** a 29 documenti vivi (`> **Versione di gioco 3.2.0 — 30
  novembre 2026.**`), con l'eccezione del README che la dichiara nella frase di
  apertura.
- **Rinomina tecnica: solo il piano**, in `docs/RENAME-TECNICO.md`. Nulla è
  stato rinominato: volume, file H2 e `PUBGAME_TAG` toccano i dati e il server,
  e vanno cambiati con una finestra e un backup.

**Verifiche.**
- `node scripts/versione.mjs --check` → `VERSIONE — ok: 3.2.0 in 8 file`.
- `node scripts/checks/docs.mjs` → `DOCS — ok: 29 documenti vivi, nessun link
  rotto, nessuna parola vietata`.
- `node --test scripts/checks/versione.test.mjs scripts/checks/docs.test.mjs` →
  **8/8 verdi** (4 + 4), insieme a `musica-temi` fanno 12/12.
- Nessun test UI nuovo: la modifica è a documenti e script, e i test Playwright
  restano bloccati dal JDK mancante (vedi blocco C).
---

# Giro del 30/11 — blocco F (N-17 → N-55)

## F — lo stato di ogni voce, misurato sul codice di oggi

**Perché nessuna è chiusa.** La regola del backlog è esplicita: una voce è
«Fatta» solo quando passa il test Playwright che guida la TV e i telefoni a
4/8/10/14/20 squadre. Su questa macchina **non c'è un JDK** (`java: command not
found`, `scripts/mvn.mjs` → «Nessun JDK trovato»), quindi il backend non parte e
nessun test Playwright può girare. Ho scritto lo stato attuale di ognuna
leggendo il codice e i dati veri; il commit con il test UI resta il primo lavoro
del giro con il JDK.

| Voce | Stato attuale (misurato) | Cosa chiede il backlog | Blocco |
| --- | --- | --- | --- |
| **N-17** | `SCORING_RULES.QUIZ`: **3 manche da 15 s**, round ±1000, «fino a +1000 in 3 manches» | **4 manche da 60 s reali**, ±1000/round, manuale e `scoring-rules.ts` allineati | serve UI (4/8/14/20) |
| **N-18** | Respiro fra manche e barra del tempo: non c'è una pausa dichiarata fra le manche del Quiz | respiro fra manche + barra del tempo visibile | serve UI |
| **N-20** | `IMAGE_BLUR_MANCHE_CATEGORIES` = 3 ambiti larghi (Storia/Arte/Scienza/Letteratura · Musica · Sport/Cinema/TV/Spettacolo) | **un solo ambito primario per persona**, manche 1 solo ambito 1, audit Wikidata | serve banca + UI |
| **N-21** | **3 manche** 333/333/334, round ±1000 | **4 manche ±500** (arte-lett-storia-scienza · musica · cinema-TV-spettacolo-attualità · sport-motori), round ±2000, ≥60 per ambito | serve banca + UI |
| **N-22** | Indizi: banche `celebrities.json`, campi non verificati qui | indizi di vita/carriera, non la data di nascita | serve banca + UI |
| **N-23** | `TIMELINE_POSITION_POINTS` ha **8 posti fissi**: ogni round 8 eventi | **4/6/8 opzioni** negli atti 2/4/5 | **Fatto** (`f8ca59ec`, `9f733d2b`): B5 sposta Timeline agli atti 2/4/5; il backend sceglie 4/6/8 dall'atto, con tre tabelle punti lette da TV, manuale e demo |
| **N-24** | Opzioni che a volte non escono: nessuna riproduzione | riprodurre e correggere | **Fatto** (`02e48d04`): due regressioni in `remote.component` (START vuoto e snapshot senza items); `SHOW_QUESTION` precarica, il payload vuoto conserva le carte dello stesso round. Playwright 1/1 con 3 telefoni e refresh |
| **N-25** | Riepilogo di gioco: componente unico (N-11) già fatto | uniformare i riepiloghi mancanti | **Fatto** (`6283eb97`, `e59e614`): Timeline chiude dopo il reveal, con tetto di 4 s; i delta non sono zero |
| **N-26** | `WHEEL_OF_FORTUNE`: un bersaglio, ±1000 × tempo, **2 round** in scaletta | **2 manche per round, 2 proverbi, ±500 a manche** (round ±1000) | serve UI + banca proverbi |
| **N-27** | Bersaglio rivelato prima in TV: non c'è un ordine garantito ≤100 ms | bersaglio prima in TV, poi telefoni | serve UI |
| **N-28** | Riepiloghi: vedi N-25 | riepilogo del round | **Fatto** (`e9aa6aac`): reveal dal peggiore, pagine da 7 oltre 10 squadre, 3 s |
| **N-29** | Bomba: `BOMBA_PEAK = −500` con 4 bombe, passo −380/−250/−130 | banca più difficile e crescente | **Fatto** (`65f954ed`, `fda29d69`): banca a fasce 23/19/18, 20 correzioni, 61° caso e due round |
| **N-30** | Scoppio con suono a tutto schermo: F-22 riaperta, nessun suono dedicato nel codice | scoppio con suono | serve UI |
| **N-31** | Nessun malus con sole bombe: `BOMBA` scala sempre il malus, anche se restano solo bombe | nessun malus se restano solo bombe | serve UI |
| **N-32** | Riepiloghi: vedi N-25 | riepilogo del round | **Fatto** (`659a2b61`): Bomba sul percorso condiviso, 20 squadre |
| **N-33** | Entrata migliore / schermata bianca: nessuna misura | niente schermata bianca, entrata più bella | serve UI |
| **N-34** | Ruota: pescaggio senza storico fra round e fra serate | zero ripetizioni di bandiere/proverbi nella serata | serve banca + UI |
| **N-35** | Classifica dettagliata: `DETAILED_LEADERBOARD_ROUNDS` a fine atto; F-31 riaperta | peggiore→migliore con suspense a pagine | **Fatto** (`933af052`): è la dettagliata N-15, F-31 è il riepilogo Speed Rush |
| **N-36** | `BONUS_CAVALLO`: 8 domande flash, una categoria votata, nessun punto | 2 storia, 2 geografia, 2 musica, 2 celebrità | **Fatto lato Azzardo**: il dettaglio del 27/11 è sotto Azzardo; 8 manche × 2 per 4 categorie, banche a tre livelli. Il Cavallo resta senza punti |
| **N-37** | Azzardo: le fiches si vedono in TV | niente fiches scelte in TV | **Fatto** (`28135ac7`): test componente; nessuna pila o totale in BET, reveal invariato |
| **N-38** | Azzardo: 10 fiches da 20, +20×quota, tetti +500/−250 a manche | **puntare tutte le fiches**, coperte ×1,0/0,75/0,5/0,25, contatore sul telefono | **Fatto** (`09bba5da`): dieci fiches per manche senza accumulo, contatore e copertura; regole 14/14, mode 16/16, remote 162/162, backend 14/14, sim 5/5; 10 000 puntate: all-in −19,6, 2+2+3+3 e uniforme −112,5 |
| **N-39** | Descrizione Azzardo: una riga nella tabella punti | descrizione approfondita | **Fatto** (`428b5c03`): manuale e demo con fiches, copertura, punti e penalità; test 6/6 + 6/6 |
| **N-40** | Riepiloghi: vedi N-25 | riepilogo del round | **Fatto** (`659a2b61`): Azzardo sul percorso condiviso, 20 squadre |
| **N-41** | `ULTIMA_SPIAGGIA`: sbagliata −50/−100/−150/−200/−250, **mancata −metà** | penalità = premio, **mancata = −livello intero** | serve UI |
| **N-42** | Un round su 5 non giocato: nessuna causa trovata; la scaletta ha 5 Quiz (atti 1-5) | trovare la causa (round saltato, bonus nello stesso slot, pescaggio fallito) | serve UI (log di sala) |
| **N-43** | Qualche telefono non riesce a rispondere con 6+ telefoni: nessuna riproduzione | riprodurre e correggere | serve UI 6+ telefoni |
| **N-44** | Riepiloghi: vedi N-25 | riepilogo del round | **Fatto** (`659a2b61`): Ultima spiaggia sul percorso condiviso, 20 squadre |
| **N-45** | Biglie: entrata e corsa in alto oltre le prime 6 | entrata più lunga, corsa in alto | **Fatto** (`8d50ef6f`): intro 8 s, nomi su tutte le biglie, 22/22 |
| **N-46** | «Riconnessione» a flash e caricamento lungo fra domande: nessuna misura | togliere il flash, accorciare l'attesa | serve UI |
| **N-47** | Salti Biglie: nessuna proporzionalità alla posizione | salti proporzionali, sim 10 000 partite | **Fatto** (`c7980a6a`): F=5/B=6, `arena-motion`, sim 10 000, 14/14 |
| **N-48** | `ARENA`: ±10 a risposta **più piazzamento 1000/500/−300** | **solo ±10**, via il piazzamento, punteggio finale chiaro al 40° | **Fatto** (`b9b0e94c`): overlay finale, 5/5 a 4/8/10/14/20, `game.component` 162/162 |
| **N-49** | Casino: 5 manche + numero secco; il giro usava il tick di classifica | suono pallina che gira e posa | **Fatto** (`07cce6d7`): `rouletteTicks` negli ultimi 8 s + `rouletteLanding`; Playwright 1/1 |
| **N-50** | Sette e Mezzo: **coperto dal §1** del v3 e dai giri B1–B5 | — | — |
| **N-51** | Cavallo: `Phase.INTRO` senza scena, 2,5 s e poi voto | attesa e ingresso dedicati | **Fatto** (`0022cc26`, `97962e2f`): intro 4 s, 24/24, N-04 E2E 1/1 |
| **N-52** | Selfie dei tavoli e poster: non esistono | selfie e poster | feature |
| **N-53** | Demo: si ferma alla demo del Quiz | refactoring completo | feature |
| **N-54** | Temi Gold/Black/K-pop: non esistono | tre temi | feature |
| **N-55** | Gadget post-serata: nessuno; il diploma stampabile non c'è | solo diploma/pergamena stampabile | feature |

**Cosa manca per chiudere, in ordine.** Installare un JDK (17+), poi:
1. `npm run test:backend` e `npm run dev` per avere backend + frontend.
2. `npx playwright test` sulla suite piena (30 test, 8 file) e riportare
   l'esito: è anche la prova che i flake di `ingressi` e `tv-telefoni` (N-03)
   sono chiusi da `df268e98`.
3. Le voci una per una, cominciando da Quiz (N-17, N-41, N-48: sono le tre che
   si toccano nei punteggi) e poi Indovina chi.
4. D2 (Timeline) è chiusa: B5, N-23 e N-24 sono fatti e verificati.

---

# Giro del 30/11 (seconda parte) — JDK e prima suite Playwright

**JDK.** Temurin 25.0.5.1 scompattato in `.tools/` (già in `.gitignore`):
`scripts/java-home.mjs` lo trova da solo per Maven, `npm run dev` e Playwright,
senza toccare `JAVA_HOME` o il PATH della macchina. Aggiunta la nota in
`docs/SETUP-LOCALE.md` §4.

**Backend.** `node scripts/mvn.mjs test` → **BUILD SUCCESS**, 53 classi di test,
0 fallimenti. Compila con `release 25`.

**Due difetti veri trovati appena i test hanno potuto girare.**
1. `e2e/sette-mezzo-refresh.spec.ts` **non compilava**: la rinomina B4 aveva
   trasformato una variabile in `sette-e-mezzo`, che non è un identificatore.
   Playwright fermava l'intera suite prima di un solo test. Fix `e738d00f`.
2. `ImageBlurManchePayloadTest` era **flaky e in rete**: pretendeva una foto per
   ogni manche e chiamava Wikipedia/TMDB a ogni payload; quando la persona
   estratta non aveva una voce con immagine diventava rosso (visto 1 volta su
   4). Il codice prevede il segnaposto (`imageFallback`, misure 0×0): ora le due
   strade sono simulate e verificate. Fix `ba83741e`.

**Suite Playwright intera** (`npx playwright test`, 30 test, 1 worker):
**25 ok, 4 rossi, 2 non eseguiti** (le prove `serial` si fermano al primo rosso
del gruppo).
- `ingressi › N-10: Musica isolata` — **N-10b misurato**: `long=3`, massimo
  **384 ms**, `frame=400ms/5` (5 frame oltre 50 ms). È il primo dato utile per
  il blocco D.
- `liste-squadre › 14 squadre` — rosso dopo 14,5 minuti di lobby.
- `sette-mezzo › M-01/M-02` — rosso dopo 10 minuti.
- `tv-telefoni › N-03 Indovina chi` — rosso dopo 2,9 minuti.
I dettagli dei quattro rossi vanno letti nel run completo: il processo stava
ancora chiudendo i server quando il giro è stato interrotto.

## D — N-10b, prima causa: il contesto audio creato senza brano

**Causa trovata.** `Song.ngOnInit` armava `setTimeout(100 ms)` che chiamava
`AudioEngine.context()` → `ensure()`: crea il contesto, il master e il
**riverbero di stanza** (coda 1,25 s). Il task lungo cadeva a **106 ms** dal
reset, cioè sul timer, anche nella scena isolata dove non c'è nulla da suonare.

**Fix.** Il contesto si prepara solo se `displayData.previewUrl` esiste (o al
primo gesto, che è anche quello che sblocca l'audio). Test unitario in
`song.component.spec.ts` («N-10b: senza brano non crea il contesto audio
all'ingresso», 10/10 verdi nel file).

**Misure (stessa macchina, CPU 4×, 1280×720).**

| Condizione | long task | massimo | frame > 50 ms |
| --- | --: | --: | --: |
| Prima, isolata | 2 | 179 ms | 8 |
| Prima, suite piena | 3 | 384 ms | 5 |
| Dopo, isolata | 4 | 305 ms | 11 |

**Conclusione onesta: il numero non scende.** La varianza fra run è più grande
dell'effetto e il costo dominante non è l'audio: il task cade sul **primo render
della scena** (`@if (showQuestion())` monta `app-song`), e nella stessa suite
piena tutte le scene hanno task simili — Timeline 346 ms, Ultima spiaggia
570 ms, Speed Rush 214 ms, Cavallo 200 ms — anche se solo la Musica isolata ha
l'asserzione `framesOver50 === 0`. Non è un difetto della Musica: è il costo di
primo render a CPU 4× in build di sviluppo. Servono strade strutturali (scene
preparate prima del reveal, budget misurato su build di produzione, o un lavoro
scena per scena sul primo render), non una micro-ottimizzazione.

---

# Giro del 30/11 (terzo) — §C: i rossi della prima suite

## C1 — «14 squadre»: il rosso era la misura, non la lobby — **Risolto nello spec**

**Causa, misurata.** La lobby a 14 squadre **si completa** e il layout è corretto:
una griglia a due colonne con sette righe da 40 px, nessuna sovrapposizione. La
prova sta in due misure separate:

1. **Sonda statica sul DOM vero** (`/tv` con 14 e 20 nomi nel segnale
   `presencePlayers`, animazioni ferme, 1280×720): a 14 le righe stanno a
   346, 392, 438, 484, 530, 576, 621 e il riquadro finisce a 661; a 20 le righe
   arrivano a 730. **Zero coppie sovrapposte in entrambe le dimensioni.**
2. **Corsa vera con 14 telefoni** dopo il fix dello spec: lobby completa in
   24 s, classifica in 40 s, **verde in 42,9 s**. La corsa da 8 squadre è verde
   in 35,0 s. Le due insieme: **2 passati in 2,1 minuti**.

**Il meccanismo che spiega «sovrapposte (2/9)».** (Coerente con i log di
quella corsa — `ws proxy … ECONNRESET` e 14,5 minuti sotto carico — ma il
tracciato delle presenze non è stato salvato: questa parte è dedotta dal modo
della rottura, non da un dump.) Lo spec leggeva le scatole una
per volta con `locator.boundingBox()`, che risolve il locator a ogni chiamata.
La lobby è centrata verticalmente: se una squadra rientra (una riconnessione,
`ws proxy … ECONNRESET`) fra la lettura della riga 2 e quella della riga 9,
tutta la lista si sposta di una riga — 46 px — e le due scatole vengono da due
layout diversi. Con 14,5 minuti di lobby sotto carico (21 Chromium, swap pieno)
le riconnessioni sono la norma, non l'eccezione. Il conteggio era già arrivato a
14: la lobby si era completata, era la *fotografia* a essere presa a pezzi.

**Fix.** `test(e2e)` in `liste-squadre.spec.ts`: una sola `page.evaluate` legge
in un unico frame il riquadro, tutte le scatole e i nomi (`readLobby`), e
`stableLobby` aspetta che numero di righe e nomi restino identici per due
letture consecutive prima di confrontare. Niente asserzioni allentate: il
controllo «nessuna riga esce» e «nessuna coppia si sovrappone» è lo stesso, ma
adesso misura una lobby ferma.

**Cosa resta da guardare (non corretto, serve una scelta di design).** A 20
squadre, a 720p, il riquadro della lobby arriva a 730 px su una scena che ne ha
720 e `.lobby` ha `overflow: hidden`: l'ultima riga è **ritagliata**. Il test non
lo vede perché confronta le righe con `.lobby-teams`, non con la scena. Non è il
rosso dei 14 e non l'ho toccato (niente fix collaterali): va deciso se a 20
squadre la lista passa a tre colonne, si stringe, o la lobby scorre.

## N-10b — il primo render della Musica esce dall'ingresso — **Risolto, misura verde**

**Profilo (Chrome Performance, CPU 4×, 1280×720, scena isolata).** Traccia
`devtools.timeline` + profilo CPU con un `performance.mark` sul mount:

| Voce, primi 1,5 s dopo il mount | Prima |
| --- | --: |
| `UpdateLayoutTree` | **598 ms** in 245 ricalcoli, max 16 ms |
| `Layout` | 34–54 ms in 3 passate, max 33 ms a +40 ms |
| `Script` (Performance metrics) | 145 ms |
| Task del mount | 55 ms, con il layout da 33 ms dentro |
| Frame oltre 50 ms (suite del 30/11) | **5**, massimo **384 ms** |

Il profilo dice una cosa sola: il costo non è Angular né l'audio (già tolto da
`91270cc5`), è **il primo layout della scena dentro il fotogramma del reveal** —
una passata da 33 ms reali che a CPU 4× diventa il frame da centinaia di ms.
Il resto (245 ricalcoli di stile sparsi, ~2 ms ciascuno) è rumore di fondo che
non rompe il budget da solo.

**Fix.** La scena non nasce più con `showQuestion`: `sceneMounted` è vero appena
il mode Musica è completo (durante il rullo categorie, ~4 s prima), e il
portello `.scene-gate` la tiene a `opacity: 0` con `pointer-events: none`
finché `showQuestion` non passa a true. Al reveal cambia solo l'opacità: stile e
layout sono già fatti. `aria-hidden` copre la scena spenta.

**Cosa ho provato e scartato.** Ho messo il misuratore di fps fuori dalla zona
di Angular (sembrava la causa dei ~60 ricalcoli al secondo) e ho rimisurato:
**il test resta verde anche senza quella modifica** (`frame=17ms/0`). Non era
quella la causa dell'ingresso, quindi la modifica è stata tolta: resta solo il
pre-mount, con la sua prova.

**Misura dopo (stesso test, stessa macchina).**

| Condizione | Frame > 50 ms | Massimo | Layout | CLS |
| --- | --: | --: | --: | --: |
| Prima (suite 30/11) | 5 | 384 ms | 3 passate, 54 ms | 0 |
| Dopo il pre-mount | **0** | **17 ms** | 2 passate, 1,4 ms | 0 |

`ingressi › N-10: Musica isolata`: **1 passato in 1,0 minuto**,
`cls=0 shift=0 long=0 max=0ms frame=17ms/0`. L'asserzione
`expect(metrics.framesOver50).toBe(0)` è intatta: non è stata tolta né allargata.

**Cosa resta.** I ~60 ricalcoli di stile al secondo ci sono ancora (non sono
il collo di bottiglia dell'ingresso e non fanno superare i 50 ms). Il costo del
primo render non è sparito: è stato spostato durante il rullo, dove la scena è
invisibile. In sala il rullo gira sul compositore, quindi il colpo da ~80 ms
reali (a CPU 1×) può al massimo produrre un singolo frame lungo *prima* del
reveal, non sul reveal. Se anche quello dà fastidio, la strada è alleggerire il
template della scena (registro, striscia fasi), non il portello.

## E — la versione arriva anche a lock, Dockerfile e avvio 8090 — **Risolto**

**Causa.** `check:versione` copriva otto file, ma la versione era copiata a mano
in altri tre che nessun controllo guardava, e `version.spec.ts` (il test
frontend) li leggeva:

1. **`package-lock.json`** — radice, workspace `""` e `apps/frontend` erano
   fermi a **3.1.1** mentre `VERSION` diceva 3.2.0: il test rosso appena la
   catena `npm test` include i controlli;
2. **`Dockerfile`** — l'esempio di build diceva `pubgame:3.1.1`, quindi chi
   copiava quel comando costruiva il tag vecchio;
3. **`apps/backend/start-8090.cmd`** — lanciava `pub_game_BE-3.1.1.jar`, un
   file che dopo il bump non esiste più: il comando partiva e non trovava il
   jar.

In più lo stesso `version.spec.ts` leggeva ancora
`PRESENTAZIONE-PUBGAME.md`, rinominato in `PRESENTAZIONE-QUIZZONE.md` nel giro
E: il test era rosso per un file che non c'è più.

**Fix.** `VERSION_TARGETS` passa da 8 a **11 file**. `applyVersion` sa
riscrivere i tre punti nuovi: il lock (radice + i due workspace, con
`JSON.stringify(…, 2)` che riproduce il formato di npm), il tag di esempio del
Dockerfile (`pubgame:x.y.z`, senza toccare `pubgame:test`) e il nome del jar
nell'avvio 8090. Lo spec legge la presentazione col nome vero.

**Verifica.** `npm test` completo: **951 passati, 2 saltati, 0 falliti** (84
file, 1 saltato), poi `check:docs` **ok, 30 documenti** e `check:versione`
**ok, 3.2.0 in 11 file**; uscita **0**. `scripts/checks/versione.test.mjs`:
**6/6** (un caso per lock, Dockerfile e avvio 8090). `version.spec.ts`: **4/4**.

**Nota onesta.** Il registro diceva «948 passati»: quel numero era la misura
prima del bump a 3.2.0. Lo stato vero, appena la suite ha potuto girare, era
**2 rossi** in `version.spec.ts`; adesso sono chiusi.

## Suite E2E piena del 30/11 (terza) — **30 passati, 0 falliti, 28,3 minuti**

Un worker, `npx playwright test --reporter=list,html`, report salvato in
`playwright-report/index.html` (ignorato da git). È la prima corsa piena senza
rossi: i quattro della mattina sono chiusi o non riprodotti.

| File | Esito |
| --- | --- |
| `classifica-film` (6) | verdi, 28–38 s |
| `ingressi` (7) | verdi; **Musica isolata `frame=17ms/0`**, la misura N-10b |
| `liste-squadre` (5) | 4/8/10/14/20 verdi, 27–50 s; il 14 in 40,6 s |
| `musica-5-manche` | verde, 2,1 min |
| `riepilogo` (5) | verdi |
| `sette-mezzo-refresh` | verde, 47,9 s |
| `sette-mezzo` M-01/M-02 | verde, 2,2 min |
| `tv-telefoni` (4) | verdi, N-03 compreso (1,6 min) |

Le tre corse mirate chieste dal §C: **Sette e Mezzo 3/3** (2,2 min ciascuna) e
**N-03 3/3** (1,5 min ciascuna). Il rosso dei 14 non si è più visto; la lobby
completa in 24 s e la classifica in 40 s, non in 14,5 minuti.

---

# Giro del 30/11 (terzo) — §F gruppo 1: affidabilità

Ordine: prima la diagnostica per N-07b, N-42 e N-43, poi N-33 e N-46. Un
commit per voce, senza mescolare le voci: N-07b, N-42, N-43, N-33 e N-46 hanno
ciascuno il proprio commit. **Nessun tag.**

## N-07b, N-42, N-43 — causa non riprodotta, traccia datata

**Perché non sono chiusi.** In questo giro il tick infinito non si è sentito,
nessun round è rimasto non giocato e i venti telefoni veri della suite hanno
risposto tutti. Chiuderli come «Fatto» sarebbe una deduzione, non una prova:
restano aperti con la diagnostica richiesta.

**Cosa c'è ora.** `DiagnosticLog` è un registro in memoria da 400 voci; ogni
voce ha `HH:MM:SS.mmm`, area, codice, messaggio e stato. Si legge con
`window.quizzOneDiag()`, e con `?diag=1` ogni voce viene specchiata in console.
Le voci N-07b portano i loop bloccati nel campo `state.loops`.

- **N-07b** — solo con `?audiodebug=1`, ogni 5 s: `tick` è legittimo solo con
  la classifica a schermo; `countdownTick`/`clock` solo con una domanda aperta e
  il tempo che scorre. Un tick senza il suo contatore finisce in
  `stuckTickLoops`.
- **N-42** — `round aperto`, `modalità montata`, `apertura fallita`, `round
  chiuso`, con round, fase, modalità e presenze. Serve a distinguere un round
  mai aperto da uno aperto e chiuso subito.
- **N-43** — ogni transizione di `inputReady` porta il motivo: `resyncing`,
  `paused`, `duplicate-tab`, `round-closed`, `round-ended`, `time-up`, `ready`.

**Verifiche.** `diagnostic-log.spec.ts` 8/8; i test esistenti di gioco e
telefono restano verdi (game 157/157, remote 160/160).

## N-33 — Speed Rush: griglia subito e niente fotogramma vuoto — **Fatto**

**Causa.** Fra il reveal del tipo e il montaggio della scena restava un
fotogramma di fondo vuoto; nella griglia la corsia c'era ma il tabellone
aspettava `started`, e a dieci/quattordici squadre una sola colonna spingeva
le ultime righe fuori dal foglio a 720p (misurato: 2 e 4 corsie fuori).

**Cosa.** Una targa di carta (`round-standby`) copre l'attesa fra reveal e
scena. Speed Rush mostra subito le corsie e la targa «AL VIA CON LA PRIMA
RISPOSTA» finché `started` è falso; le corsie entrano a scalare. Oltre otto
squadre il tabellone passa a due colonne con righe compatte.

**Verifiche.** Unit 157/157; Playwright dedicato a 4/8/10/14/20 corsie **5/5**
(2,6 min), con controllo che nessuna riga esca dal tabellone; prova d'ingresso
con **20 squadre vere**: griglia a schermo in 3,46 s, 20 corsie, nessuna fuori
dal tabellone; `liste-squadre` con telefoni veri **5/5** (3,8 min).

## N-46 — badge con grazia e domanda Arena pronta — **Fatto**

**Causa.** La badge seguiva `online` senza grazia: un battito perso o un
distacco di pochi decimi accendeva «Riconnessione» anche a partita ferma. In
Arena, fra la risposta e la domanda successiva, la domanda appena risposta
spariva e il giocatore restava senza nulla da leggere.

**Cosa.** `RECONNECT_GRACE_MS = 2500`: lo stato preoccupato appare solo dopo
2,5 s di assenza reale e rientra al primo segnale buono. In Arena la domanda
risposta resta a schermo (`arenaAwaitingNext`) e la seguente viene prenotata
dopo 1,2 s; il server assegna per `questionId`, quindi la prenotazione non
invalida la risposta corrente.

**Verifiche.** Badge 4/4 (distacco breve, distacco lungo, rientro, nessun
timer residuo); remote 160/160; E2E badge `cls=0 shift=0`.

## Commit

| Voce | Commit |
| --- | --- |
| N-07b | `0c42abe2` |
| N-42 | `c91a518d` |
| N-33 | `b06a7719` |
| N-43 | `f80aa1da` |
| N-46 | `98babb79` |

## Suite E2E piena del 30/11 (quarta) — **36 passati, 0 falliti, 31,3 minuti**

Un worker, `npx playwright test --reporter=list`. È la prima corsa che include
le sei prove N-33: cinque griglie finte a 4/8/10/14/20 e la prova d'ingresso con
**20 squadre vere**, passata in 55,4 s (griglia a schermo in 3,46 s, 20 corsie,
0 fuori dal tabellone). `ingressi.spec.ts` è il file più lento (12,4 min), poi
`sette-mezzo` (2,2 min), `musica-5-manche` (2,1 min) e il N-07 del tick (1,9 min).
Nessun rosso, nessun tag creato.

---

# Giro del 30/11 (sesto) — §D gruppo 2 (Quiz)

## N-17 — quattro manche da 15 s e quote 1/2/3 — **Fatto** (`3986a67e`)

**Stato prima del fix.** `QuizService` chiudeva a `MANCHE_MS = 20_000` e
`MAX_QUESTIONS = 3`; `GameStateService` dichiarava `3 * (15 + 3)`; la banca
generava tre domande e `GAME_TIMINGS.QUIZ.manches` era 3. Il server e la TV
usavano quindi due durate diverse (20 s contro 15 s) e le quote erano tre
scaglioni fissi (200/350/450 o 250/resto).

**Cosa cambia.** Quattro manches da 15 s (60 s di gioco), `MANCHE_MS =
15_000`, `MAX_QUESTIONS = 4`, banca a quattro domande e cinque pattern di
difficoltà. I 1000 punti si ripartiscono sul peso 1/2/3 e l'ultima manche
prende il resto: la somma resta esattamente 1000 e il round resta ±1000.

**Test.** `quiz-points.spec` (quote e somma massimo/minimo), `QuizMode`
quattro manches, `QuizManchePointsTest`, `QuizServiceTest` (finestra 15 s),
`QuestionBankCoverageTest` (quattro domande), `RoundWindowTest` (87 s),
`round-durations` e `TEMPI-SERATA` ricalcolati.

## N-41 — la sbagliata costa il livello intero — **Fatto** (`4197df8c`)

**Stato prima del fix.** `ultima-spiaggia.mode.ts` calcolava
`correct ? level : -Math.round(level / 2)`: il livello 500 pagava +500 ma
costava −250, e `PUNTEGGI` dichiarava −250 come minimo. La mancata risposta
seguiva la stessa metà.

**Cosa cambia.** Una funzione pura `ultimaPoints(correct, level)` restituisce
`+level` o `−level`, zero senza livello; il motore la usa anche quando la
risposta non arriva. La sbagliata non è più meno cara della giusta: il minimo
del round passa da −250 a −500.

**Test.** `ultima-points.spec` (±500, ±100, zero senza livello),
`ultima-spiaggia.mode.spec` (due telefoni che non rispondono: −200 e −100),
`PUNTEGGI` e i testi di manuale/demo allineati.

## N-18 — barra del tempo e respiro — **Fatto** (`34339369`)

**Stato prima del fix.** `quiz.component.html` mostrava solo il numero del
countdown; non c'era una barra e il respiro fra le manche non aveva un segno
visivo. La scena restava identica per l'intera manche.

**Cosa cambia.** Una barra `role="progressbar"` con `aria-valuemax` preso da
`mancheSeconds` (15) e larghezza percentuale sul timer; resta visibile solo
durante la domanda e sparisce in lettura/respiro. Il componente espone
`timerPercent` e `getDisplayData` porta `mancheSeconds`.

**Test.** `quiz.component.spec` (60% a 9 s, barra assente in lettura),
Playwright `quiz-quattro-manche` con **4/8/10/14/20 squadre vere**: manche
1/4, barra a 15 s, nessuna parte fuori schermo a 1280×720.

## Esito del gruppo

| Voce | Commit | Test |
| --- | --- | --- |
| N-17 | `3986a67e` | frontend 979/981 (2 skip), backend 236/236, Playwright Quiz 1/1 |
| N-41 | `4197df8c` | `ultima-points` 3/3, `ultima-spiaggia.mode` 11/11 |
| N-18 | `34339369` | `quiz.component` 5/5, Playwright 4/8/10/14/20 **1/1** (5,2 min) |

Playwright del gruppo: un solo test, cinque dimensioni reali, tutte passate;
la barra è partita a 15 s in ognuna. Il test dura 4,5–5,2 minuti perché crea
56 telefoni in cinque partite nuove.

## N-20 — un solo ambito primario per persona — **Fatto** (`c8af1627`)

**Stato prima del fix.** `QuestionBankService.celebrityPayload` sceglieva una
persona per manche dall'indice media (`media-it.json`), che non è versionato:
in CI l'indice mancava e la selezione pescava chiunque. L'ambito dichiarato nel
payload era la posizione della manche, non quello della persona: Beyoncé poteva
finire nella manche di storia e letteratura.

**Cosa cambia.** `LocalMediaBankService` espone `ambito(name)` letto da
`celebrita-indizi.json`; la selezione riempie quattro gruppi reali e il payload
dichiara `ambito` e `ambitoNome` della persona. L'audit
`scripts/checks/audit-celebrita.mjs` confronta i 249 dichiarati con
l'occupazione nominata per prima nell'introduzione Wikipedia (non Wikidata,
come dichiara il documento) e isola quattro incoerenze da rivedere.

**Test.** `ImageBlurManchePayloadTest.ogniMancheUsaLAmbitoPrimarioDellaPersona`
su 12 generazioni; `CelebrityBankQualityTest` per la copertura; audit
riproducibile con `node scripts/checks/audit-celebrita.mjs --write`.

## N-21 — quattro manche da 500 e banca per quattro ambiti — **Fatto** (`7edb7d7f`)

**Stato prima del fix.** `IMAGE_BLUR_MANCHE_CATEGORIES` aveva tre ambiti larghi
e tre manche 333/333/334, round ±1000; `GameStateService` chiudeva il round a
180 secondi e la banca non aveva abbastanza sport per una quarta manche.

**Cosa cambia.** Quattro manche da 500 (round ±2000), categorie Arte/
Letteratura/Storia/Scienza · Musica · Cinema/TV/Spettacolo/Attualità · Sport/
Motori; `GameStateService` conta `4 * (45 + 15)` = 240 s e
`GAME_TIMINGS.IMAGE_BLUR` espone anche i 15 s di reveal. La banca passa a
249 persone negli ambiti 60/61/67/61, con 248 indizi (Ronaldo Nazário resta
in `nonRisolte`).

**Test.** `ImageBlurManchePayloadTest` 4/4, `RoundWindowTest` 2/2,
`CelebrityBankQualityTest` 2/2 (≥60 per ambito); frontend `image-blur.mode`
11/11, `scoring-rules` 8/8, `round-durations` 6/6; `TEMPI-SERATA` ricalcolato
a 4'00" e atti/serata aggiornati.

## N-22 — indizi di professione, epoca e carriera — **Fatto** (`d090f83f`)

**Stato prima del fix.** I quattro indizi erano frammenti senza tipo: capitava
che due parlassero entrambi di nascita e che persone diverse condividessero la
stessa frase generica («Novecento: un cantautore italiano»).

**Cosa cambia.** Ogni indizio ha `tipo` (professione, epoca, carriera,
anagrafica); l'anagrafica è al massimo una e mai nei primi due posti. Il
generatore non usa più il luogo di nascita nel secondo indizio e il
normalizzatore rende unica l'epoca generica con il fatto di carriera. Il
campione di 30 persone è in `docs/DOMANDE-DA-REVISIONARE.md`.

**Test.** `CelebrityClueBankTest` 2/2 (quattro indizi, fonte, niente nome,
nessuna frase ripetuta), `CelebrityBankQualityTest.quattroTipiDiversi...`
2/2; normalizzazione idempotente.

## Esito del gruppo 3

| Voce | Commit | Test |
| --- | --- | --- |
| N-20 | `c8af1627` | `ImageBlurManchePayload` 4/4; audit 249 persone |
| N-21 | `7edb7d7f`, `6397abaf` | backend 8/8, frontend 186/186, 60/61/67/60 |
| N-22 | `d090f83f`, `daba33f3` | `CelebrityClueBank` 2/2, `CelebrityBankQuality` 2/2, campione 30 |

Nessun tag: i commit restano su `main` locale. La suite Playwright piena del
gruppo 3 ha chiuso **39/39 in 36,9 minuti** (uscita 0), N-10b e N-41 compresi.
### N-22, seconda passata: epoche di contesto

**Stato prima del fix.** Delle 209 epoche riscritte il 30/11, 153 contenevano un
anno: spesso un traguardo di carriera o una curiosità, non un fatto d'epoca.

**Cosa cambia.** `epoche-distinte.mjs` accetta solo frasi che aprono con un
giudizio di standing o d'epoca («È considerato», «Figura», «Caposaldo»,
«Protagonista», «Esponente») e scarta quelle che aprono con un evento
(«Nel/Durante/Tra»). Le frasi lunghe si spezzano in clausole; il corpo della
voce è ammesso solo con marcatori forti e senza nomi propri altrui. Restano
fuori le voci senza una frase di contesto: 116 epoche su 248 hanno ancora un
anno. L'anagrafica di Alessandro Magno passa alla data di nascita («Nasce a
Pella il 20 o 21 luglio 356 a.C.»).

**Test.** `CelebrityClueBankTest` 3/3 e backend 240/240; `npm run check:docs`
31 documenti vivi.

Un'epoca che rispetta già la regola resta: la banca è un punto fisso (85 candidati, 85 già uguali, sha256 invariato in sola lettura).

Corrette a mano otto epoche che il cancello lasciava passare perché già «valide» ma vuote o riferite a un altro soggetto: Bruce Springsteen, Claudio Baglioni, Luciano Ligabue, The Weeknd, Rafael Nadal, Gabriel García Márquez, Enrico Fermi, Eddy Merckx. Anche le quattro che restavano sono state corrette con un contesto preso dalla voce: Vermeer («Fu maestro nel ritrarre ambienti della vita quotidiana borghese»), Sciarelli (l'attività parlamentare e di inviata), De Martino (i primi passi nella danza), Zanardi (la passione per i motori nata a Castel Maggiore).

Il cancello scarta anche le frasi in cui il soggetto giudicato è un'opera, un progetto, una corsa o un incontro («Considerato uno tra i progetti più ambiziosi», «Considerata uno degli incontri più intensi»): il controllo guarda le prime otto parole dopo l'apertura, così un «romanzo» citato più avanti non fa scartare una frase che parla della persona. Il caso è nella verifica `scripts/checks/epoche-idempotenti.mjs`, in `test:sim`.
**Semplificazione del controllo (stesso comportamento).** Il cancello è ora una sola riga: i termini si comprimono in classi di caratteri (`oper[ae]`, `romanz[oi]`, `disc(?:o|hi)`; 44 voci diventano 24) e le prime otto parole si prendono con `split(/\s+/, 8)` invece di `slice(0, 8)`. Su 59.474 frasi della cache vecchio e nuovo controllo danno lo stesso esito (0 differenze); banca invariata (85 candidati, 85 già uguali, 163 senza). **Misura dell'effetto:** fra le 163 persone senza candidato nessuna frase passerebbe senza il controllo sull'oggetto, e in tutto il corpus l'unica frase che cambierebbe esito è «È considerata una delle opere più significative del periodo nizzardo.» (Matisse), che parla di un'opera e va scartata. Il filtro non ha buttato via contesti buoni.
**Frasi su un altro senza nomi d'opera.** Una clausola che dopo la virgola inizia con un participio descrive ciò che la precede: «John Hammond, considerato il più abile talent scout dell'industria discografica». Alzandone l'iniziale diventava l'epoca di Bruce Springsteen, e siccome la frase non nomina nessun'opera nessun altro controllo la vedeva: serviva la correzione a mano. Ora `conClausole` non stacca più queste clausole (139 in 94 voci della cache); le scelte della banca non cambiano (85 candidati, 85 già uguali, 163 senza, testi identici al giro precedente). Il caso è la quarta prova di `epoche-idempotenti.mjs`, in `test:sim`.
**Frase autonoma con un mestiere altrui.** Il controllo sui participi non copriva una frase già intera, senza nomi propri e senza opere: «Considerato il più abile talent scout dell'industria discografica» passava il cancello, perché nessun controllo guardava al mestiere. `MESTIERI_ALTRI` chiude il caso: se fra le prime otto parole compare un mestiere (scout, produttore, manager, impresario, agente, editore, dirigente, amministratore, mecenate, procuratore) che non condivide la radice di cinque lettere con una professione della persona, la frase non è una candidata; «considerato il più grande produttore» per un produttore resta, e così un'enumerazione che nomina già la professione («cantautori e produttori»). «talent scout» era ridondante (lo copre «scout») e «discografic[hi]» non poteva combaciare con «discografico». Sulla cache attuale la regola non tocca nessuna frase intera (0 su 248 voci) e le scelte restano 85 con candidato, 85 già uguali, 163 senza; la quinta prova di `epoche-idempotenti.mjs` parte proprio dalla frase autonoma, che con lo script precedente cambiava la banca, e la sesta controlla che un'enumerazione con la professione giusta resti. Il controllo è ora una sola funzione (`condivideRadice`), che cerca il ruolo parola per parola nelle prime otto: vecchia e nuova versione danno lo stesso esito su 740 frasi della cache che nominano un mestiere. Col cancello attuale cinque voci di `EPOCHE_MANUALI` non servivano più — Martin Luther King, Gregor Mendel, Guglielmo Marconi, Carl Lewis, Alessandro Magno: la loro frase passa da sola e resta quella già in banca. Tolte, la banca non cambia (85 con candidato, 85 già uguali, 163 senza, JSON identico). Senza l'eccezione, Zanardi avrebbe scelto «Ritenuto responsabile dell'accaduto, gli venne tolto il risultato ottenuto, fu multato di 50.000 dollari…», un episodio e non un'epoca. `COLPA` scarta le aperture con colpevole, reo, corresponsabile o coinvolto; per «responsabile» serve anche una conseguenza nella frase (multa, squalifica, esclusione, incidente, «tolto il risultato»), perché «considerato responsabile della rinascita del genere» è un merito. Sulla cache il filtro colpisce la sola frase di Zanardi (1 su 58.054, nessuna colta solo dal filtro precedente) e ora Zanardi resta senza candidati. La banca non cambia (85/85/163, JSON identico); la sesta prova di `epoche-idempotenti.mjs` copre entrambi i versi, sanzione scartata e responsabilità positiva tenuta.

### N-15 — verifica del 30/11: cosa c'è e cosa manca

**Perché sembrava aperta.** I commit della voce non erano mai stati registrati
in un documento: `0b5a8088` (statistiche in regia e timbri dal 5° posto),
`3d7ae011` (test dei preannunci), `e0322d48` (e2e su una partita propria),
`5cef9f44` e `69ca6154` (baseline di timbro, podio e vincitore). La tabella di
stato la teneva fra le «da verificare».

**Cosa c'è.**
- Flash: sospiro di 1,6 s prima del 3° posto, tempi 2000/1500/1300/450 ms,
  finestra di otto righe che scorre e, a reveal finito, due colonne oltre dieci
  squadre e tre oltre sedici (`leaderboard-quick.component.ts`, `restyle.css`).
- Classifica da film: cartello di preannuncio di 1,6 s per ogni posizione fino
  alla quinta, statistiche per squadra dallo storico server (miglior e peggior
  round, gioco più forte e più debole, rimonta) e permanenza minima di 30 s
  (`leaderboard-detailed.component.ts:92`, `leaderboard-film.ts`).
- Suono: `playPodiumReveal` per 1°–3° e `playRankReveal` per 4° e 5°,
  `playTick` per le altre (`audio-catalog.ts`): il «colpo» sonoro c'è già dal
  quinto posto.
- Regia: statistiche dallo storico con «↻ AGGIORNA STATISTICHE»
  (`admin-stats.ts`) e, a `ROUND_ENDED`, il pulsante unico che dice «CHIUDI
  RIEPILOGO · ROUND n» (`admin.component.ts`, `primaryAction`): l'avanzamento
  manuale chiesto come «AVANZA» esiste, con un altro nome e senza un tasto
  dedicato alla sola TV.

**Cosa manca.** Solo l'effetto visivo del colpo di scena dal 5° posto: nessun
coriandoli o sparo, nessun canvas, nessuna diramazione sul 40° round (cercati
spark, burst, confetti, fireworks, particelle: compaiono solo in Biglie e
Bomba). Le vecchie `.particles` e `.crown-glow` della classifica dettagliata
sono ancora nel template ma il restyle le spegne (`display: none !important`)
perché l'edizione a carta e inchiostro vieta i bagliori: rifarle vuol dire
scegliere un effetto piatto (coriandoli di carta), non riaccendere il glow.

**Test.** `classifica-film.spec.ts` (preannunci e timbri, su partita propria),
`leaderboard-film.spec.ts` e `admin-stats.spec.ts` 2/2.

### N-15 chiusa: coriandoli di carta dal 5° e dal 4° posto

**Causa.** L'effetto non esisteva: i vecchi `.particles` e `.crown-glow` della
classifica dettagliata sono ancora nel template ma il restyle li spegne, perché
l'edizione a carta e inchiostro vieta i bagliori. Suono (`playRankReveal` per il
4° e il 5°) e avanzamento in regia («CHIUDI RIEPILOGO») c'erano già: restava
solo la parte visiva.

**Cosa cambia.** `paper-confetti.ts` costruisce 28 ritagli deterministici (seme
fisso, nessun `Math.random`) con posizione, forma, colore dai soli token
(`--acid`, `--tomato`, `--mustard`, `--cobalt`, `--mint`), rotazione, deriva e
caduta di 2–2,7 s. `paperConfettiFor(position)` li accende **solo** al quinto e
al quarto posto e **solo con più di cinque squadre**: con quattro il podio è già
tutto e non c'è sorpresa. Caduta in `transform` dentro la copertina
(`overflow: hidden`), ritagli piatti da 5–9 × 7–16 px, bordo 1 px `--coal`,
`border-radius: 0`, nessuna ombra e nessun filtro. Con
`prefers-reduced-motion: reduce` i coriandoli restano posati sulla copertina,
senza animazione.

**Test.** `paper-confetti.spec.ts` 4/4 (determinismo, palette, misure, x/y
dentro la copertina); `leaderboard-detailed.component.spec.ts` 10/10
(accensione al 5° e al 4°, rifiuto al 3° e con quattro squadre, spegnimento, e
`confettiAt` verificato dentro il reveal vero); e2e `classifica-film.spec.ts`
«N-15 coriandoli di carta, 4/8/20 squadre a 720p e 1080p» 6/6: ventotto ritagli dentro
la copertina, `pointer-events: none`, animazione `paper-scrap-fall`, bordo 1 px,
`box-shadow` e `filter` a `none`, colori tutti nella palette, ritagli
5–9 × 7–16 px; con reduced-motion animazione `none` e ritagli fermi dentro la
copertina. Suite frontend 986/986, `ng build` ok, `audit:design` senza note
nuove.

### N-27 chiusa: il bersaglio arriva prima in TV, poi sui telefoni

**Stato nel codice.** `TimeBuzzerMode.getDisplayData()` mandava `targetMs` in ogni
fase: durante lo slot dei numeri, i cinque secondi in cui la TV fa girare il
rullo, il telefono conosceva già il bersaglio e lo stampava appena
`buzzTargetMs() > 0` (`remote.component.html`). La TV invece rende il numero solo
quando `phase !== 'spin'`.

**Cosa cambia.** Lo stato verso i telefoni azzera `targetMs` nella fase `spin` e
porta `showAt`, l'istante in cui la TV svela il bersaglio (salvato nel checkpoint
e ricostruito in ripresa). Il telefono, per sicurezza, scarta il numero anche se
arriva con `phase === 'spin'`: il bersaglio compare solo da quando la TV lo ha
mostrato. Ho scelto l'opzione «sul telefono solo dopo» invece di usare `showAt`
come scadenza condivisa perché TV e telefoni non hanno un orologio comune: la
fase viaggia nello stesso messaggio, quindi lo scarto è la latenza del canale,
non lo scarto d'orologio.

**Test.** `time-buzzer.mode.spec.ts`: nuovo caso «tiene il bersaglio fuori dai
telefoni finché la TV non lo mostra» (spin: `targetMs` 0 e `showAt` 0; reveal:
bersaglio ≥ 5000 e `showAt` > 0; countdown e via non li spostano) e il caso di
ripresa aggiornato (il checkpoint conserva 15000, lo schermo lo dà al reveal).
`remote.component.spec.ts`: nuovo caso «il bersaglio non compare sul telefono
durante lo slot» (spin → nessun `.buzz-target-value`, reveal → `07:34`). Suite
frontend 988/988, `ng build` ok.

### N-26 chiusa: Ruota a due manche, ±500 per manche

**Stato nel codice.** Un round era una sola frase da 75 s e `calculatePoints`
valeva ±1000 scalato sul tempo; il payload della Ruota è `{"proverb": ...}`,
costruito da `GameController.normalizeWheelPayload`.

**Cosa cambia.** `GAME_TIMINGS.WHEEL_OF_FORTUNE` diventa `manches: 2,
mancheSeconds: 35, seconds: 75` (il round resta 75 s contando il respiro fra i
due proverbi). `WheelOfFortuneMode` porta due proverbi (`proverb` e
`nextProverb`) e usa `hasNextManche`/`nextManche`, lo stesso contratto già usato
da Indovina chi: il round resta aperto, la TV mostra il verdetto, poi dopo 3 s
apre il proverbio successivo; se il tempo scade sulla prima manche,
`handleTimeout` passa alla seconda invece di chiudere. Il punteggio è la funzione
pura `wheelManchePoints` (±500 scalati dal tempo rimasto, senza `-0`) in
`shared/models/wheel-scoring.ts`: il round va da −1000 a +1000 e la tabella
`PUNTEGGI-MASSIMI-MINIMI.md` è aggiornata. Lato server
`QuestionBankService.nextProverb` pesca un proverbio diverso e non ancora uscito
nella partita, e `normalizeWheelPayload` lo prenota subito: due round della
serata non ripetono la stessa frase.

**Test.** `wheel-scoring.spec.ts` 4/4 (tetto a tempo zero, scala lineare,
limiti, round ±1000); `wheel-fortune.mode.spec.ts` 7/7 (due manche con due
proverbi e ±500, la scadenza della prima che passa alla seconda senza chiudere il
round, un solo proverbio che lascia una manche); backend 240/240; suite frontend
995/995; `ng build` ok.

**Correzione della stessa voce.** Il ramo delle manche in `game.component` si chiamava `publishImageBlurManche` e mandava `type: 'IMAGE_BLUR'` a ogni modalità: la seconda manche della Ruota avrebbe portato i telefoni sulla schermata di Indovina chi. Ora è `publishNextManche` con il tipo della modalità aperta; `points` e `category` sono ancora nell'oggetto del broadcast per tutte le modalità, ma la Ruota non li ha nel display data, quindi `JSON.stringify` li omette quando parte e il proverbio della manche corrente arriva alla regia da `currentSolution()`, così il verdetto non si giudica sul primo proverbio. Il timbro «MANCHE 1 / 2» in TV è `.wheel-manche`, carta e inchiostro con i token; `audit:design` resta a 60 note preesistenti, nessuna sul file della Ruota.

### N-34 chiusa: la Ruota pesca a rotazione e ricorda le serate precedenti

**Stato nel codice.** La banca della Ruota sono 62 proverbi e `pickRandomProverb`
sceglieva a caso fra quelli non ancora usciti **nella partita**
(`questionHistory.isUsed(gameId, key)`): dentro la serata due round non potevano
ripetere la frase, ma la prima Ruota di una serata nuova poteva riaprire con
quella di ieri e nulla impediva due estrazioni ravvicinate della stessa frase fra
serate. La metà «bandiere» della voce non tocca la Ruota, che ha solo il
proverbio nel payload; le bandiere vivono in Azzardo (Paesi) e Speed Rush.

**Cosa cambia.** Il pescaggio è un mazzo: `proverbBag` contiene ogni frase una
volta e si svuota round dopo round, quindi un giro completo di 62 estrazioni non
ripete niente e la ripetizione torna solo a mazzo finito. Al ricarico
`refillProverbBag` mette davanti le frasi mai uscite e in fondo le ultime dodici
(`PROVERBS_HISTORY = 12`) già uscite anche nelle serate precedenti, così
l'apertura di stasera non è la chiusura di ieri. `nextProverb` (la seconda manche)
passa dallo stesso mazzo, quindi anche lì non si torna indietro. Se la partita ha
già consumato tutto, `pickRandomProverb()` riparte dalla banca intera invece di
far fallire il round. `proverbBankSize()` espone la dimensione del mazzo ai test
e all'audit.

**Limite dichiarato.** Lo storico è in memoria del processo: un riavvio del
backend lo azzera e il mazzo riparte da tutte le frasi. Non è su disco perché la
memoria di partita (`question_usage`) è per partita, e una riga «globale» avrebbe
mescolato storico e dati di gioco; con una serata sola per processo la rotazione
copre ciò che serve all'uso reale.

**Test.** `WheelProverbRotationTest` 4/4: un giro di mazzo non ripete nessun
proverbio, dopo il giro le frasi recenti tornano solo in fondo, la seconda manche
non ripete la prima, con tutto il mazzo escluso la Ruota riparte. Backend
244/244.

### N-31 chiusa: la bomba costa solo se c'era una scelta

**Stato nel codice.** `BombaService.pick` addebitava il malus a ogni bomba presa
e il turno scaduto faceva lo stesso: chi arrivava a un tabellone di sole bombe
pagava per una scelta che non aveva.

**Cosa cambia.** Accanto al calcolo del malus ci sono due funzioni pure:
`noSafeLeft(safeLeft)` e `bombMalus(totalBombs, bombsTakenBefore, safeLeft)`, che
vale 0 quando non resta una casella sicura. `advance` chiude il round appena
`safeCellsLeft` arriva a zero — nessuno deve scegliere per forza — e `pick` ha la
stessa guardia per le scelte arrivate in ritardo: in quel caso registra l'evento
`defused`, chiude il round e non addebita nulla. Lo stato espone `defused`
(bombe rimaste a fine round) e la TV mostra «BOMBE RIMASTE DISINNESCATE · NESSUNO
PAGA» al posto della striscia che compariva sempre a round chiuso; l'evento
`defused` dice la stessa cosa a chi ha scelto la casella. Il malus normale non
cambia: con una casella sicura ancora disponibile si paga come prima (500, 380,
250, 130 con quattro bombe), e la tabella in `PUNTEGGI-MASSIMI-MINIMI.md` lo
dichiara.

**Test.** `BombaScoringTest` 6/6 (due casi nuovi: senza caselle sicure il malus è
zero, con una casella sicura resta quello di prima); `bomba.component.spec` 2/2
(la TV dice «disinnescate» solo quando lo sono); backend 246/246; suite frontend
997/997; `ng build` ok; `audit:design` invariato, 60 note preesistenti e nessuna
sul componente Bomba.

**Correzione del cablaggio.** La prima versione chiudeva il round appena
finivano le caselle sicure: corretto per il malus, ma rendeva irraggiungibile
l'evento `defused` e quindi la «festa». Ora il round resta aperto sull'ultima
bomba, chi è di turno la sceglie e la sceglie per costrizione: `defusedBombs`
conta le bombe sparite senza far pagare nessuno (quelle costrette e quelle mai
scelte, aggiunte alla chiusura), lo stato espone `defused` da quel conteggio e il
caso è coperto da `BombaDefusedRoundTest` (2/2: scelta forzata e turno scaduto
sulle sole bombe, con malus zero e nessun eliminato).

### N-30 chiusa: lo scoppio si vede e si sente anche in TV

**Stato nel codice.** Il telefono faceva già la sua parte — `playBombSiren`,
`playExplosion`, flash a tutto schermo e vibrazione quando la bomba è la tua — ma
la TV suonava soltanto la sirena e la miccia all'apertura del round e, alla bomba,
mostrava una striscia e la scossa della casella: niente suono, niente scoppio.
Il file `assets/audio/gioco/explosion.m4a` c'era già nel catalogo, non era
chiamato da nessuna parte in TV.

**Cosa cambia.** La configurazione della modalità ha `playBombExplosion`, e
`BombaMode` la chiama una volta per evento (la sequenza già esclude i doppioni del
poll); `game.component` la lega a `audioService.playExplosion()`. La TV accende
`.bb-boom`: tutto schermo color pomodoro, «BOOM» in Anton con l'ombra piena,
squadra e casella in mono, per 1,6 secondi. Con `prefers-reduced-motion` lo
scoppio resta fermo: niente zoom né scossa, come chiedeva la verifica di F-22.

**Correzione del tempo.** La prima versione spegneva l'overlay confrontando
`event.at` (ora del server) con `Date.now()` della TV: con l'orologio della TV
avanti di qualche secondo lo scoppio restava acceso fino all'evento successivo,
con l'orologio indietro non si accendeva affatto. Ora `BombaMode` accende il
`boom` quando riceve l'evento e lo spegne con un timer locale di 1,6 s: l'istante
del server resta nel payload (e nel test del backend) ma non entra più nel conto
(`bcae8bb7`).

**Test.** `bomba.mode.spec` 6/6 (lo scoppio suona una volta sola per evento, non
risuona al poll, e i due casi di orologio sbagliato: `at` tre ore nel passato e
un giorno nel futuro), `bomba.component.spec` 3/3 (lo scoppio acceso arriva dalla
modalità; un `at` fresco non lo riaccende), `BombaExplosionEventTest`
verifica che l'evento porti `at`; backend 248/248, suite frontend 1000/1000,
`ng build` ok, `audit:design` invariato (60 note preesistenti, nessuna sul
componente).

**Verifica in sala (1 dicembre).** TV a 1280×720, due telefoni e una squadra
`Basso Mantovano` (nome lungo, il campo ne accetta 16): con l'audio sbloccato
dal pulsante dell'intro, una bomba vera ha mostrato `.bb-boom` a tutto schermo,
con nome e casella dentro i bordi. L'overlay entra con una scala 1,06 per 0,2 s
(la misura a metà animazione è 1346×757) e si assesta su 1280×720; il contesto
audio è `running`, `assets/audio/gioco/explosion.m4a` è decodificato e
`player.play('explosion')` restituisce vero. Lo screenshot è in
`.tools/boom-720p.png` (temporaneo, non versionato). La variante
`prefers-reduced-motion` resta coperta dai test del componente, non guardata
in sala.

### N-29 chiusa: la banca Bomba cresce con l'atto

**Stato nel codice.** `ScossaBoard` aveva solo prompt, salvi e bombe e
`themedBoard` pescava da un unico mazzo di 60 argomenti. I due round Bomba
(atti 4 e 5) potevano quindi uscire con lo stesso livello, e la banca facile
non rendeva la seconda ondata più tesa.

**Cosa cambia.** Ogni argomento di `bomba-it.json` dichiara `difficulty`
(`facile`, `media`, `difficile`): 23 facili, 19 medi, 18 difficili.
`QuestionBankService.bombaDifficultyForAct` mappa atti 1–2 → facile, 3–4 →
media, 5 → difficile: il round dell'atto 4 è media, quello dell'atto 5 è
difficile. `themedBoard` pesca prima dalla fascia dell'atto e poi dai ripieghi
(per il difficile: difficile → media → facile); un `Set` di id usati impedisce
che un argomento torni prima del giro completo dei 60, poi la scorta riparte.
`ScossaBoard.difficulty` porta la fascia al test e alla modalità, senza toccare
malus, bombe o punteggi. La fascia difficile raccoglie gli argomenti con
distrattori «quasi giusti» (fiumi non italiani, province canadesi, film famosi
che non hanno vinto l'Oscar come miglior film, vini francesi, corridori senza
Tour), mentre la facile resta sui riconoscimenti comuni.

**Test.** `ScossaBoardTest` 6/6 (fascia valida su tutti i 60, crescita
atto 1→5, almeno 10 argomenti per fascia, giro completo senza ripetizioni con
tutte e tre le fasce e caso del 61° argomento); `BombaTwoRoundsTest` 1/1 (atto 4
media, atto 5 difficile, prompt diversi, 5 caselle con due squadre);
`QuestionBankCoverageTest` 7/7 (fascia di ogni atto); `BombaDefusedRoundTest`
2/2; backend 252/252; `audit:banche` 60 argomenti (23/19/18) e 0 problemi.
Nessuna modifica a punteggi, malus o UI: `PUNTEGGI` e `audit:design` non
cambiano.

**Correzioni del 1° dicembre (secondo giro).** Rileggendo il commit con occhi
freschi sono emerse altre risposte ambigue. In «capitali europee» Mosca, Kiev,
Minsk, Tbilisi, Erevan e Baku (capitali correnti) e Istanbul e San Pietroburgo
(capitali storiche) erano bombe; in «capitali americane» New York (capitale
storica degli Stati Uniti) era una bomba; in «capitali asiatiche» Colombo
(capitale ufficiale: Sri Jayawardenepura Kotte) e Singapore (città-Stato senza
una capitale distinta) erano tra le risposte. `fda29d69` sostituisce le bombe
delle capitali europee con Barcellona, Marsiglia, Lione, Amburgo, Monaco di
Baviera, Zurigo, Ginevra e Rotterdam; quella delle capitali americane con
Chicago; le risposte delle capitali asiatiche con Kabul e Phnom Penh. In tutto
20 sostituzioni in 5 argomenti, comprese le 9 del primo giro (Città del Capo,
Lagos, Dar es Salaam, Marrakech, Alessandria, Karachi, Rio de Janeiro,
Salvador, Il signore degli anelli).

**61° argomento e due round.** Esauriti i 60 argomenti, `themedBoard` azzera
la scorta e riparte: il 61° tabellone resta completo e può ripetere un
argomento. `BombaTwoRoundsTest` gioca i due round sullo stesso game e verifica
atto 4 → media, atto 5 → difficile, prompt diversi e 5 caselle con due squadre.
La prova HTTP reale con token TV ha visto «alberi» [media] e «capitali
asiatiche» [difficile], entrambi con 5 caselle; lo spec temporaneo è stato
rimosso dopo la corsa.

### N-25 chiusa: Timeline arriva al riepilogo con i punti del reveal

**Stato nel codice.** `TimelineMode.onTimeout()` lanciava `reveal()`, che aspetta
600 ms, scarica gli esiti dal server e solo allora li versa in classifica. La
base `GameModeBase.handleTimeout()` però chiamava `onTimerEnd` **prima** di
`onTimeout`: la TV apriva il riepilogo con tutti i delta a zero,
`shouldRecap` lo scartava e la pagina del round non si vedeva mai.

**Cosa cambia.** `TimelineMode` sovrascrive `handleTimeout`: ferma il timer, e
chiama `onTimerEnd` solo quando `reveal()` ha finito, anche se la richiesta al
server fallisce (restano i risultati locali). Il reveal ha anche un tetto di
quattro secondi: se il server non risponde, la fetch viene annullata e
`onTimerEnd` arriva lo stesso. Così la coda del round vede i punti appena
versati e il riepilogo condiviso può partire.

**Test.** `timeline.mode.spec.ts` 2/2. Il primo caso, «chiude il round dopo il
reveal, così il riepilogo vede i punti», verifica l'ordine `punti`, `punti`,
`fine` e i due score prima della chiusura; prima della correzione l'ordine era
`fine`, `punti`, `punti`. Il secondo, «chiude il round al tetto di attesa se il
server non risponde», usa una fetch che resta appesa: a metà tetto il round è
ancora aperto, dopo il tetto `fine` arriva una sola volta e senza punti.

### N-28 chiusa: il riepilogo di manche del Time Buzzer parte dal peggiore

**Stato nel codice.** `time-buzzer.component.ts` stampava
`displayData.reveal.results` nell'ordine del server (migliore→peggiore) e senza
pagine: con venti squadre le righe uscivano dal 720p e il nome migliore non si
leggeva. Il reveal arrivava già a ogni manche, ma non era un riepilogo a
pagine.

**Cosa cambia.** Il nuovo modello puro `time-buzzer-reveal.ts` ordina dal
peggiore al migliore (chi non ha premuto apre la pagina), lascia una pagina
fino a dieci squadre e spezza le altre in righe da sette. Il componente TV
mostra una pagina per volta per tre secondi, con contatore e nota «DAL PEGGIORE
AL MIGLIORE»; l'ultima pagina resta ferma e accende in acido il migliore. Una
manche nuova riazzera la pagina, un broadcast della stessa manche no.

**Test.** `time-buzzer-reveal.spec.ts` 3/3 (ordine con tempo mancante in testa,
dieci squadre in una pagina, venti in tre pagine 7/7/6 con il migliore in
fondo); `time-buzzer.component.spec.ts` 2/2 (pager 1/3 → 3/3, ultima pagina
ferma, nuova manche che riparte da 1/3); e2e `time-buzzer-riepilogo.spec.ts`
1/1 nella scena vera a 1280×720 con 4/8/10/14/20 squadre, dal peggiore al
migliore e senza overflow.

**Correzione del 720p.** La prima corsa E2E ha misurato il tabellone a 757,5 px
con otto squadre e 751 px con dieci: il foglio usciva dal bordo di 31–38 px. Con
più di cinque righe il cronometro si stringe (`3rem`–`6rem`), il suggerimento
«Premi START…» sparisce e righe e spazi si riducono; il test ora misura anche
`getBoundingClientRect().bottom` e lo tiene dentro i 720 px (`9ccbc506`).

### N-32 chiusa: il riepilogo di Bomba è quello condiviso, a venti squadre

**Stato nel codice.** `BombaMode` applica le penalità in `applyState()` prima di
chiamare `onTimerEnd`, e `GameComponent.checkLeaderboardDisplay()` apre il
riepilogo condiviso. Non c'era un componente Bomba separato da controllare: il
difetto possibile era solo che i delta arrivassero a zero o che la pagina non
reggesse venti squadre.

**Cosa cambia.** Nessuna logica nuova: il caso ora è fissato dal test sul
percorso vero (`beginRoundScoring` → punti → `checkLeaderboardDisplay`) con venti
squadre, etichetta `BOMBA` e delta dal peggiore al migliore. Il foglio è lo
stesso già misurato da `riepilogo.spec.ts` a 4/8/10/14/20.

**Test.** `game.component.spec.ts`, caso N-32 del test parametrico: 20 righe,
etichetta BOMBA, `Squadra 1` a −90 e `Squadra 20` a +100, riepilogo aperto.

### N-40 chiusa: Azzardo arriva al riepilogo con i punti della finale

**Stato nel codice.** `AzzardoMode.finish()` mette `revealed`, salva il
checkpoint e chiama `onTimerEnd`; le puntate e i punti dell'ultima manche sono già
stati versati da `revealManche()`/`onAnswerReceived`. La coda del round è quella
comune, quindi il riepilogo non ha un ramo Azzardo da correggere.

**Cosa cambia.** Nessuna logica nuova: il test a venti squadre prova che il
riepilogo si apre con l'etichetta `AZZARDO` e con i delta della finale, senza
perdere la pagina del podio.

**Test.** `game.component.spec.ts`, caso N-40 del test parametrico: 20 righe,
etichetta AZZARDO, delta −90…+100 e riepilogo aperto.

### N-44 chiusa: Ultima spiaggia ha il riepilogo condiviso a venti squadre

**Stato nel codice.** `UltimaSpiaggiaMode.finish()` chiude dopo il reveal, salva
il checkpoint e chiama `onTimerEnd`; i punti dei cinque livelli sono già in
classifica. Come Bomba e Azzardo usa `GameComponent` per la coda del round.

**Cosa cambia.** Nessuna logica nuova: il test a venti squadre fissa l'apertura
del riepilogo, l'etichetta `ULTIMA SPIAGGIA` e i delta ordinati dal peggiore al
migliore.

**Test.** `game.component.spec.ts`, caso N-44 del test parametrico: 20 righe,
etichetta Ultima spiaggia, delta −90…+100 e riepilogo aperto.

### N-35 chiusa: la classifica con suspense è già N-15, F-31 è il riepilogo di corsa

**Stato nel codice.** La voce ha due letture nella documentazione. Il fix del 27
novembre parla di «riepilogo mancante [F-31]»: `SpeedRushMode` ha già
`results`/`revealed` e la TV monta `.sr-summary` alla chiusura della corsa. Lo
STATUS e la roadmap parlano invece di «classifica dettagliata con suspense»: è
`LeaderboardDetailed`, chiusa con N-15, che parte dall'ultimo posto, annuncia il
podio e resta almeno trenta secondi.

**Cosa cambia.** Nessun componente nuovo: chiudo la voce come duplicato di N-15
(classifica) e F-31 (corsa), con un test in più per la taglia da venti squadre.
Non tocco né la timeline né la classifica: il comportamento richiesto esiste ed
è quello che la sala vede a fine atto.

**Test.** `leaderboard-detailed.component.spec.ts` nuovo caso N-35: venti
squadre, prima l'ultima (posizione 20), poi il podio (posizione 1), 20 nomi
svelati e `onComplete` una volta; restano i 10 casi N-15 e l'e2e
`classifica-film.spec.ts` a 14/20. Per F-31 restano i 2 casi
`speed-rush.mode.spec.ts`.

### N-45 — Biglie: entrata più lunga e nomi su tutte le biglie

**Stato nel codice.** `INTRO_SECONDS = 4` in `biglie.component.ts`: la card
dell'introduzione sparisce dopo quattro secondi, troppo pochi per leggere le due
piste e il regolamento. `drawRaceHud` elenca già tutte le squadre, ma
`drawRacer` disegna il nome sopra il corpo solo con `count <= 6`: con 8–20
squadre la corsa sembra fatta solo delle prime sei biglie.

**Cosa cambia.** L'intro passa a otto secondi (`BIGLIE_INTRO_SECONDS`); ogni
biglia porta il nome, con testo più corto, corpo più piccolo e tre quote di
altezza alternate quando le squadre sono più di sei, così le etichette non si
sovrappongono. L'HUD continua a elencare tutto l'ordine di corsa.

**Test.** `biglie.component.spec.ts`: il checkpoint dell'intro vale otto
secondi e `racerLabel` restituisce un'etichetta per tutte le venti biglie, con
testo ridotto, font minore e tre quote diverse; il sorgente non contiene più la
guardia `count <= 6`.

### N-47 — Arena: salti proporzionali alla distanza dal centro

**Stato nel codice.** `ArenaMode.updateTeamFromAnswer()` muove sempre di `−5`
sul giusto e `+6` sull'errore: la posizione non conta, quindi chi è al bordo
recupera con la stessa fatica di chi è già al centro e chi sta davanti non paga
il vantaggio. La formula richiesta è `avanti = F × (0,6 + 0,8d)` e
`indietro = B × (1,4 − 0,8d)`, con `F = 5` e `B = 6` attuali.

**Cosa cambia.** Una funzione pura `arenaMovement(distance, isCorrect)` applica
la formula e restituisce delta e nuova distanza; `ArenaMode` la usa per le
risposte. Al centro l'avanzamento è 3 e l'arretramento 8,4; al bordo
l'avanzamento è 7 e l'arretramento 3,6. La simulazione da 10 000 partite
confronta la regola fissa con quella proporzionale al 50/60/70% di risposte
giuste e riporta centro raggiunto, permanenza nel cerchio e tempo medio.

**Test.** `arena.mode.spec.ts` fissa i nuovi salti a 30 e 25,8 di distanza;
`arena-motion.spec.ts` prova la funzione pura, la monotonia e la simulazione
con seme fisso (10 000 partite per livello).

**Simulazione (10 000 partite per riga, seme 2026, partenza al 55%).**

| Regola | Precisione | Al centro | Nel cerchio | Tempo medio | Tempo al centro |
| --- | --: | --: | --: | --: | --: |
| fissa ±5/+6 | 50% | 0,7% | 1,8% | 73,0 s | 106,8 s |
| fissa ±5/+6 | 60% | 5,8% | 12,8% | 90,0 s | 103,8 s |
| fissa ±5/+6 | 70% | 25,1% | 40,5% | 109,3 s | 102,6 s |
| proporzionale | 50% | 0,0% | 0,5% | 76,5 s | 108,0 s |
| proporzionale | 60% | 0,7% | 5,0% | 90,7 s | 109,8 s |
| proporzionale | 70% | 6,0% | 23,0% | 107,3 s | 108,8 s |

Dal bordo (partenza all'80%, precisione 60%) la regola proporzionale tiene in
gioco 69,6 s contro 60,0 s: chi è indietro recupera più in fretta perché avanti
vale 6,2 contro 5 e indietro 4,56 contro 6. Al centro succede il contrario:
avanti 3 e indietro 8,4, quindi restare davanti è molto più difficile. È la
richiesta: centro e permanenza calano, il recupero da dietro sale. La tabella
si rigenera con `node scripts/sim/arena.mjs`.

### N-48 — Arena: solo ±10 a risposta, via il piazzamento

**Stato nel codice.** `ArenaMode.endGame()` sovrascrive `team.score` con
1000/500/−300; `GameComponent.onArenaEnded()` versa quei valori in classifica.
I ±10 delle risposte sono già aggiunti live da `ARENA_ANSWER`, quindi il
piazzamento li sostituisce e poi li somma una seconda volta. L'overlay finale
mostra solo i primi tre nomi, senza punteggio.

**Cosa cambia.** `endGame()` assegna solo la posizione e conserva lo `score`
cumulativo delle risposte; `onArenaEnded()` non tocca più la classifica. Al 40°
round l'overlay mostra il punteggio finale di tutte le squadre, con `+10/−10`
esplicito, in ordine di posizione. Lo skin dell'overlay usa carta, inchiostro e
acido, senza glow, blur o gradienti.

**Test.** `arena.mode.spec.ts`: dopo una risposta giusta e una sbagliata il
round chiude con `+10/−10`, non con 1000/500/−300. `game.component.spec.ts`: la
chiusura non chiama più `addPoints`. `arena.component.spec.ts`: venti squadre,
venti righe, punteggi col segno e titolo «PUNTEGGIO FINALE».

### N-36 — Cavallo o Azzardo? Il codice dice Azzardo — **già coperto**

**Stato nel codice.** Il dettaglio del 27/11 mette N-36 sotto **Azzardo**, e
l'Azzardo ha già `AZZARDO_MANCHES = 8` con due domande per ciascuna delle
quattro categorie (`CELEBRITÀ`, `CANZONI`, `PAESI`, `STORIA`), 30 secondi a
manche e banca da 360 domande (30 per categoria e livello). Il Cavallo è un
bonus diverso: otto domande flash su una categoria votata, premio del bar,
nessun punto. La riga «Cavallo 8 manche» nella roadmap del 30/11 confondeva le
due voci.

**Cosa cambia.** Nessun punto al Cavallo: sarebbe una regola nuova, non N-36.
La voce si chiude sull'Azzardo, dove i tetti sono quelli decisi dopo N-38
(±500 a manche, ±4000 di round) e non i vecchi +1500/−1000. Il Cavallo resta
coperto da N-51 per l'ingresso.

**Test.** `azzardo-rules.spec.ts` fissa `AZZARDO_MANCHES = 8` e i moltiplicatori
di perdita; `AzzardoPayloadTest` controlla 8 domande, le quattro categorie e
**due domande per categoria** in ogni fascia di difficoltà.

### N-51 — Cavallo: attesa e ingresso dedicati

**Stato nel codice.** `CavalloBonus` parte in `Phase.INTRO`, ma il template non
ha un blocco per quella fase: dopo 2500 ms passa direttamente a `CATEGORY`.
L'utente vede il tabellone vuoto con «VIA» e la votazione già aperta.

**Cosa cambia.** L'ingresso ha quattro secondi dichiarati (`CAVALLO_INTRO_SECONDS`),
un pannello dedicato con titolo, spiegazione e conto alla rovescia, e solo
dopo parte la votazione. La ripresa da checkpoint conserva la fase `INTRO` e
il tempo residuo. N-04 (una domanda per squadra) e la pausa restano invariati.

**Test.** `cavallo-bonus.component.spec.ts`: all'avvio la fase è `INTRO`, il
pannello `.cav-intro` è a schermo e il conto parte da 4; dopo 4 secondi si
passa a `CATEGORY`. La ripresa da `INTRO` tiene il tempo residuo.

### N-49 — Casino: la pallina torna a suonare — **fatto**

**Causa.** Il giro non usava il campione della pallina: a ogni separatore
chiamava `playTick()`, cioè il tic della classifica, mentre
`playRouletteTicks()` restava senza chiamanti. La posa chiamava già
`playRouletteLanding()`, ma il giro era muto del suo suono. F-34 aveva tolto
il clip a lunghezza fissa per non lasciarlo suonare dopo l'arresto.

**Cosa cambia.** `ROULETTE_TICKS_MS = 8000` (durata del campione). Il clip
parte una volta sola quando l'animazione entra negli ultimi otto secondi, cioè
sulla frenata vera, e finisce con la pallina nel vano; lì scatta
`playRouletteLanding()`. Niente più `tick` generico nel Casino, e la pausa
continua a fermare gli effetti già in onda.

**Test.** `casino-bonus.component.spec.ts` 10/10. Playwright
`N-49: la pallina del Casino suona` (TV + regia + 3 telefoni, backend reale):
spia su `AudioService.play`, primo giro intero, verifica `rouletteTicks`,
`rouletteLanding` e l'assenza di `tick`. **1/1 verde**.

---

# Giro dell'1/12 — casi limite di pausa e layout

## N-48 — overlay Arena a venti squadre, senza scorrimento

**Causa.** L'overlay era una colonna unica larga 720 px. A venti squadre le
righe, il titolo e la nota superavano i 720 px di altezza: l'overlay andava in
scorrimento e sul televisore l'ultima parte della classifica restava fuori.

**Cosa cambia.** `arena.component.css`: `.arena-scoreboard` passa a una griglia
`repeat(2, minmax(0, 1fr))`, larga fino a 1180 px, con gap orizzontale di 10 px.
Le venti righe diventano dieci per colonna; ordine e podio restano quelli della
classifica. Rimossa anche `.survivor.place-3`, che non aveva più un nodo.

**Test.** `arena.component.spec.ts` 5/5 a 4/8/10/14/20. La misura di layout in
Chromium a 1280×720, con CSS e markup reali e i font dell'app, dà 20 righe,
`scrollHeight = clientHeight = 720`, nessuno scorrimento orizzontale e fondo del
tabellone a 617 px. Commit `e4c9b21f`.

## N-49 — la pausa non perde più il tick

**Causa, prima parte.** Il tick veniva marcato come avviato nello stesso
istante in cui si chiamava `playRouletteTicks()`. Se la pausa era già attiva,
l'audio rifiutava il campione ma il flag restava `true`: alla ripresa il tick
non partiva più.

**Causa, seconda parte.** La pausa della TV chiama `freezeSpin()` e cancella il
`requestAnimationFrame` prima che lo `step` successivo possa vedere
`pause.isPaused`. Registrare l'offset nel ramo di pausa dello `step` non
funzionava: quel ramo non veniva raggiunto. Il punto va preso nell'hook
`spinSuspend`, che scatta prima della cancellazione del frame.

**Cosa cambia.** `14b70875`: la partenza del tick è condizionata a
`!this.pause.isPaused`; se la pausa arriva proprio all'ingresso degli ultimi
otto secondi, il tick parte alla ripresa. `fcd83460`: `spinSuspend` salva
`sim - ticksStartedAt`; al frame successivo alla ripresa il campione riparte
dall'offset con `playRouletteTicks(..., offsetSeconds, true)`. `restart` salta
la distanza minima fra eventi, perché è una ripresa e non un secondo tick.
`SoundPlayer` e `AudioService` accettano l'offset; gli altri chiamanti restano
invariati.

**Test.** `casino-bonus.component.spec.ts` 10/10, `audio.service.spec.ts`
13/13, `sound-player.spec.ts` 4/4. Playwright N-49 1/1: aspetta il primo tick,
mette in pausa per 1,2 s, riprende e verifica la seconda chiamata con
`restart: true` e `offsetSeconds > 0`, poi `rouletteLanding` alla posa.
Commit `14b70875`, `fcd83460`.

## B4 — lobby a venti squadre dentro i 720p

**Causa.** A venti squadre la lista a due colonne faceva dieci righe: l'ultima
finiva sotto il bordo di `.lobby`, che è alto quanto lo schermo e ha
`overflow: hidden`. Il test non lo vedeva perché misurava `.lobby-teams` e non
la scena intera. La colonna del QR era già al limite anche con poche squadre:
a 1280×720 il QR da `44vh` più i padding portava la griglia a 733 px contro i
720 disponibili.

**Cosa cambia.** `game.component.html`: oltre quattordici squadre
`.lobby-teams` riceve `.many`. `restyle.css`: `.lobby-teams.many` passa a tre
colonne (a venti, sette righe invece di dieci; a quindici e sedici evita
l'ottava riga) e, sotto `max-height: 840px`, lobby e QR si compattano — padding
`1.2vh 3vw`, gap `.6vh`, sezione QR `10px 16px`, codice `min(39vh, 34vw)`.
La soglia copre anche i 768p delle TV HD. La striscia decorativa ruotata resta
ritagliata e non entra nella misura: il suo `scrollHeight` di 737 px è un falso
positivo, non contenuto tagliato.

**Test.** `e2e/liste-squadre.spec.ts`: `readLobby` restituisce anche il
riquadro di `.central-action.full-screen.lobby`; per ogni squadra controlla
che i quattro lati restino dentro il bordo della scena. La suite M-03 è
**5/5** a 4/8/10/14/20 squadre, 1280×720. Il caso 16 squadre, eseguito a parte
per la soglia delle tre colonne, è **1/1**. Commit `4e22dfb8`, pushato in
fast-forward con `adfe3769..4e22dfb8`.

**Verifiche d'insieme del giro.** `npm test` 1050 passati, 2 saltati, uscita 0;
build frontend verde; Playwright N-49 1/1 e `liste-squadre` 5/5
(4/8/10/14/20) per B4; `git diff --check` pulito. `audit:design` esce 2 per i
due anti-pattern preesistenti in `remote.component.css`, nessun nuovo rilievo.
La misura Arena non è una partita con venti telefoni: è il layout dell'overlay
con il CSS e il markup del componente. La lobby B4 invece è stata provata con
venti telefoni veri nella suite Playwright.

## T-3 — Speed Rush e Arena: lo stato finale non torna più «in attesa»

**Stato attuale.** In Speed Rush `submitSpeedAnswer` svuotava la prova e, se la risposta aveva `finished`, non impostava alcun esito: il telefono ricadeva su «Preparazione prova...». Dopo un refresh il server non restituiva la prova a chi aveva già tagliato il traguardo. In Arena `ARENA_ELIMINATED` è un evento volatile: dopo un refresh il telefono non trovava il flag, lo snapshot con `roundType: ARENA` lo rimetteva in `VOTING` e chiedeva una nuova domanda; `ROUND_ENDED` cancellava comunque `arenaEliminated`. La card aveva testo diverso nei due percorsi («SEI FUORI» / «SEI FUORI DALL'ARENA»), nessuna posizione/punti e l'icona 💀.

**Cosa cambia.** `SpeedRushService` aggiunge `total`, `rank` e `points` al progresso (e `rank`/`total` al risultato finale); `task` restituisce il progresso di chi ha già finito, così il refresh non perde l'esito. `remote.component.ts` salva l'esito (`CORSA TERMINATA`, posizione, tempo, punti), gestisce `SPEED_RUSH_RESULT`, mantiene la card a round chiuso e la azzera solo al round successivo. Per Arena `ArenaMode` salva il checkpoint dopo l'eliminazione e passa posizione/punti; il telefono rilegge `eliminatedPlayers` dal checkpoint (`applyArenaCheckpoint`), unifica la card in «ELIMINATO DALL'ARENA» con «N° su M», punti e icona ◎, e disabilita le risposte. La posizione Arena è `totale - indice di uscita`; quella Speed è quella calcolata dal server sul tempo di fine.

**Test.** `remote.component.spec.ts` T-3: Speed chiuso (3° su 12, 12,4 s, +500 punti, resta dopo `ROUND_ENDED`) e refresh con `task` già `finished`; Arena con evento + checkpoint (2° su 3, +30 punti, nessuna domanda riaperta, resta dopo `ARENA_ENDED`/`ROUND_ENDED`). `arena.mode.spec.ts`: il callback di eliminazione porta posizione e totale. `SpeedRushBasketServiceTest`: il progresso espone `total` e il risultato espone `rank`/`total`. Build frontend verde.

**Prova Playwright (T-3, 4/8/20 telefoni).** `e2e/t3-speed-arena.spec.ts` con `e2e/t3-speed-solver.ts` apre TV e telefoni veri, chiude davvero Speed Rush rispondendo alle microprove fino al traguardo e verifica la card con `1° su N`, tempo e `IN ARRIVO`; poi la TV chiude la corsa, arriva `+800 PUNTI` e un refresh conserva tutto. Per Arena la TV apre il round 10 della scaletta simulata con il normale `startNewRound`, quindi la card arriva dal flusso vero senza checkpoint costruito a mano; una sola squadra esce, mostra `N° su N` e `0 PUNTI` prima e dopo il refresh, e l'uscita è forzata dal mode TV via distanza nel cerchio, quindi passa dallo stesso callback e dallo stesso checkpoint dell'inattività (la prova non attende il timer). Poi il round viene chiuso sul server e il round 11 fa partire Speed Rush. La verifica è **3/3 in 3,8 minuti**; nessun endpoint di test è stato aggiunto al prodotto.
