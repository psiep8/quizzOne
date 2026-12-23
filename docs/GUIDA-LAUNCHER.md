# Guida al Launcher

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

Il Launcher è il programma del PC della serata. Attiva il kit, scarica e
verifica i file, accende server e tunnel, apre la TV a schermo intero e apre la
regia. Non contiene il gioco: lo avvia in modo controllato.

Il pacchetto pubblicato è per **Windows x64** ed è senza firma. Su Windows
compare l'avviso SmartScreen: **Altre informazioni** → **Esegui comunque**. Su
macOS e Linux si avvia da sorgente (`cd apps/launcher`, `npm install`,
`npm start`).

La regia si chiama anche **admin**: è il pannello da cui il presentatore comanda
la serata. Il Launcher la configura da solo, senza segreti da digitare (vedi
sezione 6). Le regole e i pulsanti sono in [`PANNELLO-ADMIN.md`](PANNELLO-ADMIN.md).

---

## 1. In una pagina

1. Sul sito, con il codice ricevuto per e-mail, attiva il kit e copia il
   **codice kit** (6 caratteri).
2. Scarica il Launcher dal sito e aprilo.
3. Incolla il codice kit e premi **ATTIVA**.
4. Premi **SCARICA TUTTO / AGGIORNA** e aspetta il 100%.
5. Fai il pre-volo: **AVVIA SERVER E TUNNEL**, poi **GIOCA**. La prova audio
   del PC è facoltativa; controlla l'audio della TV dopo averla aperta.
6. Sulla TV premi **APRI LOBBY**. Sulla destra compare il QR **Regia** con il
   codice a 6 cifre: premi **APRI REGIA** (sul PC) oppure inquadra il QR dal
   telefono del presentatore.
7. Le squadre inquadrano il QR **Giocatori**. In regia premi **▶️ PARTI**.

---

## 2. Cosa serve

| Cosa | Note |
| --- | --- |
| PC Windows x64 | 8 GB di RAM, alimentatore collegato, circa 3 GB di disco liberi per il kit |
| TV collegata al PC | Cavo HDMI (consigliato) o cast; risoluzione 1920×1080; audio sulla TV |
| Internet | Per attivare il kit, scaricare i file e avviare il tunnel |
| Telefono di regia | Quello del presentatore, carico |
| Telefoni delle squadre | Stessa rete Wi-Fi del PC oppure dati mobili con tunnel attivo |

Il Launcher non chiede account e non manda telemetria. L'unico dato sul PC sono
il kit attivato e i file della serata.

---

## 3. Prima di aprire il Launcher

### 3.1 Attivare il kit sul sito

1. Apri `https://quizzone.party/kit` (pagina **Kit**).
2. Scrivi la tua e-mail: ricevi un **codice a 6 cifre** (vale 15 minuti).
3. Inserisci il codice e premi **Attiva il kit**.
4. Il sito mostra il **Codice del kit**: 6 caratteri (per esempio `ABC234`),
   **senza 0 né 1**. Questo è il codice da usare nel Launcher, non quello
   dell'e-mail. Conservalo: serve alla prima apertura e vale per 3 dispositivi.

### 3.2 Scaricare il Launcher

1. Nella stessa pagina **Kit** (dopo l'attivazione) compare **Scarica il
   Launcher**.
2. Scarica lo zip e scompattalo in una cartella a piacere.
3. Avvia `quizzOne Launcher.exe`. Se Windows mostra **Protezione del PC**,
   scegli **Altre informazioni** → **Esegui comunque**.

---

## 4. Il pannello del Launcher

La finestra ha cinque riquadri numerati più gli avvisi. In basso a destra il
piede mostra lo stato: `server acceso/spento · tunnel acceso/spento ·
sospensione bloccata/libera`.

### 4.1 · Kit

- **Codice kit**: incolla il codice di 6 caratteri e premi **ATTIVA**. Il
  Launcher scambia il codice con il sito e scarica il manifest.
- Sotto compaiono **Kit**, **Dispositivo** (identificativo abbreviato) e
  **Token** (data di scadenza). Il token si rinnova da solo con il codice kit:
  non serve rifare nulla.

### 4.2 · Pacchetti

- La tabella elenca i pacchetti del manifest con peso e numero di file.
- **SCARICA TUTTO / AGGIORNA** scarica i file mancanti o cambiati, con
  ripresa dopo una caduta di rete. La barra mostra la percentuale e i byte.
- **RIPARA** ricontrolla gli hash e riscarica solo i file rotti.
- Un file incompleto resta `.part` e non diventa mai definitivo.
- Serve **ATTIVA** prima di scaricare.

### 4.3 · Pre-volo

L'elenco mostra ✓ (ok), ✗ (bloccante) o un avviso. **GIOCA** si accende solo
quando i controlli bloccanti sono verdi: Manifest, Pacchetti, Rete (sito
raggiungibile), Server di gioco e Spazio disco.

| Controllo | Tipo | Come si risolve |
| --- | --- | --- |
| Manifest, Pacchetti | bloccante | **SCARICA TUTTO** o **RIPARA** |
| Rete | bloccante | Controlla la connessione a internet |
| Server di gioco | bloccante | **AVVIA SERVER E TUNNEL** |
| Spazio disco | bloccante | Libera spazio |
| Prova audio sul PC | avviso | Facoltativa: **PROVA AUDIO PC** e spunta **Ho sentito il beep sul PC**. Dopo **GIOCA**, verifica l'audio dalla TV |
| Secondo schermo | avviso | Collega la TV (la TV e la regia useranno lo stesso schermo) |
| Immagini e mappe | avviso | Il gioco parte, ma controlla la cartella media |
| Tunnel per i telefoni | avviso | Senza tunnel i telefoni devono stare sulla stessa Wi-Fi |

Pulsanti: **PROVA AUDIO PC** (beep di sistema sul PC; l'audio TV si verifica
dopo averla aperta), **AVVIA SERVER
E TUNNEL**, **RIFAI CONTROLLI**, **GIOCA**, **FERMA**. Solo **AVVIA SERVER E
TUNNEL** spegne e riaccende l'infrastruttura; **FERMA** ferma server, tunnel e
finestre TV/regia.

### 4.4 · Inquadra

- **Giocatori**: QR da far inquadrare alle squadre; sotto c'è l'indirizzo.
  Con il tunnel attivo è un indirizzo `https://…` e funziona anche con i dati
  mobili; senza tunnel resta l'indirizzo della rete locale.
- **Regia**: QR e codice a 6 cifre per abbinare il telefono del presentatore,
  più il pulsante **APRI REGIA** che apre il pannello sul PC, già abbinato.
- **Rete di riserva**: gli indirizzi IP locali del PC, da usare se il tunnel
  non risponde.

### 4.5 · Se qualcosa non torna

- **DIAGNOSTICA**: salva un file JSON e un testo con stato, versioni, esito del
  pre-volo e coda dei log. Token, firme e segreti sono oscurati.
- **BACKUP**: copia stato, manifest, configurazione, database e media in
  `backup/`. I backup vecchi ruotano.
- **APRI CARTELLA**: apre la cartella dati del Launcher.
- **APRI IL SITO**: apre `https://quizzone.party` nel browser.

---

## 5. Accendere la serata, passo per passo

1. Collega il PC alla TV con HDMI e imposta lo schermo esteso (Windows
   `Win+P` → *Estendi*), risoluzione 1920×1080 e audio sulla TV.
2. Apri il Launcher. Se è la prima volta: codice kit → **ATTIVA**.
3. **SCARICA TUTTO / AGGIORNA**: aspetta il 100%. Se il disco è pieno o la rete
   cade, il download riprende da dove era rimasto.
4. **AVVIA SERVER E TUNNEL**: il piede passa a `server acceso`. Se il tunnel non
   parte, il Launcher lo scrive negli avvisi e resta la rete locale.
5. **GIOCA**: la TV si apre a schermo intero sul secondo schermo (se c'è) in una
   finestra browser app separata (Chrome o Edge, profilo `tv-profile`) e mostra
   la lobby. Non usare Firefox e non tenere la TV in una scheda né ridotta a
   icona: con la regia davanti l'audio deve restare attivo. In regia il banner
   dice **Audio TV: ATTIVO** o **Audio TV: BLOCCATO (tocca la TV)**.
6. Sulla finestra TV premi **APRI LOBBY**: nasce la partita **PARTITA #N**. Il
   Launcher aggiorna da solo i QR e il codice della regia (ogni 2 minuti).
7. Apri la regia: **APRI REGIA** dal Launcher (finestra sul PC, già abbinata)
   oppure inquadra il QR **Regia** dal telefono del presentatore.
8. Fai inquadrare il QR **Giocatori** alle squadre. Ognuna fa nome, colore,
   prova del telefono e arriva a **SEI IN SALA**.
9. In regia controlla **PARTITA #**, **Dispositivi online** e **Prova dei
    pulsanti**, poi premi **▶️ PARTI**.

In TV la regia non mostra più il QR: si apre solo dal Launcher o dal telefono
del presentatore con il QR del Launcher. Il codice dura 5 minuti, vale una
volta sola e dopo 5 tentativi sbagliati la partita blocca l'abbinamento per
1 minuto. Il Launcher genera un codice nuovo da solo.

---

## 6. Configurare la regia (admin)

Non c'è nulla da impostare a mano: il Launcher crea da solo il segreto di regia
al primo **AVVIA SERVER E TUNNEL** (lo salva in `stato.json`, con permessi
stretti) e apre la TV con quel segreto. Per questo:

- la TV nasce già come **regia**: vedi **APRI LOBBY** e nessuna richiesta di
  codice;
- il Launcher legge la partita attiva dal server e chiede lui il codice a 6
  cifre;
- **APRI REGIA** apre `/admin?pair=<codice>`: il pannello è già abbinato;
- sul telefono del presentatore basta inquadrare il QR **Regia** (o aprire
  `/admin` e scrivere le 6 cifre mostrate dal Launcher). La regia ricorda il
  dispositivo: ricaricare la pagina non chiede un nuovo codice.

### 6.1 Primi controlli in regia

1. **PARTITA #** uguale al numero mostrato dalla TV.
2. **Round aperto: no** prima di iniziare.
3. **Dispositivi online** sale man mano che le squadre entrano.
4. **🗂️ CATEGORIE & TIMELINE**: accendi le categorie che vuoi giocare.
5. **🧪 PROVA DEI PULSANTI**: ogni telefono deve risultare pronto.
6. Audio: in TV premi **ATTIVA AUDIO** (deve diventare **AUDIO ATTIVO**) e
   controlla il volume.

### 6.2 Pulsanti principali

| Pulsante | Cosa fa |
| --- | --- |
| **▶️ PARTI** | Avvia il round successivo |
| **⏸️ PAUSA / RIPRENDI** | Ferma timer e input, poi riprende dallo stesso punto |
| **🏆 MOSTRA CLASSIFICA** | Anticipa la classifica in TV |
| **PAUSA ATTO** | Pausa lunga tra un atto e l'altro |
| **↺ RIVEDI INTRO** | Rimostra la presentazione |
| **Bonus** (Karaoke, Sette e Mezzo, Caccia, Cavallo, Casino) | Lancia il bonus dell'atto; di solito parte da solo in TV |
| **✖️ CHIUDI BONUS** | Chiude il bonus in corso |
| **✅ CORRETTO** / **❌ SBAGLIATO** | Decide la risposta nei giochi a voce o prenotati |
| **🎬 DEMO** | Apre in TV la spiegazione di un gioco, senza toccare la partita |
| **📷 FOTO, POSTER, DIPLOMI** | Selfie dei tavoli, poster e diplomi |

Le regole complete, i riquadri e gli errori comuni sono in
[`PANNELLO-ADMIN.md`](PANNELLO-ADMIN.md).

---

## 7. Impostazioni avanzate

Di norma non servono. Il Launcher usa `https://quizzone.party` e la porta
**8080**; si può cambiare il sito (per esempio per una prova locale) solo dal
file `config.json` nella cartella dati, a Launcher chiuso:

```json
{ "v": 1, "sito": "https://quizzone.party", "porta": 8080 }
```

Se la porta 8080 è occupata, cambia `porta` (per esempio 18080) e riapri il
Launcher. Sul firewall di Windows consenti la porta sulla rete privata se vuoi
usare l'indirizzo locale di riserva.

Cartella dati (Windows): `%LOCALAPPDATA%\quizzOne`. Contiene:

| Voce | Contenuto |
| --- | --- |
| `kit/` | Core scaricato: server, frontend, runtime, strumenti |
| `server/` | Database e dati della serata |
| `media/` | Media generati (se presenti) |
| `log/` | `server.log` e `cloudflared.log` |
| `backup/` | Copie di sicurezza automatiche |
| `stato.json` | Kit attivato, token dispositivo, segreto di regia (protetto) |
| `manifest.json` | Ultimo manifest verificato |
| `config.json` | Sito e porta |
| `diagnostica.json` | Ultima diagnostica salvata |

---

## 8. Fine serata

- Premi **FERMA** oppure chiudi la finestra del Launcher: server e tunnel si
  fermano, le finestre TV e regia si chiudono, la sospensione torna libera e
  il Launcher salva un backup.
- Per un backup in più premi **BACKUP**.
- Se qualcosa non ha funzionato, premi **DIAGNOSTICA** e conserva il file:
  non contiene token, segreti o e-mail.

---

## 9. Se qualcosa non va

| Sintomo | Cosa fare |
| --- | --- |
| Windows blocca il Launcher | **Altre informazioni** → **Esegui comunque** (non è firmato) |
| ATTIVA non si accende o rifiuta il codice | Il codice kit ha 6 caratteri e non contiene 0 né 1; non è il codice dell'e-mail |
| Download interrotto o file danneggiato | **SCARICA TUTTO / AGGIORNA** riprende; **RIPARA** riscarica solo i file rotti |
| GIOCA spento | Guarda il pre-volo: manca un controllo bloccante (pacchetti, rete, server o spazio) |
| Server non parte | Porta 8080 occupata: cambia `porta` in `config.json`; oppure controlla `log/server.log` |
| Tunnel non parte | Resta la rete locale: il QR Giocatori usa l'IP del PC; controlla internet e riprova con **AVVIA SERVER E TUNNEL** |
| Il telefono non apre il QR | Stessa Wi-Fi del PC o tunnel attivo; spegni i dati mobili se usi il Wi-Fi; evita la rete ospiti del locale |
| La regia non si apre | Premi **APRI REGIA** dal Launcher; da telefono inquadra il QR Regia aggiornato, oppure scrivi le 6 cifre |
| Codice regia rifiutato | È scaduto o già usato: leggi il codice nuovo nel Launcher; dopo 5 errori attendi 1 minuto |
| La TV non si vede | Schermo esteso (`Win+P`); la TV si apre sul secondo schermo, altrimenti sul primo |
| Nessun suono | Controlla uscita audio e volume TV, poi **ATTIVA AUDIO** nella TV; in regia leggi **Audio TV: ATTIVO / BLOCCATO (tocca la TV)**; tieni la TV in una finestra separata, non ridotta a icona (Firefox non è supportato: servono Chrome o Edge) |
| La TV si chiude o si blocca | In Launcher premi **GIOCA**: la TV si riapre e riprende dal server |
| PC riavviato a metà | Riapri il Launcher, **AVVIA SERVER E TUNNEL**, **GIOCA**; i telefoni rientrano |

Altri rimedi in [`RISOLUZIONE-PROBLEMI.md`](RISOLUZIONE-PROBLEMI.md) e
[`GUIDA-SERATA-LOCALE.md`](GUIDA-SERATA-LOCALE.md).

---

## 10. Uso da riga di comando

Senza interfaccia (per esempio su un PC senza schermo) si usa la CLI nella
cartella `apps/launcher`:

```bash
node cli.mjs aiuto
node cli.mjs attiva ABC234
node cli.mjs scarica
node cli.mjs ripara
node cli.mjs preflight --audio
node cli.mjs diagnostica
node cli.mjs backup
```

La CLI fa le stesse operazioni del pannello tranne aprire TV e regia. Dettagli
in [`apps/launcher/README.md`](../apps/launcher/README.md).
