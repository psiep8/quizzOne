# CACCIA AL TESORO — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 23:20–23:55 |
| Fix | 8 dicembre 2026 — BUG-CACCIA-01, BUG-CACCIA-02, BUG-CACCIA-03 e BUG-CACCIA-04 corretti e verificati (`caccia-sonda.spec.ts`, `caccia.spec.ts`) |
| Risoluzioni | TV 1280×720 · telefoni 390×844 (le altre tre risoluzioni: solo route, vedi sotto) |
| Dati | `dati/caccia.json`, `dati/caccia-sonda` (console), `dati/caccia-montecilfone.log`, `dati/caccia-termoli.log` |
| Banco | quattro telefoni Playwright, lobby E2E reale (`/e2e/games/{id}/bonus/CACCIA/hand` + `/caccia/begin`), mappa Palata |

## Cosa è stato eseguito

- Avvio della Caccia con la mano E2E (lobby + 4 giocatori), ingresso dei quattro telefoni in `/caccia/play`, scelta personaggio, «ENTRA IN LOBBY», avvio, joystick trascinato per 4 s, pausa e ripresa.
- Mappa Palata: edifici, strade, luoghi, avatar, classifica, cronaca, 6 tesori, timer 3:00.
- Prova del pulsante TEST LOCALE «CACCIA»: dopo il fix **parte e resta in scena** (vedi BUG-CACCIA-01); verificata di nuovo con `caccia-sonda.spec.ts`.
- Due mappe nuove: Montecilfone (fallita) e Termoli (generata), vedi `MAPPA-CACCIA.md`.
- Palata ripristinata; nessun dato OSM nel commit.

## Bug

### BUG-CACCIA-01 — BLOCCANTE — FLUSSO — CORRETTO
**Dove:** regia (scheda TEST LOCALE) · **Riproduzione originale:** 2/2.

**Passi**
1. Aprire `/admin`, abbinare la regia.
2. Premere il bonus CACCIA nella scheda TEST LOCALE.
3. Guardare la TV per 9 s.

**Atteso:** la scena Caccia si apre e resta aperta come per gli altri bonus.

**Osservato:** la console TV registra `[BONUS] startBonus {type: CACCIA}` e subito dopo `BONUS_STARTED` e `BONUS_ENDED`; la TV resta `mode = null`, `phase = QUESTION`, testo vuoto. Il bonus si chiude da solo perché il solo `ADMIN_START_BONUS` non costruisce la mano/lobby: serve il percorso E2E (`/e2e/games/{id}/bonus/CACCIA/hand` + `/caccia/begin`), che infatti funziona. Prima del fix, dal pannello della regia la Caccia non era quindi avviabile in prova.

**Evidenza originale (dato storico, prima del fix):** output della sonda `e2e/autotest/caccia-sonda.spec.ts` con `BONUS_STARTED`/`BONUS_ENDED` e `tv.mode=null`. Lo screenshot `img/caccia-sonda/avvio-tv-1280x720.png` è stato riscritto dal giro di verifica e mostra la scena Caccia aperta.

**Causa e correzione (8 dicembre 2026).** La scena Caccia monta prima che
`POST /caccia/start` abbia creato la lobby: la prima lettura di
`/caccia/state` è un segnaposto `phase: "FINE"` con `players: []` e `found: []`.
`CacciaTvComponent.segnalaFine()` lo scambiava per una partita conclusa,
emetteva `finished` e la TV chiudeva il bonus. Ora un FINE **senza squadre e
senza tesori** non chiude più il bonus: la scena resta in scena e riceve LOBBY,
INTRO e PLAY appena il server li pubblica.

**Verifica:** `caccia-sonda.spec.ts` passato (33,7 s): `tv.bonus = true`,
`tv.bonusType = "CACCIA"`, testo TV con «CACCIA AL TESORO», nessun
`BONUS_ENDED`; `caccia.spec.ts` passato (1,4 min, quattro telefoni, joystick e
pausa); unit `caccia-tv.component.spec.ts` → «uno stato FINE vuoto non chiude il
bonus». Screenshot aggiornato: `img/caccia-sonda/avvio-tv-1280x720.png`.

### BUG-CACCIA-02 — ALTA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Passi:** avviare la Caccia e guardare la TV nella fase di lobby/intro.

**Atteso:** la lobby sparisce quando parte il bonus (come previsto dal commento in `game.component.html`: «Un bonus è in scena: la lobby non deve coprirla»).

**Osservato:** la lobby (QR, «SCANSIONA PER GIOCARE», «PROVA DEL TELEFONO») resta visibile **sopra** l'intro della Caccia: i riquadri dei quattro telefoni coprono le scritte «SI SPENGONO LE LUCI / CACCIA AL TESORO» e il testo delle regole. Due schermate sovrapposte, illeggibili.

**Evidenza:** screenshot `img/caccia/01-lobby-tv-1280x720.png`.

**Causa e correzione (8 dicembre 2026).** L'ingresso scenografico del bonus arriva prima di `bonusActive()` e ha `z-index: 120`, mentre la lobby ne ha `9999`: il filtro della lobby guardava solo `bonusActive`, quindi QR e prova telefono restavano sopra l'intro. Ora la lobby si nasconde anche quando `bonusEntrance()` è in scena. Verificato con l'asserzione in `caccia-sonda.spec.ts` (se `app-bonus-entrance` è presente, `.lobby` ha 0 nodi) e con lo screenshot `img/caccia-sonda/ingresso-tv-1280x720.png`, che mostra il solo ingresso della Caccia.

### BUG-CACCIA-03 — ALTA — VISIVO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1 (390×844; le altre risoluzioni non provate).

**Osservato:** il contenitore `.telefono` misura `x=10..400` su un viewport di 390 px: **10 px tagliati a destra**. La scena di gioco è una striscia larga 390 e alta ~286 px, con grandi aree nere sopra e sotto; l'HUD («TEMPO 2:50», «TESORI 0», «PUNTI 0») è a 9–11 px. Il joystick e il riquadro «AIUTO FREDDO» si sovrappongono alla mappa.

**Evidenza:** `dati/campagna.json` → `cacciaRoute.layoutPhone.offenders` (`x=10..400`); screenshot `img/caccia/05-dopo-joystick-tel-390x844.png`.

**Causa e correzione (8 dicembre 2026).** Il telefono usava `width: min(100vw, …)` dentro una pagina con 10 px di padding per lato: su 390 px partiva a 10 e finiva a 400. Ora usa `100%` (10..380 su 390) e in fullscreen resta `100vw`. L'HUD è passato a pixel fissi (valori 16 px, etichette 11 px, nome 13 px): con i `rem` la radice più grande lo faceva troncare. BUSSOLA e AIUTO scendono a 40 px per non finire sotto la barra più alta. Misura E2E in `caccia.spec.ts`: `telefono` 10..380, `hudValue` 16, `hudLabel` 11. Restano le aree nere sopra e sotto in verticale: la scena è orizzontale e al primo tocco del joystick il telefono chiede lo schermo pieno.

### BUG-CACCIA-04 — MEDIA — TESTO — CORRETTO
**Dove:** telefono · **Riproduzione:** 4/4 telefoni.

**Passi:** aprire `/caccia/play`, scegliere DONNA, premere «ENTRA IN LOBBY» appena la pagina è pronta.

**Atteso:** il join parte quando il socket è pronto; se non lo è, l'errore sparisce al primo tentativo riuscito.

**Osservato:** il primo tap produce «Join non inviato: attendi la connessione.»; il tap successivo entra in lobby, ma **la scritta rossa resta per tutta la partita**, anche in PLAY. Nei quattro telefoni il join è passato solo al secondo o terzo tentativo.

**Evidenza:** `dati/caccia.json` → `lobby[]`, `dopoJoystick.phone.text`, `telefoni[]` (tutti con «Join non inviato»).

**Causa e correzione (8 dicembre 2026).** `entra()` scriveva l'avviso ma non lo cancellava mai, e non riprovava quando il socket si apriva dopo il tocco: il primo tap falliva e la scritta restava per tutta la partita. Ora il join si ritenta ogni 700 ms (e subito alla prima connessione riuscita) finché il socket lo accetta; al successo l'errore torna nullo, e anche una vista privata con `joined: true` toglie un avviso rimasto. **Verifica:** unit `caccia-play.component.spec.ts` 10/10 (retry e avviso rimosso dal server) e `caccia.spec.ts` 1/1: quattro telefoni entrati con `entrato: true` e `errore: null`, nessun «Join non inviato» in lobby né dopo il joystick. Nel test il click su ENTRA ha ora un timeout di 2 s, perché dopo il join il pannello cambia e il bottone sparisce.

### BUG-CACCIA-05 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** nella scena Caccia la TV mostra i pannelli «CACCIA AL TESORO · REGIA», «BONUS · DEBUG», «PARTITA / ATTO / FASE / GUARDIA / SERVER» e «CRONACA», che coprono la mappa. La TV del banco è aperta con `?debug=1`: **non ho verificato** se il pannello «REGIA» e la cronaca restino visibili anche senza debug. La cronaca in basso a sinistra resta comunque sopra la mappa e ne copre una parte.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Mappa Palata: edifici, strade, luoghi, curve di livello, etichette | OK |
| Quattro telefoni in lobby: il join ritenta da solo se il socket non è pronto | OK |
| Scelta personaggio (uomo/donna) e ingresso in lobby | OK |
| Avvio con `/caccia/begin` (200) e fase IN CORSO | OK |
| Timer 3:00, tesori 0/6, classifica a 4 | OK |
| Quattro avatar sulla mappa TV | OK |
| Joystick: trascinamento ricevuto, bussola e «FREDDO» aggiornati | OK (movimento non misurabile) |
| Pausa dalla regia: TV e telefoni in PAUSA, timer fermo | OK |
| Layout telefono senza scroll orizzontale/verticale | OK (nessun taglio: 10..380 su 390) |
| Console senza errori JS | OK |

## Non verificato / non verificabile

- **Raccolta tesori, X sulla mappa, selfie, fine tempo, punti nel registro:** non osservati (la prova si è fermata dopo il joystick e la pausa).
- **Camera e coerenza posizione telefono/TV:** non misurata.
- **Quattro telefoni su 360×640, 320×568, 412×915:** solo la route a 390×844 è stata misurata; le altre risoluzioni hanno solo lo screenshot della lobby.
- **Mappe Montecilfone/Termoli in gioco:** vedi `MAPPA-CACCIA.md` (Montecilfone fallita, Termoli generata ma non giocata).
