# quizzOne — V_FINALE 3 (06/12/2026) · cosa manca davvero + avvio del telefono rifatto

Riferimento: `main` a `4c6a2b4` (06/12 12:47), VERSION 4.0.0, tag `v4.0.0` (b4d24e0), **nessun tag v4.0.1**. Allegati di questo giro: `GUIDA-SERATA-LOCALE.md` (nuova guida da mettere in `docs/`) e `PRODUZIONE-PUB-2026-12-06.md` (piano di uscita per i bar). Regole invariate: un fix = un commit con test, mai `push --force`, niente soluzioni nei payload dei telefoni, `framesOver50 === 0`, stile AGENTS.md.

## 1. Cosa manca davvero (verificato su commit e registro)

**Chiuso dal 5/12:** T-7 onde del vinile; demo con componenti veri per Caccia/Musica/Casino e mano disegnata; mappa Caccia recuperata; manuale serata 12+12 pagine; PDF presentatore (5+5 pagine); tavola punteggi generata da `scoring-rules.ts`; 18 coppie di foto vere TV+telefono; README con galleria vera.

**Ancora aperto:**
| # | Voce | Stato reale |
|---|---|---|
| A | **Rossi della passata finale** | `C-4b` (TV ricaricata nella Caccia, rosso anche da solo, causa non scritta), `T-2` (rosso solo sul server statico), `N-10b` (budget frame, riprodotto anche senza T-7), `caccia:test` (ambiente: manca `shapely`). **Il registro dice «niente tag v4.0.1»: finché non è verde, non si tagga.** |
| B | **Tag v4.0.1 + push** | non fatto (dopo A). Dentro ci vanno T-7, demo, mappa, docs. Mai spostare `v4.0.0`. |
| C | **Manuale: «scheda per gioco»** | le foto stanno in **tavole** da 6, non accanto alla regola. Mancano le **schede a pagina** (descrizione · come si gioca · punteggi · foto TV+telefono) che avevo chiesto per **ogni gioco e bonus**. Verificare che **tutte** le 19 voci (13 giochi + 5 bonus + intro) abbiano le due foto: oggi 18 coppie. |
| D | **Demo su fotogrammi veri (6-bis)** | *non iniziato* (`demo-annotazioni.json`, sequenze, frecce, `foto:manuale`). |
| E | **Generatore tabelle** | mancano tempi, atti Timeline, secondi Bomba/Speed/Arena, Azzardo, livelli Ultima spiaggia (oggi a mano). |
| F | **`docs/ARCHITETTURA.md`**, potatura di `docs/screens/demo`, `screens/partita`, `screenshots`, immagini non citate; gruppo 6 «Allineamento e pulizia» **non iniziato**. |
| G | **Documenti che dicono il falso** | `SETUP-LOCALE.md` §8 e `DEPLOYMENT.md` §11 dicono «**Speed Rush è bloccato** in serata reale» e «Sette e Mezzo dopo l'atto 2»: **il codice oggi mette Speed Rush 3 volte in scaletta** e il Sette e mezzo è il bonus dell'atto 2. Verificare nel codice e correggere (o se è davvero bloccato, dirlo e togliere la voce dalla scaletta). |
| H | **Registro incoerente** | un titolo dice «Gruppi 2–7: nessuno iniziato» e sotto i gruppi 2–5 risultano fatti. Riscriverlo coerente. |
| I | **Karaoke**: manca l'audio (`.m4a`) in questo ambiente; **audio dei 30 spot e 80 brani**: miei, sul PC con i media. **N-42/N-43**: restano aperti. `apps/backend/mvnw` ha perso il bit eseguibile: ripristinare `chmod +x`/`git update-index --chmod=+x`. |
| J | **Nuovi lavori di questo giro (§2–§4)**: avvio telefono, guida locale, produzione. |

## 2. REFACTORING AVVIO TELEFONO + PROVA «SE FUNZIONA» (nuovo, priorità alta)
**Problema (da voi in sala):** il giocatore resta lì a chiedersi «**e mo che devo fare qua?**». Oggi (`remote.component.html`): nome → «PASSO 2 DI 2» (colore) → `app-button-test` (tocco, scelta, trascinamento, vibrazione, collegamento) → schermata «In attesa della prossima sfida…». Mancano: un percorso unico con i passi chiari, una prova che dica **davvero** se il telefono funziona, e una schermata d'attesa che spieghi cosa succede.

### 2.1 Un solo percorso, 4 passi, sempre visibili
Barra in alto **«1 NOME · 2 COLORE · 3 PROVA · 4 PRONTO»** con il passo attivo evidenziato. In ogni schermata: **una frase grande** («Scrivi il nome della tua squadra»), **un solo pulsante principale**, e sotto una riga **«Poi: …»** che dice cosa succede dopo. Testo ≥ 18 px, italiano semplice, niente gergo («STOMP», «WebSocket», «sessione»).
- **1 Nome** (+ foto facoltativa, chiaramente «facoltativa»). 2. **Colore** (già c'è). 3. **Prova** (§2.2). 4. **Pronto** (§2.3).
- Il passo si salva sul server (come già avviene per la prova): ricaricando si riprende da dove si era, **con la scritta «Riprendiamo da: PROVA»**.

### 2.2 La prova intelligente (15 secondi, parte da sola, saltabile se ok)
Non più una serie di test generici. **Controlli automatici** appena il telefono è connesso, ognuno con ✓ / ✗ e una riga di rimedio:
| Controllo | Come | Se fallisce |
|---|---|---|
| **Collegamento alla TV** | handshake WS + 5 ping, mostra la **latenza** (verde < 150 ms, giallo < 400, rosso ≥ 400) | «Il segnale è debole: avvicinati al router o passa ai **dati mobili**.» |
| **La TV ti vede** (il vero test) | la TV fa comparire il riquadro della squadra e il telefono chiede «**Guarda la TV: vedi il tuo nome?** SÌ / NO» | NO → «Riapri il link dal QR» + pulsante «Riprova» |
| **Tocco** | un solo pulsante grande «TOCCA QUI» | — |
| **Schermo acceso** | richiede il blocco dello spegnimento (wake lock) dove esiste | «Disattiva lo spegnimento automatico» (non bloccante) |
| **Vibrazione** | solo se supportata; **iPhone non la supporta: è ok, non è un errore** | «Non supportata: nessun problema» |
Il **trascinamento** e la **scelta** si provano **solo** se ancora usati da un gioco della serata (Timeline); altrimenti spariti. Se tutti i controlli obbligatori (collegamento, TV ti vede, tocco) sono verdi la schermata **passa da sola al passo 4** dopo 1 s. Un riepilogo con la lista dei ✓ appare 2 s, poi sparisce.
**Regia:** nella lobby e nel pannello admin ogni squadra ha un **semaforo**: ● pronta (prova superata, latenza buona) ● in prova ● problema (con il motivo breve). Il presentatore vede subito chi aiutare. Dato inviato al server: **nessun dato personale**, solo esito e latenza.

### 2.3 «Pronto»: cosa fare adesso (il fine di «e mo che devo fare»)
Schermata d'attesa **esplicativa**, mai solo uno spinner: «**Sei dentro, TAVOLO <nome>!** Guarda la TV: la serata parte quando il presentatore la avvia. ✓ Telefono pronto ✓ Collegato · **N squadre in sala**». Poi, quando il gioco parte:
- **Prima volta di ogni gioco:** una riga in alto sul telefono («**Tocca la risposta giusta**»), presa dalla stessa fonte della demo (`demo-scripts.ts`), che sparisce al primo tocco.
- Tra un gioco e l'altro l'attesa dice **cosa succede** («Classifica in TV», «Prossimo gioco: ARENA»), non «In attesa…».
- Pulsante fisso **«?  AIUTO»** che apre il manuale **già sulla pagina del gioco in corso**.
- **Se la connessione cade:** banner «Ti stiamo ricollegando… non toccare nulla», non il vecchio riallineamento muto.

### 2.4 Test e misure
- Unit: macchina a stati dei 4 passi (ricarica a ogni passo, passo salvato), valutazione latenza (soglie), regole di «pronta», vibrazione non supportata = ok.
- Playwright con **4/8/20 telefoni veri**: ogni telefono arriva a «PRONTO» in **≤ 30 s** dalla scansione (mediana), nessun telefono resta senza istruzione sullo schermo per più di 5 s; telefono ricaricato a metà prova riprende; latenza finta alta mostra il consiglio «dati mobili».
- Foto vere per **ogni passo** (nome, colore, prova ok, prova con problema, pronto) per manuale telefono, guida locale e presentatore.
- **Strumentazione** (dietro `?diag=1`, nessun dato personale): tempo per passo e abbandoni, per sapere alla prossima serata dove la gente si blocca.
- Stile AGENTS.md; nessun gradiente, glow, radius.

## 3. Guida serata locale (allegata `GUIDA-SERATA-LOCALE.md`)
Copiarla in `docs/GUIDA-SERATA-LOCALE.md`, cancellare `docs/AVVIO-SERATA-ADMIN.md` (assorbito) e puntare `SETUP-LOCALE.md` alla nuova guida (restano lì solo sviluppo e test). **L'AI deve verificare ogni frase sul gioco vero** (etichette **PARTITA #N**, **QR GIOCATORI**, **REGIA**, richiesta del segreto su `/tv`, scadenza 5 min, 5 tentativi → 1 min, `/admin?pair=`), correggere dove diverge e **aggiungere foto vere** (lobby con QR e codice, regia non abbinata, regia abbinata, lobby con squadre pronte). Aggiungere in PDF (`docs:pdf`) la versione stampabile della checklist (§12). Aggiungerla alla mappa dei documenti del README e a `check:docs`.

## 4. Produzione nei bar (allegato `PRODUZIONE-PUB-2026-12-06.md`)
Copiarlo in `docs/PRODUZIONE.md` e implementare **solo P-0 e P-1** (§8 del file): pagina `/` con i tre pulsanti, QR corto, script di collaudo contro URL, guida passo-passo, spec della dashboard; **non** costruire la dashboard (decisione D-P4 mia). P-2 (prova con 20 telefoni sul VPS) è da fare con me.

## 5. Decisioni mie (★ = default)
| # | Decisione | ★ | Scelta |
|---|---|---|---|
| D-P1 | bar senza internet | solo kit locale | {{ }} |
| D-P2 | chi pilota la TV | mio portatile/USB-C→HDMI o stick | {{ }} |
| D-P3 | dominio | `play.<dominio>` | {{ }} |
| D-P4 | dashboard ora o dopo 3 serate | dopo | {{ }} |
| D-P5 | media sul VPS, non nel repo | sì | {{ }} |
| D-T | tag v4.0.1 | solo a passata verde, con push | {{ }} |

## 6. Ordine di lavoro
1. §1-A rossi (C-4b, T-2, N-10b, ambiente `shapely`) e G/H (documenti falsi, registro) · 2. §2 avvio telefono (commit: stati+prova, controlli, regia/semaforo, attesa esplicativa, aiuto, foto) · 3. §1-C schede per gioco e foto mancanti, §1-D demo su fotogrammi veri, §1-E/F · 4. §3 guida locale · 5. §4 produzione P-0/P-1 · 6. passata finale unica, **tag v4.0.1 e push** solo se verde, `chmod +x` di `mvnw`.

---
# PROMPT DA INCOLLARE ALL'AI (nuova chat)
```
Leggi docs/fix/REGISTRO-V10.md e RIEPILOGO-V-FINALE-3-2026-12-06.md (mettilo in docs/fix/) con GUIDA-SERATA-LOCALE.md e PRODUZIONE-PUB-2026-12-06.md. Regole: un fix = un commit con test, niente push --force, non spostare il tag v4.0.0, niente soluzioni nei payload dei telefoni, framesOver50 = 0, stile AGENTS.md. Mie scelte: D-P1 {{ }}, D-P2 {{ }}, D-P3 {{ }}, D-P4 {{ }}, D-P5 {{ }}, D-T {{ }} (vuote = ★).
Ordine: (1) rossi della passata finale: C-4b (scrivi la causa, TV ricaricata nella Caccia), T-2 sul server statico, N-10b, caccia:test (shapely: documenta l'installazione o lo skip esplicito), apps/backend/mvnw eseguibile; correggi SETUP-LOCALE e DEPLOYMENT che dicono Speed Rush bloccato e Sette e Mezzo dopo l'atto 2 (verifica nel codice cosa è vero) e riscrivi il registro coerente. (2) Refactoring dell'avvio del telefono come da §2: percorso unico in 4 passi sempre visibili (nome, colore, prova, pronto), una frase grande e un solo pulsante per schermata, prova intelligente automatica (latenza WS con soglie, la TV ti vede con conferma SI/NO, tocco, wake lock non bloccante, vibrazione non supportata = ok, trascinamento solo se serve), semaforo per squadra nella lobby e in regia, schermata Pronto che spiega cosa succede, riga di istruzione alla prima volta di ogni gioco dalla stessa fonte della demo, pulsante AIUTO che apre il manuale sulla pagina del gioco, banner di ricollegamento. Test unit e Playwright con 4/8/20 telefoni (mediana <= 30 s a PRONTO), foto vere di ogni passo, strumentazione dei tempi dietro ?diag=1 senza dati personali. (3) Manuale della serata: una scheda a pagina per ogni gioco e bonus (descrizione, come si gioca, punteggi, foto TV+telefono accanto alla regola), tutte le 19 voci con due foto; demo su fotogrammi veri (6-bis); generatore tabelle completo (tempi, atti, secondi, Azzardo, Ultima spiaggia); ARCHITETTURA.md; potatura immagini e cartelle vecchie. (4) Copia GUIDA-SERATA-LOCALE.md in docs/, verifica ogni frase sul gioco vero, correggi, aggiungi foto vere e il PDF della checklist, elimina AVVIO-SERATA-ADMIN.md e aggiorna i rimandi. (5) Copia PRODUZIONE-PUB in docs/PRODUZIONE.md e fai solo P-0 e P-1 (pagina / con tre pulsanti, QR corto, collaudo contro URL, guida VPS+Caddy+backup, spec della dashboard senza implementarla). (6) Passata finale unica; solo se verde tag v4.0.1 e push. Se qualcosa non si chiude scrivi cosa e perché nel registro. Finisci ciò che inizi.
```
