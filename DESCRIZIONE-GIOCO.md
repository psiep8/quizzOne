# quizzOne — descrizione approfondita del gioco

> **Versione di gioco 4.0.8 —  18 dicembre 2026.**
> Questa descrizione è scritta sul comportamento del codice, non sulle vecchie
> tabelle: fanno fede `apps/frontend/src/app/shared/schedule.ts`,
> `apps/frontend/src/app/shared/models/scoring-rules.ts`, i mode dei giochi e i
> componenti dei bonus. Se un altro documento dice diverso, vale il codice.
> La procedura di pubblicazione e la prova da un telefono in 4G sono in
> [`docs/PRODUZIONE-PUB.md`](docs/PRODUZIONE-PUB.md).

---

## 1. Che cos'è quizzOne

quizzOne è un **gioco a squadre da pub**: una TV condivisa, un telefono per
tavolo e un presentatore che conduce la serata dal pannello di regia. Non si
installa nessuna app: i telefoni aprono il browser dal QR code mostrato in TV.
Il punteggio, i timer e lo stato della partita stanno sul server; la TV è il
tabellone, il telefono è la pulsantiera, la regia decide il ritmo.

La serata è una **scaletta fissa di 40 round**, divisi in **5 atti da 8**. Ogni
round ha un solo gioco. Dentro un atto, in un round interno scelto dal seme
della partita, può partire un **bonus**: non consuma un round e non cambia la
scaletta.

| Schermata | Dispositivo | A cosa serve |
|---|---|---|
| `/tv` | TV o computer collegato | Domande, tabelloni, timer, reveal, classifiche e bonus |
| `/play` | smartphone di ogni squadra | Risposte, prenotazioni, trascinamenti, fiches e scelte |
| `/admin` | telefono o tablet del presentatore | Avvio, pausa, classifica, bonus, demo e recupero |

La regia non vota al posto dei telefoni: nei giochi a risposta libera ascolta e
conferma **CORRETTO** o **SBAGLIATO**; nei giochi numerici decide il server.

---

## 2. La serata in un colpo d'occhio

- **40 round** in **5 atti da 8**.
- **13 giochi di round** diversi. Le Biglie tornano quattro volte, l'Ultima
  spiaggia cinque; gli altri giochi hanno da due a cinque apparizioni.
- **5 bonus**, uno per atto: Karaoke, Sette e Mezzo, Caccia al tesoro, Cavallo
  di battaglia e Casino · 7 manche.
- Classifica **rapida** dopo i round **4, 12, 20, 28 e 36**; classifica
  **dettagliata** dopo **8, 16, 24, 32 e 40**.
- Dopo il bonus dell'atto 5 la TV mostra la **classifica finale aggiornata**.

### 2.1 Scaletta reale

La tabella è la fotografia di `ACT_DECKS` in `schedule.ts`: non è una proposta,
è l'ordine che il server usa.

| Atto | Round | Giochi nell'ordine |
|---|---|---|
| **1** | 1–8 | Musica · Quiz · Ruota della fortuna · Tennis Battle · Indovina chi · Quiz · Speed Rush · Ultima spiaggia |
| **2** | 9–16 | Azzardo · Ruota della fortuna · **Biglie** · Quiz · Tennis Battle · Timeline · Musica · Ultima spiaggia |
| **3** | 17–24 | Quiz · Speed Rush · Indovina chi · Tennis Battle · Time Buzzer · **Biglie** · Ultima spiaggia · **Arena** |
| **4** | 25–32 | Azzardo · Bomba · Musica · **Biglie** · Quiz · Timeline · Speed Rush · Ultima spiaggia |
| **5** | 33–40 | Timeline · Bomba · Musica · Time Buzzer · Indovina chi · **Biglie** · Ultima spiaggia · **Arena** |

Conteggi effettivi:

| Gioco | Apparizioni | Round |
|---|---:|---|
| Quiz | 5 | 2, 6, 12, 17, 29 |
| Musica | 4 | 1, 15, 27, 35 |
| Indovina chi (foto sfocata) | 3 | 5, 19, 37 |
| Ruota della fortuna | 2 | 3, 10 |
| Timeline | 3 | 14, 30, 33 |
| Time Buzzer | 2 | 21, 36 |
| Bomba | 2 | 26, 34 |
| Speed Rush | 3 | 7, 18, 31 |
| Tennis Battle | 3 | 4, 13, 20 |
| Azzardo | 2 | 9, 25 |
| Ultima spiaggia | 5 | 8, 16, 23, 32, 39 |
| Arena | 2 | 24, 40 |
| Biglie | 4 | 11, 22, 28, 38 |

Le Biglie sono **quattro round separati**, uno per atto dal secondo al quinto:
non sono una sola gara lunga. Ogni round ha **due gare**. Arena chiude gli atti
3 e 5. Ultima spiaggia è l'ultimo gioco prima dell'Arena negli atti 3 e 5, e
chiude gli atti 1, 2 e 4.

### 2.2 Quanto dura

Il solo **tempo di gioco dei 40 round** è di circa **94–103 minuti** con 8–20
squadre: la differenza viene quasi tutta dalla Bomba, che aggiunge 20 secondi
per squadra a ogni turno. I cinque bonus, le pause, le cinque classifiche
rapide e le cinque dettagliate stanno fuori da questo conto. Per questo la
serata reale si aggira intorno alle **3–4 ore**: è una stima, non un tempo
misurato.

La regia deve mettere in conto soprattutto:

- **Tennis Battle** e **Azzardo** sono i round più lunghi (5 minuti e 5'57").
- **Bomba** cresce con il numero di tavoli: con 20 squadre è il gioco che pesa
  di più, due volte nella serata.
- **Musica**, **Indovina chi** e **Biglie** hanno tempi interni di manche e
  reveal: non si possono tagliare senza cambiare il gioco.

---

## 3. Come si svolge un round

1. **Apertura.** La regia preme **PARTI** (o **AVANTI** in TV). Se la TV è in
   lobby parte il round 1; altrimenti il round corrente si chiude e parte il
   successivo.
2. **Lettura.** La TV mostra la domanda e le istruzioni senza timer per una
   pausa di lettura. Le opzioni entrano in scena, poi c'è un respiro breve.
3. **Via.** Dopo il countdown partono insieme timer e telefoni. Il tempo
   ufficiale è quello del server: il cronometro del telefono non comanda.
4. **Gioco.** Ogni squadra usa la pulsantiera prevista: A–D, **PRENOTA**,
   trascinamento, scelta livello, fiches o **STOP**. Nei giochi a voce la
   risposta si dice al presentatore.
5. **Reveal.** La TV mostra la soluzione e l'esito. Nei giochi a validazione
   umana la regia conferma il verdetto; negli altri il server calcola i punti.
6. **Classifica.** Il tabellone viene salvato dopo ogni variazione. Dopo i round
   4, 12, 20, 28 e 36 compare la rapida; dopo 8, 16, 24, 32 e 40 la dettagliata.
7. **Ripresa.** Se c'è un bonus nello slot dell'atto, la TV lo apre dopo il
   round scelto. Chiuso il bonus, si riparte dal round successivo.

Regole che valgono sempre:

- **Una risposta per round.** Il server accetta la prima risposta valida; un
  retry del telefono non raddoppia il punteggio.
- **Il tempo è condiviso.** TV, telefoni e server usano la stessa finestra.
- **Le domande già uscite non tornano** nella stessa serata.
- **La classifica è in TV**, non sul telefono.
- **Pausa e ripresa** fermano timer e input; la TV rilegge lo stato dal server.

---

## 4. I tredici giochi di round

### 4.1 Quiz

**Ruolo:** il gioco di cultura generale puro, il più frequente della serata.

- **TV:** quattro domande a scelta multipla, una per manche, quattro manche da
  **15 secondi** ciascuna. In ogni manche, prima compresa, domanda e risposte
  restano a schermo per una lettura da 2,5 a 5 secondi con il timer fermo.
- **Telefono:** quattro tasti **A / B / C / D**. Un tocco solo: la risposta non
  si cambia.
- **Punti:** il round vale **1000 punti in tutto**, divisi fra le quattro
  manches dal peso della difficoltà (facile 1, media 2, difficile 3); l'ultima
  manche prende il resto. Ogni manche vale la sua quota in proporzione al tempo
  rimasto: rispondere subito vale il massimo, all'ultimo secondo zero. La
  risposta sbagliata toglie la stessa quota scalata; chi non risponde prende
  **0**.
- **Estremi:** da **−1000** a **+1000** per round.
- **Conduzione:** non serve validare nulla. Il voto lo registra il server.

La difficoltà non allunga il timer: cambia il peso della manche. Il presentatore
può usare la pausa di lettura per leggere le opzioni, ma il countdown parte
solo dopo.

### 4.2 Musica — Indovina la canzone

**Ruolo:** riconoscere un brano ascoltandone solo una parte.

- **TV:** ogni apparizione è **un round da cinque manche**, tutte sullo stesso
  tema. In serata il gioco appare **quattro volte**, quindi quattro temi
  diversi. Non sono venti brani in un unico round: ogni apparizione ha i suoi
  cinque brani.
- **Ascolto:** ogni brano suona per **30 secondi di fila**, senza tagli. Nei primi
  **8 secondi** è molto storpiato (filtro chiuso, bassi in più, riverbero e
  ondeggiamento), si apre fino a **20** e torna pulito entro **28-30**. Poi otto
  secondi di reveal con titolo, artista, anno e copertina.
- **Telefono:** **PRENOTA E RISPONDI**. Si può prenotare in qualsiasi momento dei
  trenta secondi; la prenotazione ferma il brano per il verdetto e, se la
  risposta è sbagliata, il brano riprende da dove si era fermato. Si risponde a
  voce con brano, titolo o artista; la regia conferma. Se il brano, il titolo o
  l'autore è sbagliato, la squadra perde 50 punti.
- **Punti:** ogni brano giusto vale **+200** in qualunque punto dell'ascolto.
  Una risposta sbagliata a voce — brano, titolo o autore — vale **−50** e chiude
  la manca per quella squadra. Chi non prenota prende 0.
- **Estremi:** un'apparizione va da **−250** a **+1000**; l'intera partita di
  quattro apparizioni da **−1000** a **+4000**. È il gioco più pesante della
  serata.
- **Conduzione:** il tema è già in TV. La regia deve ascoltare la risposta e
  decidere in fretta: la prenotazione è aperta per tutti i trenta secondi.

### 4.3 Indovina chi — foto sfocata

**Ruolo:** riconoscere un personaggio da una foto che si schiarisce e da indizi
successivi.

- **TV:** **quattro manche da 45 secondi**, una per ambito:
  Arte/Letteratura/Storia/Scienza, Musica, Cinema/TV/Spettacolo/Attualità,
  Sport/Motori. La foto parte sfocata e si apre; compare un indizio ogni
  **15 secondi**. Il reveal dura 15 secondi.
- **Telefono:** **PRENOTATI!**, poi risposta a voce. La pulsantiera si riarma
  alla manca successiva.
- **Punti:** ogni manca vale **±500**, in proporzione al tempo rimasto: prima si
  prenota, più vale. Errore dello stesso valore in negativo; nessuna
  prenotazione 0.
- **Estremi:** da **−2000** a **+2000** per round.
- **Conduzione:** è un gioco a validazione umana. La soluzione è nel pannello
  della regia: non mostrarla ai tavoli prima del reveal.

### 4.4 Ruota della fortuna

**Ruolo:** indovinare un proverbio con le lettere che si aprono.

- **TV:** **due manche da 60 secondi**, un proverbio ciascuna, con sei secondi
  di frase dopo ogni manche. Le lettere si aprono con estrazione guidata;
  vocale, consonante e lettera ripetuta hanno le loro regole dentro la manche.
  Il round intero dura circa **125 secondi**.
- **Telefono:** **PRENOTA E RISPONDI**, risposta a voce.
- **Punti:** ogni manca vale **±500 × tempo rimasto / 60**: rispondere subito
  vale il tetto, all'ultimo secondo zero. Chi non prenota prende 0.
- **Estremi:** da **−1000** a **+1000** per round.
- **Conduzione:** due proverbi distinti, mai lo stesso nella serata. La regia
  ascolta e convalida.

### 4.5 Timeline

**Ruolo:** mettere eventi storici in ordine, dal più antico al più recente.

- **TV:** una sola Timeline per round, con un timer di **45 secondi**. Il numero
  di carte dipende dall'atto: **4 eventi all'atto 2** (round 14), **6 all'atto
  4** (round 30), **8 all'atto 5** (round 33). Tutte le squadre ricevono le
  stesse carte.
- **Telefono:** si trascinano le carte. L'ordine iniziale è già una risposta e
  l'invio è automatico; si può correggere fino allo scadere.
- **Punti:** conta la **posizione esatta** di ogni carta, non le coppie in
  ordine. Ogni carta nel posto giusto vale un punto; il punteggio dipende dal
  numero di posti giusti e dal formato:

  | Posti giusti | 4 eventi | 6 eventi | 8 eventi |
  |---:|---:|---:|---:|
  | 0 | −200 | −200 | −200 |
  | 1 | −100 | −100 | −200 |
  | 2 | 0 | −50 | −100 |
  | 3 | +100 | 0 | −50 |
  | 4 | +200 | +100 | 0 |
  | 5 | — | +200 | +100 |
  | 6 | — | +300 | +200 |
  | 7 | — | — | +300 |
  | 8 | — | — | +400 |

- **Estremi:** **+200/−200** con 4 eventi, **+300/−200** con 6, **+400/−200**
  con 8.
- **Conduzione:** il server conserva la soluzione e la manda alla TV solo al
  reveal. La regia non deve suggerire l'ordine.

### 4.6 Time Buzzer

**Ruolo:** fermare un cronometro senza vederlo, al momento che si ritiene
giusto.

- **TV:** **tre manche da 20 secondi**. Il bersaglio è segreto, scelto fra
  **5 e 20 secondi** al decimo. Prima del via ci sono cinque secondi di slot con
  i numeri che girano, cinque secondi per leggere il bersaglio e il countdown
  5-4-3-2-1. Il bersaglio non viaggia verso i telefoni prima del momento
  previsto.
- **Telefono:** un solo pulsante, **STOP**. Il telefono misura il tempo con
  `performance.now()`; il server riceve il tempo e scarta i valori impossibili.
- **Punti:** ogni manca paga il piazzamento: **+300** al più preciso, **−200**
  all'ultimo, zero a metà se N è dispari. Chi centra il bersaglio entro **50 ms**
  prende **+600** al posto dei 300 del primo posto. Tutti giocano sempre le tre
  manche; i punti si sommano.
- **Estremi:** **+1800** con tre tempi perfetti, **−600** con tre ultimi posti.
  Senza nessun tempo perfetto il massimo è +900.
- **Conduzione:** il gioco non elimina nessuno. La regia può usare **PROSSIMA
  MANCHE** solo per anticipare, non per saltare una manche.

### 4.7 Bomba

**Ruolo:** un tabellone a turni in cui una scelta falsa fa esplodere la squadra.

- **TV:** un tabellone con un turno per squadra. Prima del primo turno ci sono
  **30 secondi** per leggere l'argomento; ogni turno dura **20 secondi**. Il
  tabellone ha circa **2n + n/2** caselle e circa **due bombe ogni cinque
  squadre**. Le caselle restano coperte durante l'ondata.
- **Telefono:** al proprio turno si sceglie una casella. Poi il turno passa.
- **Esito:** casella vera **0** e si resta in gioco. Bomba: la squadra esce dal
  round con un malus
  **−round10(500 × bombe rimaste / bombe iniziali)**, dove «rimaste» conta anche
  la bomba appena presa. Con 4 bombe i malus sono **−500, −380, −250, −130**;
  con 6 squadre (2 bombe) sono **−500, −250**. Il malus si scala dal totale
  anche sotto zero. Chi non sceglie in tempo è fuori come se avesse preso una
  bomba.
- **Caso limite:** se sul tabellone restano solo bombe, il prossimo tavolo ne
  sceglie una che si disinnesca senza malus e il round chiude. Il malus spetta
  solo a chi sceglie una bomba avendo ancora una casella sicura.
- **Estremi:** **0** per chi si salva, fino a **−500** per chi prende la prima
  bomba. Il totale del round dipende dal numero di squadre.
- **Conduzione:** turni, miccia e tabellone sono del server. La regia non
  interviene.

### 4.8 Speed Rush

**Ruolo:** una corsa a microprove rapide: la TV mostra le corsie, il telefono
fa il gioco.

- **TV:** **90 secondi** di corsa. La corsia avanza con le risposte giuste e
  arretra con quelle sbagliate; il cronometro parte alla prima risposta. Le
  prove non si ripetono e salgono di difficoltà.
- **Telefono:** minigiochi lampo: matematica, colori, bandiere, parole,
  traduzioni, proverbi, geografia, tap, intruso, ordine e reazione.
- **Punti:** piazzamento puro, calcolato dal server: **+800** al primo,
  **−400** all'ultimo, zero a metà se N è dispari. Chi non arriva è ultimo.
- **Estremi:** da **−400** a **+800** per round.
- **Conduzione:** il telefono non può dichiarare da solo una risposta giusta o
  un arrivo: gli eventi passano dal server.

### 4.9 Tennis Battle

**Ruolo:** un duello a coppie in cui ogni risposta rimanda la palla.

- **TV:** fino a **quattro campi in parallelo** per **5 minuti**. La partita si
  gioca al meglio di due game; il punteggio è 0, 15, 30, 40. Sul 40-40 non ci
  sono vantaggi: si va direttamente al **killer point**, un solo punto decide il
  game. Le domande non compaiono in TV: arrivano sul telefono.
- **Telefono:** si risponde quando arriva la palla. Risposta giusta = palla
  rimandata, nessun punto. Risposta sbagliata o tempo scaduto = punto per
  l'avversario.
- **Difficoltà:** facili nei primi due scambi, medie dal terzo al quinto,
  difficili dal sesto. Le traiettorie e la velocità del disco cambiano con il
  tempo di risposta.
- **Punti:** **+300** a chi vince la partita, **−200** a chi la perde. Se il
  tempo scade in parità non c'è vincitore e non prende punti nessuno. Con un
  numero dispari di squadre **riposa la prima in classifica, a zero punti**:
  non entra in campo e non riceve punti a tavolino.
- **Estremi:** da **−200** a **+300** per round.
- **Conduzione:** le sfide si giocano in parallelo: il round dura il timer, non
  la somma delle partite.

### 4.10 Azzardo

**Ruolo:** puntare fiches su risposte numeriche vicine, con quote e copertura.

- **TV:** **otto manche numeriche** in due giri da quattro categorie:
  celebrità, canzoni, paesi, storia. Quattro risposte vicine per manche. La
  puntata dura **30 secondi**, il reveal 7, con 8 secondi di lettura fra le
  manche. La prima apparizione è facile, la seconda media. La TV mostra la
  domanda, poi l'immagine e il titolo dell'argomento (o la cartina) e le quattro
  risposte; manche e countdown restano in alto.
- **Telefono:** **dodici fiches da 50 punti** per manche, tutte da puntare con
  **−** e **+** sulle quattro risposte; il tocco lungo aggiunge fiches e si ferma
  a 12. Non c'è un tasto CONFERMA: il contatore grande mostra `N/12`. A **12/12**
  parte una pausa di **1,5 secondi** con barra e **ANNULLA**; se non si tocca
  nulla la puntata parte da sola e il telefono passa a «puntata inviata»,
  altrimenti basta togliere una fiche per annullare l'invio. Con meno di 12
  fiches a scadenza la squadra **non gioca la manche** (`played: false`, nessuna
  puntata parziale, nessun riempimento automatico). Il server è la fonte di
  verità: rifiuta puntate incomplete o arrivate dopo la chiusura del round e
  tratta i duplicati in modo idempotente.
- **Vincita:** `50 × fiche giuste × quota × copertura`, con quota ×2 facile,
  ×3 media, ×4 difficile e copertura ×1,0 su una risposta, ×0,9 su due, ×0,7 su
  tre, ×0,67 su quattro. Tetto di **+500** a manche. Se la risposta giusta non è
  la puntata più alta, la vincita scende di **100 per ogni fiche di scarto**
  dalla seconda.
- **Perdita:** `50 × fiche sbagliate × 100/80/60/40%`, senza copertura, con la
  scala che riparte a ogni giro. Chi non completa le 12 fiches non gioca la
  manche e paga la penalità di chi non punta. Tetto di **−500** se la giusta
  resta vuota, **−450** con una fiche sulla giusta, **−400** con due o più.
- **Estremi:** il round si ferma a **+4000** e **−4000**. Con tutte le fiches
  piazzate il minimo effettivo è **−3160**; chi non punta mai arriva a
  **−4000**. La perdita non porta la classifica sotto zero.
- **Conduzione:** le fiches le valida il server. La regia non deve controllare
  a mano le puntate.

### 4.11 Ultima spiaggia

**Ruolo:** l'ultima domanda prima dell'Arena, con un livello di rischio da
scegliere.

- **TV:** una categoria per apparizione e cinque livelli: **100, 200, 300, 400,
  500**. Dodici secondi per scegliere il livello, venti per rispondere, dieci
  di reveal.
- **Telefono:** si sceglie un livello non ancora consumato, poi si risponde. Ogni
  livello si consuma **una volta per squadra in tutta la serata**.
- **Punti:** risposta giusta **+livello**; sbagliata o scaduta **−livello
  intero**. Il livello resta consumato anche in caso di errore. Chi non sceglie
  prende il livello più basso rimasto e gioca comunque la domanda: se sbaglia o
  non risponde, paga quel livello.
- **Estremi:** da **−500** a **+500** per apparizione; cinque apparizioni, quindi
  da **−2500** a **+2500** nell'arco della serata.
- **Conduzione:** è il gioco in cui la scelta del livello conta quanto la
  risposta. La TV mostra i livelli già spesi.

### 4.12 Arena Battle Royale

**Ruolo:** una battle royale a domande rapide dentro un cerchio che si chiude.

- **TV:** **130 secondi** di round. Il cerchio resta fermo per i primi 20
  secondi, poi si restringe; chi resta fuori viene eliminato. La classifica è in
  tempo reale.
- **Telefono:** **VERO / FALSO** (o quattro opzioni) una domanda dopo l'altra.
  Chi è eliminato o inattivo non riceve nuove domande.
- **Punti:** **+10** per risposta giusta e **−10** per risposta sbagliata. Il
  piazzamento finale **non assegna più punti**: il punteggio è il totale dei
  ±10 arrivati dalle risposte. Il server controlla anche l'inattività (15
  secondi) e applica la penalità di distanza.
- **Estremi:** non c'è un tetto al numero di risposte, quindi massimo e minimo
  non sono confrontabili con gli altri giochi.
- **Conduzione:** il round chiude quando scade il timer o quando resta un solo
  giocatore in cerchio. Non serve validare le risposte.

### 4.13 Biglie

**Ruolo:** la gara di biglie simulata dalla TV, l'unico gioco in cui il tavolo
sceglie e poi guarda.

- **TV:** quattro round separati nella serata. Ogni round ha **due gare** su due
  delle otto piste: rally (terra), F1 (asfalto), neve, acqua, vetro, sabbia,
  spazio e magma. La coppia di piste la sceglie il seme del round.
- **Telefono:** ogni tavolo sceglie **una biglia**, una volta sola, in ordine
  sorteggiato; l'ultimo prende quella che resta. Durante la corsa non si gioca
  dal telefono.
- **Punti:** ogni gara paga il piazzamento con la formula `rankPoints`:
  **+500** al primo, **−400** all'ultimo, zero a metà se N è dispari. I punti
  delle due gare si sommano. Con 8 squadre una gara vale
  `500, 380, 250, 130, −100, −200, −300, −400`; con 6 squadre
  `500, 330, 170, −130, −270, −400`.
- **Estremi:** da **−800** a **+1000** per round; quattro round, quindi da
  **−3200** a **+4000** nell'arco della serata.
- **Conduzione:** la corsa è autonoma; la TV mostra ordine d'arrivo e punti. Il
  round intero dura circa **2'55"**.

---

## 5. I cinque bonus

I bonus **non consumano un round**. Ne parte uno per atto, in un round interno
scelto dal seme all'inizio della serata: gli slot possibili sono **2, 3, 5, 6 o
7** dell'atto, mai l'apertura, mai il quarto (classifica rapida), mai l'ultimo
(classifica dettagliata). La Caccia al tesoro evita, quando possibile, di
lasciare subito dopo un gioco in tempo reale, perché si gioca in piedi.

I punti del bonus entrano in classifica **una sola volta, alla chiusura**. Dopo
il riepilogo la TV mostra otto secondi di risultato e dieci di conto alla
rovescia: in tutto diciotto secondi, poi la scaletta riprende da sola dal round
successivo. Pausa, classifica, demo o comando manuale annullano il conto.

| Atto | Bonus | Punti |
|---|---|---|
| 1 | **Karaoke** | +100 / +150 / +200 / +250 / +300 per manche, massimo **+1000** |
| 2 | **Sette e Mezzo** | +500 per la vittoria, +1000 col naturale; premio del bar |
| 3 | **Caccia al tesoro** | +100 / +200 / +500 per tesoro, cumulabili, nessun malus |
| 4 | **Cavallo di battaglia** | Nessun punto in classifica; premio del bar |
| 5 | **Casino · 7 manche** | +100 / +200 / +100 / +100 / +1000, massimo **+1500** |

### 5.1 Karaoke

Cinque manche da una clip di **30 secondi** con testo sincronizzato. La musica
si ferma a fine riga, senza preavviso: il primo tavolo che prenota prende il
microfono fisico e canta le frasi successive. La regia dice **CORRETTO** o
**SBAGLIATO**. Sbagliare non toglie punti, blocca il tavolo per quella manche e
riapre le prenotazioni. Le canzoni sono pescate senza ripetizioni dalla banca
del kit; i brani senza testo sincronizzato non entrano nella banca e, se non ce
ne sono di disponibili, il bonus si salta.

### 5.2 Sette e Mezzo

Un turno per tavolo, **15 secondi** per decidere **CARTA** o **STAI**. La prima
carta della squadra è coperta e la vede solo il telefono. Il banco gioca dopo e
chiama carte finché non vi batte; il pareggio è suo. Chi batte il banco
prende **+500**; il **sette e mezzo naturale** paga **+1000**. Sconfitta e
pareggio non tolgono punti. Il premio concordato con il bar lo consegnano
barista e presentatore.

### 5.3 Caccia al tesoro

Cinque minuti di mappa sul telefono, con joystick (in basso c'è solo quello)
e tesori da passare sopra. Sopra il personaggio la targhetta col nome della
squadra cambia colore (**ghiaccio, freddo, tiepido, caldo, qui**) e batte più
forte quando il tesoro è vicino; la camera segue il personaggio, senza bussola.
In mappa ci sono **due premi per partecipante**; quelli non raccolti alla
scadenza si perdono. Ogni tesoro vale **+100** (scontato), **+200**
(impegnativo) o **+500** (raro); i punti sono cumulabili e non c'è alcun malus.
La mappa è quella generata per il locale e non è la stessa cosa del tabellone
della serata.

### 5.4 Cavallo di battaglia

Ogni squadra sceglie la propria categoria dal telefono, poi la TV pone **otto
domande flash**. Vince chi ha più risposte corrette; a pari punti vince chi
chiude prima le otto domande, se nessuna le chiude la prima in elenco; con zero
risposte giuste il premio non viene assegnato. L'app
**non assegna punti**: il premio concordato con il bar lo consegnano barista e
presentatore.

### 5.5 Casino · 7 manche

Sette manche: colore, dozzina, parità e alto/basso, una girata ciascuna con
scelta entro dieci secondi; poi un numero da 0 a 36, scelto una volta e tenuto
per tre girate. Punti: **+100** colore, **+200** dozzina, **+100** parità,
**+100** alto/basso, **+1000** numero beccato. Il numero paga una volta sola,
anche se esce in più girate. Sullo zero incassa il banco. Massimo **+1500**.

---

## 6. Punteggi e classifiche

### 6.1 Estremi per apparizione

| Gioco | Massimo | Minimo | Note |
|---|---:|---:|---|
| Quiz | +1000 | −1000 | 4 manches, quota scalata dal tempo |
| Musica | +1000 | −250 | 5 manche; la partita di 4 apparizioni vale +4000/−1000 |
| Indovina chi | +2000 | −2000 | 4 manches da ±500 scalati dal tempo |
| Ruota della fortuna | +1000 | −1000 | 2 manches da ±500 scalati dal tempo |
| Timeline | +200 / +300 / +400 | −200 | secondo il formato a 4 / 6 / 8 eventi |
| Time Buzzer | +1800 | −600 | 3 manche; +600 solo col tempo perfetto |
| Bomba | 0 | −500 per squadra | solo malus; il totale del round dipende da N |
| Speed Rush | +800 | −400 | piazzamento |
| Tennis Battle | +300 | −200 | con N dispari la prima riposa a 0 |
| Azzardo | +4000 | −4000 | minimo effettivo −3160 con tutte le fiches piazzate |
| Ultima spiaggia | +500 | −500 | per apparizione; 5 apparizioni in serata |
| Arena | nessun tetto | nessun tetto | ±10 per risposta, senza piazzamento |
| Biglie | +1000 | −800 | due gare per round |

### 6.2 Come si legge la classifica

La classifica somma i punti di tutti i round e dei bonus. Non c'è una
normalizzazione per numero di giochi: tutti i tavoli giocano la stessa scaletta.
I punti negativi sono punti veri: Quiz, Bomba, Musica e le altre modalità a
malus possono portare una squadra sotto zero. L'Azzardo fa eccezione: la
perdita viene tagliata sui punti posseduti e non porta la classifica sotto zero.
La classifica rapida è una fotografia
a metà atto; quella dettagliata mostra la situazione a fine atto. La finale
arriva dopo il bonus dell'atto 5.

### 6.3 Punti che non sono in classifica

Il **Cavallo di battaglia** non assegna punti. I premi del bar di **Sette e
Mezzo** e **Cavallo** sono gestiti da barista e presentatore, fuori dall'app.
Il **Sette e Mezzo**, invece, assegna anche +500/+1000: il premio del bar è in
aggiunta, non in sostituzione.

---

## 7. Telefoni, regia e recupero

### 7.1 Ingresso e telefoni

La TV mostra un QR che apre `/play?game=<id>`. La squadra scrive il nome (da 2
a 16 caratteri), può aggiungere una foto facoltativa e sceglie il tema-colore.
Il telefono conserva un token: refresh, blocco schermo o rientro dalla stessa
rete riprendono la stessa squadra. Se il token è perso, il nome da solo non
basta a rientrare.

Prima del round 1 la regia può avviare la **prova dei pulsanti**: tocco, scelta,
trascinamento, vibrazione e collegamento. Il round resta bloccato finché tutti
non finiscono, salvo **AVVIA COMUNQUE**.

### 7.2 Regia

Il pannello `/admin` mostra stato partita, round, versione dello stato,
dispositivi online e ultimo evento. I comandi principali sono:

- **PARTI** per aprire il round o passare al successivo;
- **PROSSIMA MANCHE** per anticipare una manche;
- **PAUSA / RIPRENDI** per fermare timer e input;
- **MOSTRA CLASSIFICA** per portare la classifica in TV;
- **CHIUDI BONUS** per uscire prima da un bonus;
- **FOTO, POSTER, DIPLOMI** per il selfie del tavolo e i materiali di fine
  serata.

Nei giochi a voce la regia vede la soluzione e i due pulsanti **CORRETTO** e
**SBAGLIATO**; negli altri il pannello dice che non serve validazione.

### 7.3 Recupero e riconnessione

TV, regia e ogni telefono hanno token separati. Dopo una riconnessione il client
chiede lo stato e riceve snapshot ed eventi mancanti; la TV salva checkpoint
delle modalità e la classifica dopo ogni variazione. Un refresh non riparte da
zero. La pausa ferma anche i timer; alla ripresa si continua dalla stessa fase.
Se la TV mostra **Round ripristinabile**, la regia preme **Riprendi**; **Chiudi
round** serve solo per abbandonare quella fase.

---

## 8. Cosa deve sapere il presentatore

1. **Non leggere le soluzioni ad alta voce** prima del reveal: nei giochi a
   validazione umana la soluzione è nel pannello della regia.
2. **Ascoltare la prima prenotazione**: il server accetta una sola squadra per
   round; le altre aspettano.
3. **Non ricreare la partita** per un errore di punteggio: il punteggio è già
   contato e la partita contiene lo stato.
4. **Controllare i dispositivi online** prima di partire: se sono a zero, il
   problema è il collegamento, non le squadre.
5. **Rispettare i tempi di lettura**: la TV mostra la domanda prima del timer,
   ma il countdown non si ripete.
6. **Le classifiche non si anticipano** con un tocco duplicato: **PARTI** due
   volte nello stesso istante non serve.

---

## 9. Limiti noti

Questa descrizione segue il comportamento eseguito. I testi di manuali, demo,
README e regole sono allineati al codice; i limiti che restano sono quelli di
seguito.

Altri limiti già dichiarati nel progetto:

- il flusso con molti telefoni reali non è ancora stato provato dal vivo;
- la prova da un telefono in 4G non è stata eseguita: mancano un telefono
  fisico e il tunnel reale del kit;
- il sito è pubblicato su https://quizzone.party e la release R2 è caricata;
  il Launcher Windows x64 è pubblicato in `launcher/…` e `/api/launcher`
  risponde 200; l'avvio headless su dati puliti è verificato, manca la prova
  su un PC fisico;
- il core include `cloudflared` 2026.12.0;
- la resa visiva e sonora dei bonus va verificata su TV e telefoni reali;
- alcuni tempi e stati dei round vivono ancora nella TV; i punteggi critici
  sono validati dal server dove previsto. La sessione completa dei bonus
  (stato, punti, pausa) è salvata sul server dal 17 dicembre 2026.

La procedura per chiudere deploy e prova 4G è in
[`docs/PRODUZIONE-PUB.md`](docs/PRODUZIONE-PUB.md). Lo stato corrente e ciò che
resta da provare sono in [`docs/STATUS.md`](docs/STATUS.md).
