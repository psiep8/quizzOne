# QUIZZONE — Il copione del presentatore

> **VERSIONE 4.0.8 —  18 dicembre 2026.**
> Il copione descrive la serata alla seconda major. Per i pulsanti del pannello admin
> vedi `docs/PANNELLO-ADMIN.md`; per il telefono delle squadre vedi `docs/MANUALE-TELEFONO.md`.
> Se un gioco o un punteggio cambia, questo file va riallineato.

Questo file è pensato per essere letto la sera stessa, anche con poca luce: contiene il
flusso della serata, le regole di ogni gioco, i punteggi e le frasi da dire. Non serve
conoscere il codice. Le parti in *corsivo* sono suggerimenti, non obblighi.

---

## 1. Prima di far entrare le squadre (10 minuti)

1. **Accendi il backend** (il programma che tiene la partita) e la **TV**.
2. Sulla TV compare la lobby con il numero della partita: **segnatelo**, è il numero che
   serve all'admin e ai telefoni.
3. Apri il **pannello admin** (telefono o tablet del presentatore) e inserisci quel numero
   nel campo **PARTITA #**. Al primo accesso compare **🔒 REGIA NON ABBINATA**: scrivi le
   il **QR REGIA** della lobby (contiene già il codice) oppure scrivi le 6 cifre:
   l'abbinamento parte da solo. Il codice si rinnova da solo alla scadenza e dopo l'uso.
4. Controlla il riquadro **📡 CONNESSIONI & SALVATAGGIO**:
   - **Dispositivi online** deve salire man mano che le squadre entrano;
   - **Round aperto** deve essere *no* prima si iniziare;
   - **Domande usate** parte da zero a ogni nuova partita.
5. Nel riquadro **🗂️ CATEGORIE & TIMELINE** verifica che siano accese le categorie che
   vuoi giocare e che il flag **Timeline** sia attivo solo su quelle con eventi
   ordinabili nel tempo (Storia, Sport, Cinema, Musica…).
6. Fai un giro di prova: una squadra si collega, invia una risposta, la TV la mostra.
   Se funziona, siete pronti.
7. Ogni squadra può scattare o caricare una foto dal telefono: l'avatar compare in
   classifica per tutta la serata.

> *Frase di apertura:* «Benvenuti al quizzOne. Da adesso stasera la TV non è più una TV:
> è il tabellone. Ogni squadra ha un telefono: quello è il vostro pulsante.»

---

## 2. Come funziona la serata (in trenta secondi)

- La partita dura **40 round**, divisi in **5 atti da 8 round**.
- Ogni round è **un gioco diverso**: quiz, musica, immagini, timeline, bomba, arena…
- Le squadre rispondono **dal telefono**; la TV mostra domanda, tempo e classifica.
- La scaletta mescola i giochi: ogni atto ha un ritmo suo e l'**Arena** chiude l'atto 3 e la serata.
- Dentro ogni atto c'è un **bonus diverso**, in un round scelto all'inizio della serata; la **classifica** dettagliata chiude l'atto.
- L'ultimo round del quinto atto è l'**Arena**: tutti insieme, e chi resta in piedi vince.

I punti non sono tutti uguali: più si risponde presto, più si guadagna. Sbagliare costa
in proporzione al tempo rimasto. La classifica è sempre in TV: nessuno deve fidarsi della
propria memoria.

---

## 3. Le tre regole che valgono per tutta la serata

1. **Una risposta per round.** Il server accetta la prima risposta valida: se il telefono
   ritenta perché il Wi-Fi è caduto, non prende doppio punteggio. Se una squadra si
   disconnette, si ricollega da sola e ritrova la domanda e il tempo rimasto.
2. **Il tempo lo decide il server.** Il cronometro in TV e quello del telefono sono la
   stessa cosa: nessuno guadagna secondi spegnendo lo schermo o cambiando app.
3. **Niente domande ripetute.** Le domande già uscite restano fuori per tutta la serata,
   anche se il programma viene riavviato. Se una categoria finisce le domande, il sistema
   lo dice: cambiate categoria o passate al gioco successivo.

> *Se qualcuno protesta:* «Il tabellone non sbaglia: la risposta è quella scritta in TV,
> i punti li ha calcolati il server.»

---

## 4. La scaletta completa

| Atto | Round | Giochi in ordine |
| --- | --- | --- |
| **1** | 1–8 | Quiz · Musica · Quiz · Time Buzzer · Azzardo · Timeline · Speed Rush · Ultima spiaggia |
| **2** | 9–16 | Azzardo · Ruota · **Biglie** · Quiz · Tennis Battle · Time Buzzer · Musica · Ultima spiaggia |
| **3** | 17–24 | Quiz · Speed Rush · Indovina chi · Tennis Battle · Time Buzzer · **Biglie** · Ultima spiaggia · **Arena** |
| **4** | 25–32 | Indovina chi · Bomba · Musica · **Biglie** · Ruota · Timeline · Speed Rush · Ultima spiaggia |
| **5** | 33–40 | Quiz · Musica · Bomba · Indovina chi · **Biglie** · Timeline · Ultima spiaggia · **Arena** |

Classifiche:

- **rapida** dopo i round 4, 12, 20, 28, 36 (metà atto);
- **dettagliata** dopo i round 8, 16, 24, 32, 40 (fine atto, con podio e festeggiamento).

Bonus, uno dentro ognuno dei cinque atti:

| Atto | Bonus | Punti |
| --- | --- | --- |
| 1 | 🎤 Karaoke | +100 / +150 / +200 / +250 / +300 per manche; sbagliare non toglie punti |
| 2 | 🃏 Sette e Mezzo | +500 alla vittoria, +1000 col naturale; premio del bar in aggiunta |
| 3 | 🗺️ Caccia al tesoro | +100 / +200 / +500 per tesoro, cumulabili; nessun malus |
| 4 | 🐎 Cavallo di Battaglia | premio del bar, non punti |
| 5 | 🎰 Casino · 7 manche | +100 / +200 / +100 / +100 / +1000; massimo +1500 |

Chiuso il riepilogo di un bonus, la scaletta riparte dal round successivo; dopo il round 40 si chiude con la classifica finale aggiornata.

---

## 5. I giochi, uno per uno

Per ogni gioco: cosa vede il pubblico in TV, cosa fanno i telefoni, come si segna.

### QUIZ — la domanda classica

- **TV**: domanda e quattro risposte.
- **Telefoni**: ognuno tocca la risposta che ritiene giusta.
- **Punti**: fino a **+1000** in quattro manches (facile ×1, media ×2, difficile ×3);
  sbagliata **la quota della manche scalata dal tempo** (minimo −1000 nel round); chi non risponde prende 0.
- *Da dire:* «Chi risponde subito vince tanto, chi risponde tardi vince poco, chi sbaglia
  paga. Nessuno è obbligato a rispondere.»

### INDOVINA CHI (IMAGE_BLUR) — il volto che si svela

- **TV**: una foto sfocata che si schiarisce lentamente.
- **Telefoni**: si preme per prenotarsi e si dice il nome ad alta voce.
- **Punti**: quattro manche da **45 secondi**, una per ambito (Arte/Letteratura/Storia/Scienza, Musica, Cinema/TV/Spettacolo/Attualità, Sport/Motori); ogni manche vale **±500** in proporzione al tempo rimasto, l’errore lo stesso valore in negativo. Totale round da **−2.000 a +2.000**; chi non si prenota prende 0.
- *Da dire:* «Prima lo riconoscete, più vale. Ma prenotarsi e sbagliare costa caro.»

### MUSICA — l'intro da riconoscere

- **TV**: quattro round da cinque brani sullo stesso tema; ogni brano ha un solo ascolto di **30 secondi**: molto storpiato nei primi 8 s, si apre fino a 20 e torna pulito entro 28-30.
- **Telefoni**: prenotazione e risposta a voce, brano, titolo o artista.
- **Punti**: **+200** se la risposta è giusta, **−50** se è sbagliata (brano, titolo o autore). Il round va da **−250** a **+1.000**, la partita da **−1.000** a **+4.000**. Chi non prenota resta a 0.
- *Da dire:* «Un ascolto solo: se riconoscete la canzone, rischiate adesso. Sbagliare costa 50 punti.»

### TIMELINE — metti in ordine la storia

- **TV**: **otto eventi** mescolati a ogni round.
- **Telefoni**: si trascinano le carte nell'ordine cronologico e si invia.
- **Punti**: 8 posti giusti **+400**, 7 **+300**, 6 **+200**, 5 **+100**, 4 **0**, 3 **−50**,
  2 **−100**, 1 o 0 **−200**; chi non risponde prende 0.
- *Da dire:* «Otto eventi, un solo ordine giusto: ogni posto esatto conta.»

### RUOTA DELLA FORTUNA — il proverbio a lettere

- **TV**: due manche da **60 secondi** (125 s con il respiro), un proverbio per manche; le lettere si aprono una alla volta.
- **Telefoni**: prenotazione e risposta a voce.
- **Punti**: **+500 × tempo rimasto / 60** per manche se il proverbio è giusto, **−500 × tempo rimasto / 60** se sbagliato; totale round **±1.000**.
- *Da dire:* «Le lettere arrivano nell'ordine meno utile: le consonanti rare per prime.
  Chi lo sa già, rischi.»

### BOMBA — restare in vita

- **TV**: il tabellone coperto e il turno che passa da una squadra all'altra.
- **Telefoni**: la squadra di turno sceglie una casella: è un'affermazione vera o falsa.
- **Punti**: prima del primo turno ci sono **30 secondi** per leggere l’argomento; poi ogni squadra ha **20 secondi** per scegliere. Casella vera **0**, si resta in vita; casella falsa **fuori dal round** con il malus **−round10(500 × bombe rimaste / bombe iniziali)** — con 4 bombe **−500, −380, −250, −130** — scalato anche sotto zero. Chi non sceglie in tempo è fuori con lo stesso malus di una bomba. Se restano solo bombe, il prossimo tavolo ne disinnesca una senza malus e il round chiude.
- *Da dire:* «Qui non si guadagna: si resta vivi. La prima bomba è quella che costa di più.»

### SPEED RUSH — la corsa a ostacoli di minigiochi

- **TV**: le corsie delle squadre che avanzano.
- **Telefoni**: minigiochi rapidi (tocca il diverso, ordina, calcola, memoria, colori…).
- **Punti**: **+800** al primo, **−400** all'ultimo, zero a metà se N è dispari; chi non
  arriva è ultimo a pari merito. Il punteggio lo calcola il server.
- *Da dire:* «Non conta sapere, conta non sbagliare: la corsia non aspetta nessuno.»

### TENNIS BATTLE — a coppie

- **TV**: il tavolo, i portieri laser e il disco.
- **Telefoni**: due squadre si sfidano a domande rapide; ogni risposta sbagliata o lenta
  allunga il tempo dell'avversario e rende il tiro più difficile.
- **Punti**: tre round in serata, una partita per squadra in ogni round; chi vince prende **+300**, chi perde **−200**; con N dispari riposa la prima in classifica, a 0.
- *Da dire:* «Rispondere velocemente non vi fa solo vincere il punto: toglie tempo e
  precisione a chi vi sta davanti.»

### ARENA — tutti contro tutti (l'ultimo round dell'atto)

- **TV**: il cerchio che si stringe, le squadre intorno, il tempo del round (130 secondi).
- **Telefoni**: Vero o Falso, una domanda dopo l'altra, il più velocemente possibile.
- **Difficoltà progressiva** (decisa dal server in base al tempo trascorso):
  - **primo quarto** del round: domande **facili**;
  - **metà centrale**: domande **medie**;
  - **ultimo quarto**: domande **difficili**.
- **Punti**: **+10** per risposta corretta, **−10** per risposta sbagliata; il
  piazzamento finale non assegna punti. Dopo 20 secondi il cerchio si stringe e
  chi resta fuori è eliminato.
- *Da dire:* «Si parte facile, si finisce difficile: chi resta lucido negli ultimi trenta
  secondi si porta a casa l'atto.»

---

## 6. I bonus dentro gli atti

Non consumano un round: la TV li apre da sola in **un round interno dell'atto**, scelto all'inizio della serata tra il secondo, il terzo, il quinto, il sesto e il settimo (mai l'apertura, mai il quarto con la classifica rapida, mai l'ultimo); la regia può lanciarli anche a mano. I punti entrano in classifica **una sola volta, alla chiusura del bonus**; nessun bonus toglie punti.

### 🎤 Karaoke — nell'atto 1
- **Cinque canzoni**: la clip si ferma a fine riga, senza preavviso; il primo tavolo che prenota prende il microfono fisico e canta le frasi successive.
- La regia dice **CORRETTO** o **SBAGLIATO**: sbagliare non toglie punti, blocca il tavolo per la manche e riapre le prenotazioni.
- Punti per manche: **+100 / +150 / +200 / +250 / +300**.
- *Da dire:* «Il microfono è uno: chi prenota per primo canta, gli altri ascoltano.»

### 🃏 Sette e Mezzo — nell'atto 2
- Bonus 1v1 con il banco che **gioca dopo di voi e chiama finché non vi batte**: il pareggio è suo. Un turno per tavolo, dal fondo della classifica, **15 secondi**, CARTA o STAI.
- La prima carta della squadra resta coperta e la vede solo il telefono. Chi batte il banco riceve **+500** (**+1000** col sette e mezzo naturale) e il **premio concordato con il bar**; premio e consegna li gestiscono barista e presentatore.
- *Da dire:* «Il banco deve battervi: fermarsi alti lo costringe a rischiare.»

### 🗺️ Caccia al tesoro — nell'atto 3
- Un minuto di regole, poi **cinque minuti di mappa** sul telefono: joystick per muoversi (in basso c'è solo quello) e tesori da passare sopra per raccoglierli. In mappa ci sono **due premi per partecipante**.
- Sopra il personaggio c'è la **targhetta col nome della squadra**: cambia colore con il caldo/freddo (**ghiaccio, freddo, tiepido, caldo, qui**) e batte come un cuore. Più il tesoro è vicino, più il colore è forte e più il battito è rapido. Niente bussola: la camera segue il personaggio.
- Punti: **+100** tesoro scontato, **+200** impegnativo, **+500** raro; si sommano e non si perde mai nulla. I premi non raccolti alla scadenza si perdono.
- *Da dire:* «Guardate la targhetta col vostro nome: più batte e più si colora, più il tesoro è vicino. Ghiaccio è lontano, qui è sotto i piedi.»

### 🐎 Cavallo di Battaglia — nell'atto 4
- Ogni squadra sceglie la propria categoria dal telefono; poi **otto domande difficili**, una dietro l'altra.
- Vince chi ha più risposte giuste; a pari punti chi chiude prima le otto domande, se nessuna le chiude la prima in elenco; con zero risposte giuste il premio non viene assegnato. Premio concordato con il bar, consegnato da barista e presentatore.
- *Da dire:* «La domanda è sul telefono: guardate il tabellone e correte.»

### 🎰 Casino · 7 manche — nell'atto 5
- Quattro puntate — colore, dozzina, parità, alto/basso — una girata ciascuna con scelta entro dieci secondi; poi un numero da **0 a 36** scelto **una volta sola** e tenuto per **tre girate**.
- Punti: **+100** colore, **+200** dozzina, **+100** parità, **+100** alto/basso, **+1000** numero beccato una volta sola; massimo **+1500**. Sullo zero incassa il banco. Poi la TV mostra la **classifica finale aggiornata**.
- *Da dire:* «Sette giri, una pallina: il numero vale da solo più di tutte le altre manche.»

---

## 7. Le classifiche

- **Rapida** (metà atto): posizioni e punti, veloce da leggere ad alta voce.
- **Dettagliata** (fine atto): podio con rullo e festeggiamento per il terzo, il secondo e
  il primo posto, poi la classifica completa.
- La classifica **resta in TV** finché non premi **PARTI**: nessuna chiusura
  automatica, così avete tutto il tempo per commentare.
- **I punti dei bonus entrano in classifica alla chiusura del bonus**: dopo il round 40 la TV mostra la classifica finale aggiornata.

> *Da dire al podio:* «Terzo posto… secondo… e primi, stasera, sono…» (lasciate un secondo
> di silenzio prima del nome: il rullo è già partito.)

---

## 8. Comandi del pannello admin

| Pulsante | Quando usarlo |
| --- | --- |
| ▶️ **PARTI** | per avviare il round successivo (disattivato finché la prova dei pulsanti non è pronta) |
| 🏆 **MOSTRA CLASSIFICA** | per anticipare la classifica senza aspettare la fine dell'atto |
| 🎵 **PROSSIMA MANCHE** | per passare alla manche successiva di un gioco a manche |
| ⏸️ **PAUSA / RIPRENDI** | per fermare tutto: in pausa la TV copre il gioco e i timer si fermano |
| 🎬 **DEMO** | per spiegare un gioco o un bonus prima di giocarlo, senza cambiare la partita |
| ✖️ **CHIUDI DEMO** | per tornare alla partita |
| 🎰 🃏 🐎 🎯 **BONUS** (CASINO, SETTE E MEZZO, CAVALLO, NUMERO SECCO) | per lanciare il bonus dell’atto |
| ✖️ **CHIUDI BONUS** | per uscire da un bonus |
| **PARTITA #** | per puntare la TV giusta se l'admin è su un altro dispositivo |

Nel riquadro **CONNESSIONI & SALVATAGGIO** trovi, per ogni dispositivo: ruolo, nome,
stato online/offline, numero di riconnessioni, versione dello stato e ultimo evento
salvato. Serve a rispondere alla domanda di ogni presentatore: «quella squadra è
davvero collegata o ha il telefono in tasca spento?».

---

## 9. Imprevisti: cosa fare (e cosa non fare)

| Cosa succede | Cosa fare |
| --- | --- |
| Un telefono perde il Wi-Fi per pochi secondi | niente: si riconnette da solo, riprende la domanda e il tempo residuo |
| Una squadra chiude la pagina o riavvia il telefono | riapre il link: la sessione è la stessa, non deve reinserire il codice |
| La TV si disconnette | si ricollega da sola e richiede lo stato al server: la partita non si ferma |
| Il backend si riavvia (o salta la corrente) | alla riaccensione la partita riprende dall'ultimo stato salvato: squadre, risposte, punteggi, round e domande usate restano |
| Una risposta arriva due volte | il server riconosce il doppio invio e non assegna punti due volte |
| Una risposta arriva dopo la fine del round | viene rifiutata: il round non si riapre |
| Il pannello admin non risponde | guardate **Dispositivi online**: se è a zero è il backend, non le squadre |

**Non** ricaricare la pagina della TV per «sistemare»: la TV recupera da sola. **Non**
ricreare la partita se qualcosa sembra bloccato: prima controllate la diagnostica e
premete **PARTI**.

---

## 10. Chiusura della serata

1. Ultimo round: **Arena**, con la classifica dettagliata finale.
2. Leggete il podio, ringraziate le squadre, annunciate il premio.
3. Non cancellate la partita subito: lo storico delle domande usate e degli eventi serve
   per capire cosa è piaciuto e cosa no.
4. Per la serata successiva basta creare una nuova partita: la banca domande riparte da
   capo, con le domande già usate che tornano disponibili solo secondo la politica di
   storico configurata.

> *Frase finale:* «Grazie a tutti: stasera il tabellone ha parlato da solo. Ci vediamo
> alla prossima, con domande che non avete ancora sentito.»
