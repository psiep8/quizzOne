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

**Ancora aperto: la Caccia all'atto 3 non è in scaletta.** Manca
`BonusType.CACCIA`, il suo slot in `BONUS_AFTER_ACT`, il ciclo di vita
(ingresso, avvio, durata, stop, pausa/ripresa, refresh e riconnessione), i
punti nel registro, e il Casino unico con 7 manche da collegare a TV,
telefoni, backend e demo. Senza il codice dei consumatori (TV, telefono,
sim, E2E) cambiare `BONUS_AFTER_ACT` romperebbe build e serata: le regole
pure sono il primo pezzo, non l'ultimo.
