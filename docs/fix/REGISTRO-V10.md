# Registro del giro v10 — 4 dicembre 2026

> **Versione di gioco 3.9.1.** Il piano è
> `docs/fix/RIEPILOGO-FINALE-2026-12-04-v10.md`; il giro v9 è in
> `docs/archive/RIEPILOGO-DEFINITIVO-2026-12-03-v9.md`.
> Una voce per fix: stato, cosa cambia, come si prova a mano.

## Decisioni (D-1 … D-7)

| # | Decisione | Mia scelta | Effetto |
|---|---|---|---|
| D-1 | Durata della Caccia in serata | **5 minuti + 1 di regole** (★) | vale per il §4, non ancora costruito |
| D-2 | Punti della Caccia | **solo bonus, nessun malus**; tesori 100 (scontati) / 200 (impegnativi) / 500 (rarissimi); cumulabili, mai negativi; premi in mappa = **2 × partecipanti**; i premi non raccolti alla scadenza si perdono; monete disegnate sulla mappa e «yeaaaaa» sul telefono al ritiro | il tetto per squadra non è 1000: è la somma dei tesori raccolti, tutta positiva |
| D-3 | Bonus dell'atto 5 | **Casino numero** (★): si fonde con il Casino dell'atto 3, nulla da spostare | `CASINO_FIVE` + `CASINO_NUMBER` → un solo `CASINO` a 7 manche |
| D-4 | Numero di tesori e tema della mappa | **come ora** (★): tema scelto in regia, ≥ 8 tesori | resta invariato |
| D-5 | Brani Pubblicità non verificabili | **scartare e sostituire** (★) | un brano senza campagna verificata non entra |
| D-6 | Tag finale | **sì, con push alla fine** | tag annotato **e push** solo dopo i test finali, mai `push --force` |
| D-7 | LTS di Java e Node | **ultima LTS verificata sulle fonti ufficiali alla data** (★) | da fare nel §6, non a memoria |

## Chiuso in questo giro

| Voce | Commit | Prova |
|---|---|---|
| M-1 rigenerazione idempotente | `f5d06960` | `musica-idempotente.test.mjs` (4), `audit-banche --ci` |
| M-3 round con opere distinte | `f5d06960` | `audit-musica.test.mjs` (10) |
| M-2 45 opere «Colonne sonore» | `5ca19412` | `check:temi`, `musica-temi.test.mjs` (5) |
| M-4 8 difficili in Pop e Latino | `5ca19412` | `musica-temi.test.mjs` (5), `audit-banche --ci` |

**M-1 — la rigenerazione non perde l'opera.**
`tagga-musica.mjs` riscriveva `music-themes.json` dai soli tag di
`musica-catalogo.json`, che non ha `work`/`workKind`: le 45 opere del tema
sparivano. Ora le soluzioni si leggono dal catalogo (fonte), altrimenti dal file
già prodotto; una soluzione fuori dal suo tema è un errore; senza opera in
nessuno dei due posti il generatore **fallisce** invece di pubblicare un brano
senza domanda. Se i brani non cambiano, il file resta identico byte per byte
(`generatedAt` compreso). La prova lavora su una banca finta in una cartella
temporanea (`PUBGAME_MUSIC_CATALOG` / `_MEDIA` / `_OUT`), senza toccare la banca
vera.

**M-3 — il round chiede opere distinte.** `audit-banche --ci` ora pretende un
round completo (2 hit + 2 medi + 1 difficile) con **cinque opere diverse**, non
solo cinque artisti: due brani dello stesso film nel round si svelerebbero. I
temi attesi si ricavano dalle epoche e dalle famiglie dichiarate nel file, non da
un numero fisso.

**M-2 / M-4 — i numeri.** «Colonne sonore» passa da 18 a 45 brani (27 nuovi,
opera e tipo/anno verificati uno per uno); Pop e Latino passano da 1 a 8
difficili. La banca va da 236 a 277 brani. L'audio resta locale: i file `.m4a`
non sono versionati, e i controlli sui file restano «salta con avviso» in CI.

## Aperto, e perché

| Voce | Perché resta aperta |
|---|---|
| §3 Pubblicità (30 spot virali, 2006–2026) | Serve un tema nuovo «Pubblicità» con campagne verificate **e** il codice: domanda «Da quale pubblicità?», reveal della campagna, campagna mai nei payload dei telefoni (`cleanValue`), test e Playwright. Le campagne le ho trovate nelle liste mensili di TV Sorrisi e Canzoni (2020–2024) e in Billboard per gli spot iPod; il codice non l'ho toccato: una metà del tema senza l'altra non si gioca. |
| §4 Caccia all'atto 3 e Casino unico all'atto 5 | È il cambio più grande: `BonusType.CACCIA`, `planBonusSlots`, ciclo di vita, refresh/riconnessione, punti nel registro col tetto di D-2, funzioni pure e tabella max/min **prima** della UI, demo, manuali, TEMPI, sim e Playwright. Non l'ho iniziato: lasciarlo a metà cambierebbe la scaletta della serata per tutti i round senza una via di ritorno. |
| N-36 (Cavallo 8 manche per categoria) | Va **dimostrato con un test**, non a parole: la logica dell'Azzardo/Cavallo non l'ho toccata e la verifica non è stata fatta. |
| B3 (dettagli, N-07b / N-42 / N-43) | Restano solo diagnostica: la causa non è riprodotta, quindi restano aperti. |
| §6 4.0.0, LTS, allineamento, tag (D-6) | La regola è «prima finire i fix, poi versione e allineamento». I fix qui sopra sono aperti, quindi `VERSION` resta 3.9.1 e non ho toccato manuali né CHANGELOG. Il push del tag (D-6) resta alla fine. |

## Test di questo giro

| Comando | Esito |
|---|---|
| `node scripts/audit-banche.mjs --ci` | **OK** (0 doppioni, 0 segnalazioni, 0 celle vuote) |
| `node --test scripts/checks/audit-musica.test.mjs` | **10/10** |
| `node --test scripts/checks/musica-idempotente.test.mjs` | **4/4** |
| `node --test scripts/checks/musica-temi.test.mjs` | **5/5** |
| `node scripts/checks/docs.mjs` | **ok** (38 documenti vivi) |
| `node scripts/checks/musica-temi.mjs` | ok: 277 brani, 10 temi, 3 serate simulate verdi |

## Aggiornamento serale — 4 dicembre 2026

**Verifica sulle fonti dei 41 brani nuovi (27 opere + 14 difficili).**
Confermati: Bamboléo 1987 (singolo 12 luglio 1987; Wikipedia/Nonesuch),
California 2002 (Phantom Planet, sigla di The O.C.; Wikipedia), Blue Bird
2008 (Ikimonogakari, terza sigla di Naruto Shippuden; Wikipedia),
The Simpsons Theme 1989 (Danny Elfman; Wikipedia), Succession (Main Title
Theme) 2018 (Nicholas Britell; Wikipedia), Mission: Impossible 1966 (Lalo
Schifrin, serie 1966-1973; Wikipedia), The Pink Panther Theme 1963 (Henry
Mancini; Wikipedia), Danza Kuduro 2010 (Don Omar e Lucenzo; Wikipedia).
Corretti due anni sbagliati: **Toxic 2003 → 2004** (singolo 12 gennaio
2004) e **La Camisa Negra 2004 → 2005** (singolo 24 gennaio 2005). Le altre
associazioni sono quelle note (opera, tipo, anno) e non sono state smentite:
restano, ma non le ho trovate tutte su una fonte nella stessa ricerca.

**Nessun brano senza audio.** `npm run check:musica-audio` elenca i brani
senza file; con `--require` fallisce. In questo clone i file `.m4a` non ci
sono (277 su 277 in avviso): è il comportamento voluto, la modalità della
serata è `--require`. Test: `musica-audio.test.mjs` (4).

**§4 — ripresa del flusso, funzioni pure prima della UI.**
`scoring-rules.ts`: `CASINO_MANCHES = 7`, `CASINO_NUMBER_MANCHES = 3`,
`casinoManchePoints`, `casinoSevenManchesPoints` (massimo 1500; il numero
paga 1000 una volta sola) e `BONUS_CASINO` in `BONUS_SCORING`. Per la
Caccia (D-2): `CACCIA_TREASURE_POINTS` 100/200/500, `cacciaTeamPoints`
(solo somma, mai negativa), `cacciaPrizesFor` = 2 × partecipanti,
`BONUS_CACCIA`. Tabella in `docs/PUNTEGGI-MASSIMI-MINIMI.md`. Test:
`scoring-bonus-flusso.spec.ts` (8).

**M-5 — Caccia all'atto 3 e Casino unico a 7 manche in scaletta.**
`BonusType` è ora `KARAOKE`, `SETTE_E_MEZZO`, `CACCIA`, `CAVALLO`,
`CASINO`: i due tipi del Casino sono fusi in uno solo (D-3) e
`BONUS_AFTER_ACT` mette la Caccia all'atto 3 e il Casino all'atto 5.
`planBonusSlots` sceglie per la Caccia uno slot il cui round successivo
non sia un gioco in tempo reale (Bomba, Arena, Speed Rush, Tennis,
Biglie) e ripiega sul seme solo se l'atto non ne ha nessuno. Aggiornati
tutti i consumatori: ingressi (`bonus-entrances.ts`, con tre ingressi
Caccia), audio (`BONUS_ENTRANCE_TYPES`), schermata d'ingresso, manuale,
demo, pannello admin, banco di prova (`/bonus-preview`), TV e il Casino
`SEVEN` (quattro puntate, poi numero scelto una volta e tre girate).
La Caccia in TV è **la mappa vera**, dentro lo stage del bonus:
`app-caccia-tv` con `gameIdOverride` e `embedded`, avviata sul server con i
tavoli della serata (mappa `palata`, 300 secondi, punti attivi), pausa e
ripresa che passano da `caccia/pause` e `caccia/resume`, e chiusura del
bonus alla FINE del server con i punti di tutte le squadre. Nel bonus la
TV non riscrive la classifica generale (il tabellone Caccia la
sostituirebbe con i soli tavoli della mappa): i punti si sommano una volta
sola alla chiusura. Dopo un refresh la caccia in corso viene ripresa, non
riavviata. Test: `caccia-tv.component.spec.ts` (12, con FINE, pausa e
nessuna scrittura del tabellone) e `game.component.spec.ts` (167, con
avvio, ripresa, punti e STOP). Test: `schedule-bonus.spec.ts` (8, con
slot e adiacenza), `casino-bonus.component.spec.ts` (12, con sette
manche e prima puntata sul colore), `bonus-preview.component.spec.ts`
(9), `timings-consistency.spec.ts` (3), `round-manager.service.spec.ts`
(17). `ng test` 1139 pass, `test:sim` 78/78, `check:docs` ok.

**M-7 — ripresa del Casino durante le girate del numero.** `applyResume`
non riapre più il voto alla sesta e alla settima manche: se la manche è
del numero e la scelta è già stata fatta, la TV rigira e basta. Se il
numero era già uscito, la ripresa rigira verso lo stesso numero e non
paga due volte. Test: `casino-bonus.component.spec.ts` (14).

**M-8 — mappa della regia e caccia senza tavoli.** La mappa del bonus
non è più `palata` nel codice: `CacciaRegiaService` (`core/services`) la
salva quando la regia la sceglie nel pannello admin e la TV la legge da
lì, con la prima mappa di `index.json` come ripiego. La scelta è salvata
sul server (`GET`/`POST /games/caccia/regia` su `StateBlobService`) e
quindi vale anche se la TV è su un altro dispositivo; la copia nel browser
resta solo per l'avvio senza rete. Una Caccia con zero tavoli collegati non va più in scena: si
salta come il Karaoke senza testi (atto chiuso e ricordato, round che
continua) sia all'avvio diretto sia nel flusso degli atti. Test: `CacciaRegiaMapTest` (3, scelta salvata sul server e
sopravvissuta a un riavvio), `caccia-regia.service.spec.ts` (5, con
server, memoria e avvio senza rete) e `game.component.spec.ts` (173).
`mvn test` 296 pass, `ng test` 1147 pass, `check:docs` ok.

**N-09 — banco di prova del Karaoke.** `?karaoke-demo=1` apriva il bonus ma
si fermava su «TEMPO SCADUTO»: senza telefoni collegati nessuno prenotava e
il verdetto non arrivava mai. Ora in prova il banco prenota da solo il primo
tavolo libero (con tavoli finti se non ce ne sono) e la TV mostra i pulsanti
CORRETTO/SBAGLIATO anche senza `?regia=1`. Seconda causa: la lobby a tutto
schermo restava sopra il bonus (si vede solo con `phase === 'IDLE'`) e
copriva i pulsanti — ora sparisce quando un bonus è in scena. Giro completo
fatto a mano con `?karaoke-demo=1`: cinque manche, prenotazione, sbagliato
che riapre il microfono, corretto con punti, classifica finale. Test:
`karaoke-bonus.component.spec.ts` 10 (prenotazione finta anche dopo uno
sbagliato, manche senza telefoni) e `game.component.spec.ts` (lobby che non
copre il bonus). `ng test` 1151 pass, `test:sim` 78, `check:docs` ok.

**N-07b — la causa del «tick infinito».** Il ticchettio non è un loop:
`AudioService.playTick()` è un **colpo singolo** (`play('tick')`), mentre la
diagnostica campionava solo i loop (`channelSnapshot()` + `stuckTickLoops`),
quindi il caso non poteva mai comparire e `AudioService.startClock()` non è
chiamato da nessuno. Ora i colpi andati a segno si ricordano in
`AudioService.recentTicks()` e `tickStorm` scrive nel registro un ticchettio
ripetuto (≥ 6 colpi in 5 s) senza conto alla rovescia né classifica, come i
loop. Il caso della raffica non è stato visto in sala: la diagnostica adesso
può vederlo. Test: `diagnostic-log.spec.ts` (11), `audio.service.spec.ts`
(14), `game.component.spec.ts` (172). `ng test` 1156 pass, `test:sim` 78,
`check:docs` ok.

**Fonti dei brani nuovi — secondo giro.** Confermati con fonte: He's a
Pirate 2003 (AllMusic, 22 luglio 2003), Married Life 2009 (sito di
Giacchino e AllMusic, 26 maggio 2009), A Whole New World 1992 (AFI
Catalog e MusicBrainz), Yo Home to Bel-Air 1990 (prima come sigla NBC;
il singolo è del 1992), La Bamba 1958 (ottobre 1958), Take On Me (prima
versione ottobre 1984, hit internazionale 1985: il catalogo tiene il
1985 della versione conosciuta). Confermati anche: Hedwig's Theme 2001 (colonna sonora, 30 ottobre
2001), Raiders March 1981 (I predatori dell'arca perduta), Danger Zone
1986 (singolo 24 aprile 1986), Now We Are Free 2000 (Gladiator, 25
aprile 2000), Torn 1997 (singolo 27 ottobre 1997), La Copa de la Vida
1998 (9 marzo 1998), Vivir Mi Vida 2013 (26 aprile 2013). The Avengers
(2012) e Cornfield Chase (Interstellar, 2014) restano quelli del film
di uscita. **Nessun brano scartato in questo giro: nessuna fonte ha
smentito un anno.** Restano da passare al setaccio le altre voci del
catalogo (277 brani), una per una, nella stessa forma.
