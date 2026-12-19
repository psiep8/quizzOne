# MUSICA — collaudo autonomo

> **Regole cambiate il 10 dicembre 2026.** Ogni manca si ascolta per **30
> secondi di fila**: nei primi 8 s il brano è molto storpiato (filtro chiuso a
> 450 Hz, bassi in più, riverbero e ondeggiamento), si apre fino a 20 s e torna
> pulito entro 28-30. **Non ci sono tagli né pause:** la prenotazione resta
> aperta per tutti i trenta secondi. Se la risposta è sbagliata il brano
> riprende da dove si era fermato. Il brano giusto
> vale **+200** in qualunque punto; una risposta sbagliata a voce (brano, titolo
> o autore) costa **−50**. Il reveal è di sedici secondi di brano pulito (NF-02), poi il brano sfuma in 1,8 s, c'è 1,5 s di respiro col letto d'atto e il brano dopo entra in 0,3 s. La TV, prima delle bolle dei temi, tiene i dieci
> temi fermi per quattro secondi.
>
> **Audio della banca.** I file `.m4a` non sono versionati. Con
> `npm run scarica:musica` si scaricano le anteprime Deezer da 30 s per tutti i
> brani mancanti; il rapporto è in `dati/musica-scaricata.json`. I file restano
> locali.

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` · banca audio rifatta il 10 dicembre 2026 |
| Data | 7 dicembre 2026, 22:35–23:35 · test media 8 dicembre 2026, 01:14–01:15 · banca reale 10 dicembre 2026 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (musica), `dati/mirati-musica.json`, `dati/musica-media.json`, `dati/media-generati.json` |
| Regia | `/admin` + TEST LOCALE, quattro telefoni Playwright |
| Media | **386/386 anteprime reali da 30 s** (Deezer, m4a) · `musica-audio.mjs --require` OK · 5/5 avviate in Chromium |

## Cosa è stato eseguito

- Round MUSIC dal TEST LOCALE, 5 manche, quattro telefoni, con prenotazione, risposta giusta, risposta sbagliata, nessuna prenotazione, refresh del telefono.
- Campagna completa a 1280×720 e telefoni a 360×640, 320×568, 412×915.
- Misure di layout e stile, screenshot TV/telefono per lobby, estrazione, categoria, ascolto, prenotazione, reveal.
- Verifica dati: 386 brani, 53 Colonne sonore con `work`, 30 Pubblicità con `campaign`, undici temi (tre epoche e otto famiglie).

## Test media (10 dicembre 2026)

- `npm run check:musica-audio -- --require` → **386 brani, 0 file mancanti** (exit 0).
- `npm run check:musica-soluzioni` → **53 Colonne sonore con opera e tipo, 30 Pubblicità con marca e campagna** su 386 brani (exit 0).
- `node scripts/banche/scarica-audio-musica.mjs` ha riempito la banca con le **anteprime Deezer da 30 s** convertite in m4a AAC 128k; il rapporto è in `dati/musica-scaricata.json`. I tre brani che la ricerca non trovava (Succession, Blue Bird, Che coss'è l'amor) sono entrati dopo il confronto a parole chiave.
- Prova di riproduzione in Chromium sui file veri (`UFO Robot`, `Certe notti`, `Viva la Vida`, `Hotline Bling`, `Più bella cosa`): `duration 30`, `currentTime` che avanza, `error null`, nessun 404. Non è l'E2E completo del round, ma è la clip vera che parte.
- `npm run test --workspace quizzone-fe -- --include='src/app/features/games/song/**/*.spec.ts'` → **231/231** insieme a TV e punteggi, dopo il filtro continuo e la prenotazione unica.

Le clip sono anteprime reali, non toni di prova. I media non sono versionati (`static/media/` è in `.gitignore`): senza distribuirli, un ambiente nuovo torna ai 404. `npm run scarica:musica` li ricrea.

## Bug

### BUG-MUSICA-01 — ALTA — TESTO/FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1 round, 4/4 telefoni, per tutta l'estrazione categoria (~8 s).

**Passi**
1. Avviare MUSIC dal TEST LOCALE.
2. Guardare il telefono mentre la TV mostra «ESTRAZIONE IN CORSO» e la categoria che cambia.
3. Alle 9,9 s, 11,1 s, 12,4 s il telefono dice «⏸️ IN PAUSA — Il presentatore riprende tra poco».

**Atteso:** il telefono dice «In attesa della categoria» o equivalente; la partita non è in pausa (la TV non mostra pausa e il timer non è fermo).

**Osservato:** il telefono mostra il cartellino **IN PAUSA** durante l'estrazione. Chi guarda il telefono crede che la serata sia ferma. Lo stesso cartellino compare nella transizione da un gioco all'altro (vedi `TRASVERSALI.md`, BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `musica.fasi[2..5].phone.text`; screenshot `img/musica/fase03-tv-1280x720.png` e `img/musica/fase03-tel-390x844.png`.

**Causa:** la TV apre il round e, mentre estrae la categoria e legge la domanda, tiene ferma la scadenza con una pausa tecnica (`holdRoundDeadline`). Lo snapshot del server dice `paused: true` e il telefono lo legge come una pausa della sala. La TV non manda `GAME_PAUSED`, quindi nessuno la corregge.

**Stato 8/12:** corretto. Il telefono applica la pausa dello snapshot solo se il round è già annunciato (`announced`); prima del via resta in attesa neutra. Una pausa vera del presentatore arriva con `GAME_PAUSED` e resta visibile. Verificato dal test unitario remote «BUG-MUSICA-01: la pausa tecnica dell intro non mostra IN PAUSA» e da `musica-5-manche.spec.ts`, che controlla il telefono dal click sulla scaletta fino alla scena: nessun «IN PAUSA».

### BUG-MUSICA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Atteso:** testo TV ≥ 40 px e nessuna etichetta tagliata.

**Osservato:** 26 nodi sotto i 40 px nella schermata (etichette del tabellone, «MANCA 0/5», «ASCOLTO 1°», «VALORE 200 PT»), il badge «TV» in alto a destra misura 12 px e copre la card della categoria. Layout senza scroll e senza elementi fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.layoutTv1280.smallText`; screenshot `img/musica/fase05-tv-1280x720.png`.

### BUG-MUSICA-03 — BASSA — VISIVO
**Dove:** telefono · **Riproduzione:** 4/4 risoluzioni.

**Osservato:** 5–6 nodi sotto i 16 px a ogni risoluzione («ROUND 1/40» 9,9 px, «REMOTE» 9,6 px, «MANUALE» 9,3 px, «Guarda la TV…» 11,5 px). Nessuno scroll orizzontale/verticale, nessun elemento fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.telefoni[].layout.smallText`.

### BUG-MUSICA-04 — MEDIA — FLUSSO — CORRETTO (duplicato di BUG-TRASV-01)
**Dove:** telefono · **Riproduzione:** 1/1 al cambio gioco.

**Passi:** finire MUSIC e avviare Indovina chi; guardare il telefono per i primi 8 s.

**Atteso:** il telefono passa a Indovina chi quando la TV cambia gioco.

**Osservato:** per ~7 s il telefono resta su MUSIC/«IN PAUSA»; la TV è già su «RICONOSCI LA CELEBRITÀ?». Se il giocatore tocca il vecchio pulsante, il server risponde 409. Vale per tutte le transizioni (BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `indovina-chi.fasi[0..3]`.

**Stato 8/12:** corretto con `ROUND_INTRO` ai telefoni appena la scaletta avanza; verificato da `transizioni.spec.ts` (3–5 ms) e dai test unitari di remote/game.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio TEST LOCALE: TV su MUSIC in 4,5 s, telefoni in prenotazione | OK |
| Estrazione categoria e passaggio al tabellone | OK |
| Prenotazione: un solo vincitore per manche (PREN-A, PREN-C, PREN-D) | OK |
| Prenotazione ripetuta dallo stesso telefono: non crea una seconda prenotazione | OK |
| Risposta giusta: +200 (PREN-C, manche 2) | OK |
| Risposta sbagliata a voce: −50 punti (regola `musicPointsFor`) | OK |
| Nessuna prenotazione: nessun malus | OK |
| Refresh del telefono dopo la prenotazione: lo stato «Sei PRENOTATO!» resta | OK |
| Tutti e 9 i temi presenti nel catalogo; Pubblicità con campagna, Colonne sonore con opera | OK (dati) |
| 386/386 anteprime reali presenti (`check:musica-audio --require`) | OK |
| 5/5 file veri caricati e avviati in Chromium: 30 s, `currentTime > 0`, nessun errore | OK |
| Prenotazione aperta per tutti i 30 s, senza tagli né seconde aperture | OK (test unitari) |
| Sbagliato: il brano riprende dal punto e toglie 50 punti | OK (test unitari) |
| Layout: nessuno scroll orizzontale/verticale a 1280×720, 390×844, 360×640, 320×568, 412×915 | OK |
| Console senza `pageerror`; nessuna soluzione nei frame dei telefoni | OK |

## Non verificato / non verificabile

- **Versione giusta per ogni brano:** Deezer restituisce l'anteprima della versione più vicina (remaster, live, cover omonima); non ho ascoltato una per una tutte le 386 clip.
- **Curva ascoltata in sala:** la curva 450 Hz → 3,5 kHz → 18 kHz è verificata sui nodi Web Audio e sulla registrazione; l'ascolto in una sala vera con il pubblico non è stato fatto.
- **Due squadre che prenotano quasi insieme:** la prova mirata non è arrivata a due prenotazioni contemporanee (il banco si è fermato sulla Ruota). La regola «un solo vincitore» è verificata, l'ordine in caso di contemporaneità no.
- **Prenotazione a gioco chiuso / squadra scollegata durante la prenotazione:** non provate.
- **Copertura live degli undici temi:** richiede riavvio del backend con `QUIZZONE_MUSIC_THEME`; verificati a livello dati.
