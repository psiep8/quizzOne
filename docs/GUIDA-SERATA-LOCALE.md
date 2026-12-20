# Guida alla serata in locale

> **Versione di gioco 4.0.8 ·  18 dicembre 2026.** Sostituisce
> `docs/AVVIO-SERATA-ADMIN.md` e i §5–§7 di `docs/SETUP-LOCALE.md` (che restano
> per sviluppo e test). Una serata = **1 PC**, **1 TV**, **1 rete**, **N
> telefoni**, **1 telefono di regia**.
>
> **Stato 7 dicembre 2026.** Il Launcher Windows x64 e il core con
> `cloudflared` 2026.12.0 sono pubblicati; l'avvio headless su dati puliti è
> verificato. Per la prima serata resta consigliato il percorso locale qui
> descritto finché non c'è una prova su un PC Windows fisico; stato in
> [`STATUS.md`](STATUS.md).

La checklist stampabile è **[`checklist-serata.pdf`](checklist-serata.pdf)**
(anche in [`checklist-serata.html`](checklist-serata.html)). I pulsanti sono in
[`PANNELLO-ADMIN.md`](PANNELLO-ADMIN.md), le frasi in
[`PRESENTATORE.md`](PRESENTATORE.md).

---

## 0. In una pagina

1. Il PC fa girare tutto (server + gioco).
2. La TV mostra **solo** la pagina `/tv`.
3. Le squadre entrano col QR su `/play`.
4. Il presentatore comanda da un telefono su `/admin`, abbinato con un **codice
   a 6 cifre mostrato dalla TV**.
5. Tutto sta sulla **stessa rete**: stesso Wi-Fi o router, mai la rete ospiti
   del locale con isolamento client.

```text
        ┌───────── stessa rete (router / hotspot) ─────────┐
  PC (server + browser) ──HDMI/cast──▶ TV   (/tv)
        │
        ├── telefoni squadre  (/play?game=<id>)     ← QR sulla TV
        └── telefono regia    (/admin?pair=<codice>) ← QR REGIA sulla TV
```

---

## 1. Cosa serve

| Cosa | Note |
| --- | --- |
| PC portatile (Windows/macOS/Linux) | 8 GB RAM, alimentatore collegato, **sospensione disattivata** |
| TV con **HDMI** + cavo (3–5 m) | meglio del cast: nessun ritardo, nessuna rete in mezzo |
| Rete | **router tuo** (ideale, cavo fra PC e router) oppure **hotspot del PC**; mai la rete ospiti del pub |
| Telefono di regia | quello del presentatore, carico |
| Docker Desktop **oppure** Node/Java | vedi §3; Docker è il modo consigliato |
| Segreto di regia | `CONTROL_SECRET`, ≥ 32 caratteri; non darlo ai giocatori |
| Multipresa e cavo di rete di scorta | sì, serve |

---

## 2. Prima (il giorno prima, a casa)

1. **Aggiorna e prova** dallo stesso PC della serata: almeno `npm run build`
   e un avvio completo. I test completi sono `npm test`.
2. **Segreto di regia**: `openssl rand -hex 32` (Windows senza openssl:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`),
   incollalo in `deploy/.env` → `CONTROL_SECRET=`. Salvalo nel gestore di
   password.
3. **Prova con i telefoni veri**: almeno 3 telefoni + il telefono di regia, di
   marche diverse (iPhone e Android).
4. **IP fisso** (solo con router tuo): prenota l'IP del PC nel DHCP e scrivilo
   sul manuale.
5. **Backup**: `npm run db:backup`. I file finiscono in `backups/`, fuori dal
   repository.

---

## 3. Accendere il gioco

### Modo A — Docker (consigliato)

```bash
cp deploy/.env.test.example deploy/.env      # una volta sola
# apri deploy/.env e imposta CONTROL_SECRET=...
docker compose -f deploy/docker-compose.test.yml --env-file deploy/.env up -d --build
```

Aperto in `http://<IP-del-PC>:8080`. Per fermare:

```bash
docker compose -f deploy/docker-compose.test.yml --env-file deploy/.env down
```

I dati restano nel volume. Se la 8080 è occupata: `TEST_PORT=18080` in
`deploy/.env` e usa quel numero ovunque.

### Modo B — npm (sviluppo)

```bash
npm install
npm run dev
```

Il comando stampa l'indirizzo del PC e quello per i telefoni. Aggiungi l'IP a
`ALLOWED_ORIGINS` **prima** di avviare (`http://<IP>:4200`). Con npm la porta è
**4200** invece di 8080.

**Trovare l'IP del PC:** Windows `ipconfig` → *Indirizzo IPv4* · macOS
`ipconfig getifaddr en0` · Linux `hostname -I`.
**Windows:** consenti la porta 8080 (reti private) nel firewall.

**Controllo:** apri `http://localhost:8080/health` (npm: `:4200/health`): deve
rispondere `{"status":"ok"}`. Se non risponde, il gioco non è pronto.

---

## 4. La rete (il punto che rovina più serate)

| Soluzione | Quando | Come |
| --- | --- | --- |
| **Router tuo** (consigliato) | sempre, se puoi portarlo | PC al router **con cavo**, telefoni sul suo Wi-Fi; Wi-Fi a 5 GHz se i telefoni lo vedono; nome rete corto, password semplice |
| **Hotspot del PC** | non hai un router | Windows: *Impostazioni → Rete → Hotspot mobile*; macOS: *Condivisione Internet*. Windows accetta di norma **8 dispositivi** (da verificare sul PC): con più squadre serve il router |
| Wi-Fi del locale | **evitare** | spesso ha *client isolation*, captive portal, banda scarsa: i telefoni non vedono il PC |

Regole: tutti sulla **stessa rete** (telefoni compresi: spegni i dati mobili se
il Wi-Fi è quello giusto); il **PC non si connette al Wi-Fi se può stare in
cavo**; se un telefono non apre la pagina, è la rete, non il gioco (prova da un
altro telefono).

---

## 5. Collegare la TV

> **La TV va su una finestra/monitor a parte (aperta dal Launcher).** Se usi una
> sola finestra con due schede, tieni la TV in una finestra separata e non
> ridurla a icona. Il Launcher apre la TV in una finestra browser app (Chrome o
> Edge) con profilo separato `tv-profile` e i flag che impediscono al browser di
> rallentarla quando la regia è in primo piano. **Firefox non è supportato per
> la TV**: non accetta questi flag; usa Chrome o Edge (su Windows Edge è già
> presente).

### 5.1 HDMI (consigliato)

1. Cavo HDMI dal PC alla TV; sorgente HDMI giusta.
2. Windows `Win+P` → **Solo secondo schermo** (o *Duplica*); macOS:
   Impostazioni → Schermi.
3. Risoluzione **1920×1080**.
4. **Audio sulla TV**: Windows → Audio → uscita TV; alza il volume della TV; il
   browser non deve essere muto.
5. **Overscan**: se QR, contatore o dock sono tagliati, TV su `Just Scan` /
   `Screen Fit` / `1:1`; altrimenti zoom del browser 80–90%.
6. Browser a **schermo intero (F11)**, sospensione e screensaver **disattivati**.
   Se usi il Launcher, la finestra TV si apre già a schermo intero sul secondo
   schermo; non ridurla a icona e non spostarla in una scheda.

### 5.2 Screen cast (se non hai cavo)

| Metodo | Esito | Note |
| --- | --- | --- |
| **Chromecast / Google TV**: Chrome → *Trasmetti → Trasmetti schermo* | ok per le prove | ~0,2–1 s di ritardo: **Biglie, Arena, Bomba e Speed Rush possono apparire in ritardo**; scegli *schermo intero*, non scheda; audio: spunta *condividi audio* |
| **Miracast** (Windows `Win+K`) / **AirPlay** (Mac, Apple TV) | sconsigliato | latenza variabile, a volte l'audio scatta |
| **Smart TV con browser integrato** | ok se potente | apri `http://<IP-del-PC>:8080/tv`; molte TV sono lente: prova prima |

Regola: **HDMI sempre che puoi; cast solo come riserva**, e fai una prova di 5
minuti con Biglie e Arena. Il cast usa la rete: se il Wi-Fi è carico, peggiora
anche i telefoni.

---

## 6. Aprire la TV, generare il codice e agganciare la regia

### Cosa succede davvero

- La TV si apre con il segreto nell'indirizzo:
  `http://<IP-del-PC>:8080/tv?regia=<CONTROL_SECRET>`.
  **Mai `localhost`** sulla TV: il QR dei telefoni punterebbe a `localhost` e
  nessun telefono lo aprirebbe. Il segreto viene **salvato nel browser della TV**
  e tolto dall'URL: ai riavvii successivi basta `/tv`.
- Senza segreto la TV resta una lobby muta: mostra **REGIA NON SBLOCCATA** e non
  genera il codice. Non è un guasto, manca il segreto.
- Poi premi **APRI LOBBY**: la TV crea una partita nuova e mostra
  **PARTITA #N**, il QR **SCANSIONA PER GIOCARE** (link `/play?game=<id>`) e il
  riquadro **REGIA · INQUADRA E SEI DENTRO**, con il codice a 6 cifre e il QR
  `/admin?pair=<codice>`.
- Il codice dura **5 minuti**, è **monouso** (dopo l'uso la TV ne genera uno
  nuovo da sola) e dopo **5 tentativi sbagliati** blocca la partita per
  **1 minuto**. Un riavvio del server annulla i codici: la TV li rigenera.

### Agganciare la regia (telefono del presentatore)

1. **Modo veloce:** inquadra il **QR REGIA** della lobby: `/admin` si apre già
   abbinato.
2. **Modo a mano:** apri `http://<IP-del-PC>:8080/admin` → compare **REGIA NON
   ABBINATA** → scrivi le 6 cifre (parte da solo all'ultima) → controlla che il
   campo in alto abbia la **PARTITA #N** della TV.
3. Se dice codice scaduto o sbagliato: leggi il **codice nuovo** in TV (cambia
   da solo). Se dice bloccato: aspetta 1 minuto.
4. La regia **ricorda il dispositivo**: ricaricare la pagina non richiede un
   nuovo codice. Se cambi telefono, serve un nuovo codice dalla TV.
5. Controllo: in **CONNESSIONI & SALVATAGGIO** il numero **Dispositivi online**
   sale man mano che le squadre entrano; se resta 0, il problema è la rete o il
   backend.

**Mai:** non mostrare il QR REGIA o il codice ai giocatori, non ricaricare
`/admin` «per sistemare», non esporre `/admin` a internet senza segreto.

---

## 7. Far entrare le squadre

1. Le squadre inquadrano **SCANSIONA PER GIOCARE** (o aprono
   `http://<IP>:8080/play`).
2. **1 NOME**: nome della squadra; la foto è facoltativa.
3. **2 COLORE**: scelta del tema, non si cambia più.
4. **3 PROVA**: parte da sola e controlla collegamento, tocco, TV, schermo e
   vibrazione. Se qualcosa non va, la schermata dice cosa fare.
5. **4 PRONTO**: **SEI IN SALA** con il nome della squadra; da qui si aspetta la
   TV e il pulsante **AIUTO** apre il manuale del gioco in corso.

![Il primo passo sul telefono: il nome della squadra](screens/setup-telefono/1-nome.png)

![La scelta del colore](screens/setup-telefono/2-colore.png)

![La prova del telefono: i controlli e le tre prove](screens/setup-telefono/3-prova.png)

![Pronto: la squadra è in sala](screens/setup-telefono/4-pronto.png)

Nella lobby TV e nella regia ogni squadra ha un **semaforo**: pronta, in prova,
problema. Il presentatore vede subito chi aiutare.

**Obiettivo: tutti pronti in 5 minuti.** Con 20 squadre il presentatore fa
entrare a gruppi e guarda i tavoli «pronti» nella lobby. Se un telefono non
entra: stessa rete? dati mobili spenti? schermo non bloccato? Ricarica `/play` e
riprova.

Il manuale delle squadre è in [`MANUALE-TELEFONO.md`](MANUALE-TELEFONO.md).

---

## 8. Prima di iniziare (30 secondi in regia)

- **PARTITA #** in regia uguale a quella della TV.
- **Round aperto: no**.
- **CATEGORIE & TIMELINE**: accendi solo le categorie che volete giocare.
- **PROVA DEI PULSANTI**: ogni telefono prova tocco, scelta, trascinamento,
  vibrazione e collegamento. Il primo round resta bloccato finché tutti non
  hanno finito, salvo **AVVIA COMUNQUE**.
- **Audio**: premi **ATTIVA AUDIO** nell'intro e verifica **AUDIO ATTIVO**;
  volume TV a metà. In regia il banner dice **Audio TV: ATTIVO** oppure **Audio
  TV: BLOCCATO (tocca la TV)**: se è BLOCCATO, tocca una volta la finestra TV.
  La regia audio è su `/audio`.
- **Reset**: il pulsante 🔄 è nella barra della TV e compare solo con
  `/tv?debug=1`; in regia **non** c'è un reset generale. A fine serata la TV
  offre **RESETTA PARTITA** nella schermata finale. Non resettare a serata
  iniziata se non sei sicuro: il progresso è salvato.

---

## 9. Durante la serata

- Un round alla volta: **▶️ PARTI** apre il round o passa al successivo.
- Nei giochi a voce ascolta la risposta e premi **✅ CORRETTO** o
  **❌ SBAGLIATO**. Negli altri il server calcola da solo.
- **⏸️ PAUSA / RIPRENDI** ferma timer e input. Alla ripresa si torna allo stato
  corrente, non all'inizio del round.
- **MOSTRA CLASSIFICA** apre la classifica in TV. Dopo i round 4, 12, 20, 28 e
  36 arriva quella rapida; dopo 8, 16, 24, 32 e 40 quella dettagliata.
- **Bonus**: uno per atto, in un round interno (2, 3, 5, 6 o 7). Parte da solo
  in TV; chiuso il riepilogo, la scaletta riparte dal round successivo.
- Se un telefono si spegne, al ritorno si riallinea da solo. Se un tavolo esce,
  la regia può rimuoverlo; rientra con un nuovo nome.
- **Non spegnere il PC, non cambiare rete a metà.**

---

## 10. Se qualcosa non va

| Sintomo | Causa probabile | Cosa fare |
| --- | --- | --- |
| Telefono non apre la pagina | rete diversa / isolamento client | stesso Wi-Fi, router tuo o hotspot |
| QR porta a `localhost` | TV aperta su `localhost` | riapri `/tv` sull'IP del PC |
| La TV dice **REGIA NON SBLOCCATA** | manca il segreto nell'URL | riapri `?regia=<segreto>`; viene salvato |
| «non autorizzato» (npm) | `ALLOWED_ORIGINS` senza l'IP | aggiungi e riavvia |
| Codice non accettato | scaduto, già usato, bloccato | leggi il nuovo codice in TV; attendi 1 minuto |
| Dispositivi online = 0 | rete o server | controlla IP, firewall e `/health` |
| Animazioni a scatti | PC debole o cast | HDMI, chiudi altri programmi |
| Audio assente | uscita sbagliata, browser muto, audio non attivato, TV in una scheda o ridotta a icona | uscita TV, volume, ATTIVA AUDIO; finestra TV separata e non ridotta a icona; in regia **Audio TV: ATTIVO / BLOCCATO (tocca la TV)** |
| La TV si blocca | — | ricarica `/tv`: si riconnette e riprende dal server |
| Server riavviato | — | i codici si rigenerano; la partita ricarica dal database; i telefoni rientrano |

Scarica la **diagnostica** (`?diag=1`) e conservala per l'analisi dopo la
serata. Se il problema resta, annota ora e gioco nel
[`REGISTRO-V10.md`](archivio/fix/REGISTRO-V10.md): non ricreare la partita a punti già
assegnati.

---

## 11. Dopo la serata

1. Foto della classifica finale.
2. Ferma il gioco: `Ctrl+C` nel terminale oppure `docker compose … down`.
3. Backup: `npm run db:backup`.
4. Conserva la diagnostica e annota cosa non ha funzionato.

---

## 12. Checklist rapida (stampabile)

La versione in PDF è **[`checklist-serata.pdf`](checklist-serata.pdf)**: due
pagine A4, una per «prima» e una per «dieci minuti prima / durante». Le voci
sono le stesse di questa guida; se una non è spuntata, non si parte.
