# CACCIA AL TESORO — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 23:20–23:55 |
| Risoluzioni | TV 1280×720 · telefoni 390×844 (le altre tre risoluzioni: solo route, vedi sotto) |
| Dati | `dati/caccia.json`, `dati/caccia-sonda` (console), `dati/caccia-montecilfone.log`, `dati/caccia-termoli.log` |
| Banco | quattro telefoni Playwright, lobby E2E reale (`/e2e/games/{id}/bonus/CACCIA/hand` + `/caccia/begin`), mappa Palata |

## Cosa è stato eseguito

- Avvio della Caccia con la mano E2E (lobby + 4 giocatori), ingresso dei quattro telefoni in `/caccia/play`, scelta personaggio, «ENTRA IN LOBBY», avvio, joystick trascinato per 4 s, pausa e ripresa.
- Mappa Palata: edifici, strade, luoghi, avatar, classifica, cronaca, 6 tesori, timer 3:00.
- Prova del pulsante TEST LOCALE «CACCIA»: **non parte** (vedi BUG-CACCIA-01).
- Due mappe nuove: Montecilfone (fallita) e Termoli (generata), vedi `MAPPA-CACCIA.md`.
- Palata ripristinata; nessun dato OSM nel commit.

## Bug

### BUG-CACCIA-01 — BLOCCANTE — FLUSSO
**Dove:** regia (scheda TEST LOCALE) · **Riproduzione:** 2/2.

**Passi**
1. Aprire `/admin`, abbinare la regia.
2. Premere il bonus CACCIA nella scheda TEST LOCALE.
3. Guardare la TV per 9 s.

**Atteso:** la scena Caccia si apre e resta aperta come per gli altri bonus.

**Osservato:** la console TV registra `[BONUS] startBonus {type: CACCIA}` e subito dopo `BONUS_STARTED` e `BONUS_ENDED`; la TV resta `mode = null`, `phase = QUESTION`, testo vuoto. Il bonus si chiude da solo perché il solo `ADMIN_START_BONUS` non costruisce la mano/lobby: serve il percorso E2E (`/e2e/games/{id}/bonus/CACCIA/hand` + `/caccia/begin`), che infatti funziona. Dal pannello della regia la Caccia non è quindi avviabile in prova.

**Evidenza:** output della sonda `e2e/autotest/caccia-sonda.spec.ts` (console `BONUS_STARTED`/`BONUS_ENDED`, `tv.mode=null`); screenshot `img/caccia-sonda/avvio-tv-1280x720.png`.

### BUG-CACCIA-02 — ALTA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Passi:** avviare la Caccia e guardare la TV nella fase di lobby/intro.

**Atteso:** la lobby sparisce quando parte il bonus (come previsto dal commento in `game.component.html`: «Un bonus è in scena: la lobby non deve coprirla»).

**Osservato:** la lobby (QR, «SCANSIONA PER GIOCARE», «PROVA DEL TELEFONO») resta visibile **sopra** l'intro della Caccia: i riquadri dei quattro telefoni coprono le scritte «SI SPENGONO LE LUCI / CACCIA AL TESORO» e il testo delle regole. Due schermate sovrapposte, illeggibili.

**Evidenza:** screenshot `img/caccia/01-lobby-tv-1280x720.png`.

### BUG-CACCIA-03 — ALTA — VISIVO
**Dove:** telefono · **Riproduzione:** 1/1 (390×844; le altre risoluzioni non provate).

**Osservato:** il contenitore `.telefono` misura `x=10..400` su un viewport di 390 px: **10 px tagliati a destra**. La scena di gioco è una striscia larga 390 e alta ~286 px, con grandi aree nere sopra e sotto; l'HUD («TEMPO 2:50», «TESORI 0», «PUNTI 0») è a 9–11 px. Il joystick e il riquadro «AIUTO FREDDO» si sovrappongono alla mappa.

**Evidenza:** `dati/campagna.json` → `cacciaRoute.layoutPhone.offenders` (`x=10..400`); screenshot `img/caccia/05-dopo-joystick-tel-390x844.png`.

### BUG-CACCIA-04 — MEDIA — TESTO
**Dove:** telefono · **Riproduzione:** 4/4 telefoni.

**Passi:** aprire `/caccia/play`, scegliere DONNA, premere «ENTRA IN LOBBY» appena la pagina è pronta.

**Atteso:** il join parte quando il socket è pronto; se non lo è, l'errore sparisce al primo tentativo riuscito.

**Osservato:** il primo tap produce «Join non inviato: attendi la connessione.»; il tap successivo entra in lobby, ma **la scritta rossa resta per tutta la partita**, anche in PLAY. Nei quattro telefoni il join è passato solo al secondo o terzo tentativo.

**Evidenza:** `dati/caccia.json` → `lobby[]`, `dopoJoystick.phone.text`, `telefoni[]` (tutti con «Join non inviato»).

### BUG-CACCIA-05 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** nella scena Caccia la TV mostra i pannelli «CACCIA AL TESORO · REGIA», «BONUS · DEBUG», «PARTITA / ATTO / FASE / GUARDIA / SERVER» e «CRONACA», che coprono la mappa. La TV del banco è aperta con `?debug=1`: **non ho verificato** se il pannello «REGIA» e la cronaca restino visibili anche senza debug. La cronaca in basso a sinistra resta comunque sopra la mappa e ne copre una parte.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Mappa Palata: edifici, strade, luoghi, curve di livello, etichette | OK |
| Quattro telefoni in lobby dopo il retry del join | OK |
| Scelta personaggio (uomo/donna) e ingresso in lobby | OK |
| Avvio con `/caccia/begin` (200) e fase IN CORSO | OK |
| Timer 3:00, tesori 0/6, classifica a 4 | OK |
| Quattro avatar sulla mappa TV | OK |
| Joystick: trascinamento ricevuto, bussola e «FREDDO» aggiornati | OK (movimento non misurabile) |
| Pausa dalla regia: TV e telefoni in PAUSA, timer fermo | OK |
| Layout telefono senza scroll orizzontale/verticale | OK (ma 10 px tagliati) |
| Console senza errori JS | OK |

## Non verificato / non verificabile

- **Raccolta tesori, X sulla mappa, selfie, fine tempo, punti nel registro:** non osservati (la prova si è fermata dopo il joystick e la pausa).
- **Camera e coerenza posizione telefono/TV:** non misurata.
- **Quattro telefoni su 360×640, 320×568, 412×915:** solo la route a 390×844 è stata misurata; le altre risoluzioni hanno solo lo screenshot della lobby.
- **Mappe Montecilfone/Termoli in gioco:** vedi `MAPPA-CACCIA.md` (Montecilfone fallita, Termoli generata ma non giocata).
