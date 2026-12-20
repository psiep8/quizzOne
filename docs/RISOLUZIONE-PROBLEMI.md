# Risoluzione problemi — una pagina per la serata

> **Versione di gioco 4.0.8 —  18 dicembre 2026.**

Le regole d'oro: **non ricreare la partita**, **non cancellare il database**,
**non toccare il codice durante la serata**. Annota, fotografa, riproduci dopo.

| Problema | Cosa fare subito | Dove guardare |
| --- | --- | --- |
| **La TV non mostra il QR** | Controlla che il backend risponda; ricarica `/tv`; verifica di aver aperto l'indirizzo giusto (IP LAN, non `localhost`, se i telefoni sono su altri dispositivi). | `curl http://localhost:8080/health`; log del backend; `/admin` → diagnostica |
| **Il telefono non apre il link del QR** | Stessa rete Wi-Fi del PC; niente captive portal; controlla che `ALLOWED_ORIGINS` contenga l'indirizzo esatto del PC; spegni e riaccendi il Wi-Fi. | `.env` → `ALLOWED_ORIGINS`; `npm run dev` stampa l'IP LAN |
| **La regia non si abbina** | Inquadra il QR REGIA o scrivi le 6 cifre; dopo 5 errori aspetta un minuto; riapri `/admin` (la sessione è salvata nel browser). | TV → riquadro **REGIA**; `/admin` → **🔒 REGIA NON ABBINATA** |
| **Nessun suono dalla TV** | Alza il volume della TV; controlla in regia il banner **Audio TV: ATTIVO / BLOCCATO (tocca la TV)**; se è BLOCCATO tocca una volta la finestra TV; controlla che il mute non sia attivo; prova `/audio`. | `/audio`; `?audiodebug=1`; banner in `/admin`; volume di sistema |
| **L'audio TV sparisce quando clicchi sulla regia** | La TV deve stare in una **finestra/monitor a parte** (aperta dal Launcher), non in una scheda dello stesso browser; non ridurla a icona. Il Launcher usa Chrome/Edge in modalità app con profilo `tv-profile` e flag anti-throttling. **Firefox non è supportato per la TV**: usa Chrome o Edge. | Launcher → **GIOCA**; banner in `/admin`; `?audiodebug=1` |
| **La TV va a scatti o cambia fase in ritardo con la regia davanti** | Tieni la TV in una finestra separata e non ridotta a icona; usa Chrome o Edge (non Firefox); controlla che il Launcher l'abbia aperta con **GIOCA**. | Launcher; `/admin` → banner audio TV; `?audiodebug=1` |
| **Musica, foto o Caccia mancanti** | La banca media locale non è nel repository: generala o copiala, poi ricompila backend e frontend. | `npm run check:kit`; `npm run check:musica-audio`; `npm run check:foto-celebrita`; `npm run check:caccia-mappa` |
| **Il controllo PRIMA DELLA SERATA dice NON PRONTO** | Apri `/admin` → **MEDIA**: leggi “Perché non è pronto”, filtra i mancanti/le anomalie, esporta JSON/CSV, usa **COPIA COMANDI** o **SCARICA MANCANTI** se disponibile. Ripeti finché non compare **PRONTO**. | pannello MEDIA; `npm run contenuti:pre-serata`; `docs/fix/DA-ASCOLTARE.md` |
| **Un file c'è ma il controllo dice “Non raggiungibile via HTTP”** | Il browser usa `/media/...` servito dal backend: controlla che il backend/kit sia acceso, che `MEDIA_BASE_URL` (o tunnel/dominio) sia giusto e che il file sia davvero nella cartella static servita. | `curl -I http://localhost:8080/media/...`; log backend; `MEDIA_BASE_URL` |
| **La riga di riepilogo dice DA RICONTROLLARE** | I JSON sono cambiati dopo il controllo: premi **CONTROLLA ORA** nel pannello MEDIA (o rilancia `npm run contenuti:pre-serata`). | `/admin` → lobby/MEDIA; impronta sha nel referto |
| **Autoplay TV bloccato** | Con il Launcher (Chrome/Edge, flag `--autoplay-policy=no-user-gesture-required`) l'audio parte senza tocco; se il banner in regia dice **Audio TV: BLOCCATO (tocca la TV)**, tocca una volta la finestra TV. Il controllo MEDIA lo segnala ma non è un file rotto. | pannello MEDIA → Riproduzione Playwright; `/admin` → banner **Audio TV** |
| **Il bonus Karaoke viene saltato** | Mancano i testi sincronizzati locali o nessun brano ha `syncVerified=true`: `npm run karaoke:testi`, poi controlla/approva la sync dalla scheda **KARAOKE SYNC** (solo sviluppo) o leggi `docs/manutenzione/KARAOKE-SYNC.md`; se manca una clip, controlla il file in `static/media/music/`. | `npm run check:karaoke` |
| **Una squadra contesta un punteggio** | Apri la tabella **PUNTI** del round e leggi la regola; è la stessa del manuale. Non ricreare la partita. | `/admin` → tabella PUNTI; `docs/manuale-serata.pdf`; `scoring-rules.ts` |
| **La TV si blocca o si ricarica** | Si ricollega e riprende dal server; se compare **Round ripristinabile**, premi **Riprendi**. | TV → pannello di recupero; `/admin` → diagnostica |
| **Un telefono è offline o si è bloccato** | Chiedi di riaprire il link: riprende la stessa squadra. Non ricreare la partita. | `/admin` → dispositivi online |
| **Il pubblico rumoreggia** | **⏸️ PAUSA / RIPRENDI**: ferma timer e input; sistema e riprendi. | `/admin` → **PAUSA / RIPRENDI** |
| **Il backend si riavvia** | Alla riaccensione la partita riparte dall'ultimo stato salvato; aspetta la diagnostica, poi **▶️ PARTI** se serve. | `/health`; `/admin` → stato partita |
| **Hai premuto SBAGLIATO per errore** | Non si annulla: spiega la correzione e vai avanti. | — |
| **Devi azzerare tutto** | Solo se siete davvero fuori strada: **RESETTA PARTITA** dalla schermata di fine partita, con conferma. | TV → fine partita |
| **Il tunnel 4G non risponde** | Controlla che l'host pubblico sia `<codice>.<KIT_ZONE>` (non un IP LAN), DNS proxied, certificato valido, `ALLOWED_ORIGINS` con l'host del tunnel. | `curl https://<codice>.<KIT_ZONE>/health`; log `cloudflared`; [`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md) |
| **Il kit non parte su un PC nuovo** | Verifica il manifest, poi **RIPARA** nel Launcher; controlla spazio libero e runtime Java. | Launcher → diagnostica; [`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md) |

## Prima di aprire la sala (5 minuti)

1. `/health` risponde `{"status":"ok"}`.
2. `/admin` → **MEDIA** → **CONTROLLA ORA**: deve dire **PRONTO** (0 anomalie di categoria, 0 round vuoti/ripetizioni, HTTP e Playwright ok); controlla la riga in alto `Media: ...` della lobby della regia. In alternativa da terminale: `npm run contenuti:verifica` (stessa logica, backend acceso).
3. `/tv` mostra il QR e la lobby; `/admin` è abbinata e vede i dispositivi.
4. Prova dei pulsanti completata su ogni telefono.
5. Volume TV e un giro di prova di `/audio`; in regia leggi **Audio TV: ATTIVO** (se dice **BLOCCATO (tocca la TV)**, tocca la finestra TV). La TV sta in una finestra/monitor a parte e non è ridotta a icona.
6. Ascolto a mano della lista breve in [`fix/DA-ASCOLTARE.md`](fix/DA-ASCOLTARE.md) e approvazione.
7. Backup del database fatto (`npm run db:backup`).

Per i dettagli: [`GUIDA-SERATA-LOCALE.md`](GUIDA-SERATA-LOCALE.md),
[`SETUP-LOCALE.md`](SETUP-LOCALE.md), [`PANNELLO-ADMIN.md`](PANNELLO-ADMIN.md),
[`STATUS.md`](STATUS.md).
