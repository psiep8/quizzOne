# quizzOne — Guida e copione del presentatore

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

> Per chi conduce la serata. Dice **cosa vedi**, **cosa premi**, **cosa succede**
> prima, durante e dopo ogni round — e soprattutto **cosa dire al microfono**
> quando mostri le demo prima di far partire un gioco o un bonus. Le frasi da
> leggere sono nelle sezioni **5** (giochi) e **6** (bonus); il copione della
> presentazione generale è in [`../PRESENTAZIONE-QUIZZONE.md`](../PRESENTAZIONE-QUIZZONE.md),
> i pulsanti del pannello in [`PANNELLO-ADMIN.md`](PANNELLO-ADMIN.md) e il
> manuale delle squadre in [`MANUALE-TELEFONO.md`](MANUALE-TELEFONO.md).

---

## 1. I tre schermi

| Schermo | Indirizzo | Chi lo guarda |
| --- | --- | --- |
| **TV** | `/tv` | Tutti. Mostra QR, domande, tabelloni, timer, classifiche. |
| **Regia** | `/admin` | Solo il presentatore, dal telefono o dal tablet. |
| **Telefoni** | `/play` | Ogni squadra, dopo aver inquadrato il QR. |

La regia **non vota** e **non risponde**: decide solo se una risposta a voce è
giusta o sbagliata, e quando la serata avanza.

---

## 2. Accendere e abbinare la regia

1. Accendi il backend e apri la TV su `/tv`. Nella lobby compaiono
   **PARTITA #N** e il riquadro **REGIA**, con il codice a 6 cifre e il QR.
   Il codice compare **da solo**, si rinnova alla scadenza e dopo ogni uso.
2. Apri `/admin` sul telefono del presentatore e **inquadra il QR REGIA**: il link
   è già `/admin?pair=<codice>` e l'abbinamento è immediato. In alternativa scrivi
   le 6 cifre: appena entra l'ultima, il pannello si abbina senza premere altro.
3. La regia **ricorda il dispositivo**: dopo un ricaricamento o una caduta di rete
   non serve un nuovo codice. Se compare **🔒 REGIA NON ABBINATA**, il codice
   vecchio è scaduto: guarda la TV, ce n'è già uno nuovo.
4. La regia è abbinata quando il riquadro **📡 CONNESSIONI & SALVATAGGIO**
   mostra lo stato della partita.

> Dopo 5 codici sbagliati la partita blocca i tentativi per un minuto: non è un
> guasto, aspettate e riprovate. Se la regia è già abbinata, riaprire `/admin`
> non richiede il codice: la sessione è salvata nel browser.

---

## 3. Pre-volo (5 minuti, prima di far entrare le squadre)

1. **Stato partita** nella diagnostica: deve rispondere, con **Dispositivi
   online** a zero prima che entrino i telefoni.
2. **Round aperto: no**. Se è *sì* c'è un round rimasto appeso: premi
   **⏸️ PAUSA / RIPRENDI** e poi di nuovo, oppure **▶️ PARTI** per chiuderlo.
3. **🗂️ CATEGORIE & TIMELINE**: accendi solo le categorie che vuoi giocare.
   🕒 Timeline va acceso solo sulle categorie con eventi ordinabili.
4. **🧪 PROVA DEI PULSANTI**: premi **▶️ AVVIA / RIFAI PROVA** e fai toccare ogni
   telefono. La riga finale diventa **TUTTI PRONTI**; in alternativa
   **⏭️ SALTA PROVA** oppure **⚠️ AVVIA COMUNQUE**.
5. **▶️ PARTI** è grigio finché la prova non è completa: è voluto.

---

## 4. Le demo prima di partire (il metodo)

Il compito principale del presentatore è **spiegare il gioco prima che parta**,
con la sala che guarda la TV. Per questo esistono le demo: un piccolo video del
gioco vero, in tre battute — **GUARDA** (cosa si vede in TV), **TOCCA** (cosa si
fa sul telefono), **PUNTI** (le cifre ufficiali).

**Ci sono demo per tutti i 13 giochi e per tutti i 5 bonus**, più l'introduzione
della serata: 19 voci in tutto. Nella scheda **🎬 DEMO — TUTTI I GIOCHI E I BONUS**
della regia trovi, nell'ordine: **LA SERATA**, i 13 giochi della scaletta, poi
**KARAOKE, SETTE E MEZZO, CACCIA AL TESORO, CAVALLO DI BATTAGLIA, CASINO · 7 MANCHE**.

1. Prima di un round (o di un bonus), in regia apri la scheda **🎬 DEMO** e
   tocca il nome del gioco/bonus che state per fare.
2. Premi **▶️ APRI IN TV**. La TV mostra la demo; **i telefoni restano dove
   sono** e lo stato della partita non cambia. Puoi anche aprire direttamente
   `/demo/<CHIAVE>?regia=1` dalla TV: con `?regia=1` compaiono **SALTA** e la
   nota per il presentatore, e non va in onda nulla ai telefoni.
3. Mentre la demo scorre, **recita il copione** delle sezioni 5 e 6: una frase
   per la TV, una per il telefono, una per i punti. Le tre battute durano
   9 + 6 + 5 secondi: se la sala ha capito prima, premi **SALTA**; se vuoi
   ripassare, puoi rilanciare la demo.
4. Quando tutti hanno capito, premi **✖️ CHIUDI DEMO**, poi **▶️ PARTI** per
   far partire davvero il round (il bonus si apre da solo o dal pulsante del
   bonus).

> Regola d'oro: la demo mostra la meccanica, tu metti la voce. Non leggere di
> corsa e non anticipare la soluzione: spiega **cosa guardare**, **cosa toccare**
> e **quanto vale**, poi lascia parlare il tabellone.

---

## 5. Copione demo — i 13 giochi

Ogni scheda indica la chiave della demo in regia, cosa si vede in TV, cosa fanno
le squadre sul telefono, i punti ufficiali e **la frase da dire al microfono**.
I numeri sono gli stessi del manuale sul telefono e della tabella **PUNTI**.

### 🧠 QUIZ — `/demo/QUIZ`

- **TV:** domanda e quattro risposte A, B, C, D, 15 secondi per manche, quattro
  manche. A tempo scaduto la risposta giusta si illumina.
- **Telefono:** tocca A, B, C o D. Un solo invio per manche, poi il telefono si
  blocca. Non c'è prenotazione: rispondono tutti.
- **Punti:** il round vale 1000 punti in tutto, ripartiti sulle quattro manche
  dal peso della difficoltà (facile 1, media 2, difficile 3). Ogni quota scala
  col tempo rimasto: la sbagliata costa la stessa quota, non rispondere vale 0.
  Round da **−1000 a +1000**.
- **Da dire al microfono:** «Quattro domande, quindici secondi ciascuna. In TV
  vedete la domanda, sul telefono toccate A, B, C o D una volta sola. Più siete
  veloci giusti più vale, ma più siete veloci sbagliati più perdete: chi non
  risponde resta a zero.»

### 🕵️ INDOVINA CHI — `/demo/IMAGE_BLUR`

- **TV:** una foto sfocata si schiarisce da sola in 45 secondi; un indizio ogni
  15 secondi (vita, film, carriera, curiosità). Quattro manche, una per ambito:
  Arte/Letteratura/Storia/Scienza, Musica, Cinema/TV/Spettacolo/Attualità,
  Sport/Motori.
- **Telefono:** tocca **PRENOTATI** appena riconosci il personaggio, poi dì il
  nome a voce. Il telefono si blocca fino alla manche successiva.
- **Punti:** ogni manche vale fino a **+500 / −500** in proporzione al tempo
  rimasto; prima prenoti, più vale. Quattro manche: round da **−2000 a +2000**;
  senza prenotazione 0.
- **Da dire al microfono:** «La foto parte sfocata e si schiarisce da sola, con
  un indizio ogni quindici secondi. Appena riconoscete il personaggio toccate
  PRENOTATI e ditelo a voce: prima vi prenotate, più punti vale. Quattro manche
  da cinquecento l'una; se sbagliate perdete la quota, se non vi prenotate zero.»

### 🎵 INDOVINA LA CANZONE — `/demo/MUSIC`

- **TV:** il vinile gira e le onde si muovono attorno al disco. Il brano suona
  30 secondi di fila: nei primi 8 è molto storpiato, si apre fino a 20 e torna
  pulito entro 28-30. Alla fine la TV svela brano, anno e copertina. Quattro
  round da cinque manche, uno per tema.
- **Telefono:** tocca **PRENOTA E RISPONDI** in qualunque momento dell'ascolto,
  poi dì brano, titolo o artista al presentatore.
- **Punti:** **+200** per brano giusto in qualunque secondo; risposta sbagliata
  a voce **−50** e manche chiusa per quella squadra. Round da **−250 a +1000**,
  partita da **−1000 a +4000**: è il gioco più pesante della serata.
- **Da dire al microfono:** «Ascoltate il vinile per trenta secondi: all'inizio
  il pezzo è molto storpiato, poi si apre. Appena lo riconoscete toccate PRENOTA
  E RISPONDI e ditemi brano, titolo o artista. Giusto vale duecento a qualunque
  secondo; se sparate il nome sbagliato sono meno cinquanta e quella manche per
  voi è chiusa.»

### 🎡 RUOTA DELLA FORTUNA — `/demo/WHEEL_OF_FORTUNE`

- **TV:** un proverbio coperto si apre una lettera alla volta per 60 secondi.
  Due manche, un proverbio ciascuna.
- **Telefono:** tocca **PRENOTA E RISPONDI** quando pensi di averla, poi dì la
  frase al presentatore: la regia conferma.
- **Punti:** ogni manche vale **+500 / −500** scalati dal tempo rimasto; non
  rispondere 0. Round da **−1000 a +1000**.
- **Da dire al microfono:** «In TV c'è un proverbio che si scopre lettera per
  lettera in sessanta secondi. Quando lo avete capito prenotatevi e ditelo ad
  alta voce: vale fino a cinquecento a manche, ma sbagliare costa altrettanto.»

### 🕰️ TIMELINE — `/demo/TIMELINE`

- **TV:** carte-evento da ordinare dal passato al presente: 4 all'atto 2, 6
  all'atto 4, 8 all'atto 5.
- **Telefono:** trascina le carte con il dito. L'ordine viene inviato da solo e
  puoi correggerlo fino allo scadere; l'ordine iniziale è già una risposta.
- **Punti:** per posizioni esatte: 4 carte **+200 / −200**, 6 carte **+300 /
  −200**, 8 carte **+400 / −200**.
- **Da dire al microfono:** «Mettete gli eventi in ordine dal più antico al più
  recente: trascinate le carte sul telefono, si salva da solo e potete
  sistemarlo fino alla fine. Conta ogni posizione giusta: con otto carte si va
  da meno duecento a più quattrocento.»

### ⏱️ TIME BUZZER — `/demo/TIME_BUZZER`

- **TV:** un cronometro corre senza numeri. Tre manche da 20 secondi per round,
  due round; il bersaglio è segreto, tra 5 e 20 secondi.
- **Telefono:** tocca **STOP** al momento giusto. Sul telefono non c'è alcun
  cronometro: si va a sensazione. Tutti giocano tutte e tre le manche; chi non
  preme è ultimo.
- **Punti:** **+300** al primo di manche, **−200** all'ultimo, 0 a metà;
  **+600** a chi centra il bersaglio entro 50 ms. I punti si sommano fra le
  manche.
- **Da dire al microfono:** «Parte un cronometro senza numeri: toccate STOP sul
  telefono quando vi sembra il momento giusto. Il bersaglio è segreto e tutti
  giocate tutte e tre le manche; chi non preme è ultimo. Primo più trecento,
  ultimo meno duecento, centro perfetto più seicento.»

### 💣 BOMBA — `/demo/BOMBA`

- **TV:** un tabellone coperto su un argomento, con caselle vere e bombe; un
  turno a testa. Prima del via avete 30 secondi per leggere l'argomento.
- **Telefono:** tocca una casella **solo quando la TV indica il tuo turno**.
- **Punti:** casella vera = **0** e resti in gioco; bomba = eliminato dal round
  con malus da **−500** alla prima (con 4 bombe), poi −380, −250, −130. Chi non
  sceglie in tempo è fuori come se avesse preso una bomba. Il malus scala dal
  totale anche sotto zero.
- **Da dire al microfono:** «Tabellone coperto, un turno a testa: leggete
  l'argomento per trenta secondi, poi toccate una casella solo quando vi chiama
  la TV. Le caselle vere non fanno punti ma vi tengono in vita; la bomba vi
  elimina e costa fino a cinquecento punti. Se non scegliete in tempo è come una
  bomba.»

### ⚡ SPEED RUSH — `/demo/SPEED_RUSH`

- **TV:** le corsie delle squadre avanzano; le domande restano sul telefono. Al
  primo arrivo partono 20 secondi di conto alla rovescia; senza arrivi la corsa
  chiude a 150 secondi.
- **Telefono:** risposte lampo (matematica, colori, bandiere, parole,
  traduzioni): tocca il più veloce. Ogni errore fa arretrare la corsia; servono
  circa 28 risposte giuste per il traguardo.
- **Punti:** piazzamento puro: **+800** al primo, **−400** all'ultimo, 0 a metà
  se le squadre sono dispari; chi non arriva si classifica per progresso.
- **Da dire al microfono:** «Sul telefono arrivano prove lampo, in TV vedete
  solo le corsie. Toccate la risposta giusta più veloci che potete: ogni errore
  vi fa arretrare. Primo più ottocento, ultimo meno quattrocento; quando arriva
  il primo avete venti secondi per tagliare il traguardo.»

### 🎾 TENNIS BATTLE — `/demo/TENNIS_BATTLE`

- **TV:** un campo da tennis con la pallina che passa da un tavolo all'altro.
  Partita al meglio di tre game; sul 40-40 si va dritti al killer point, senza
  vantaggi.
- **Telefono:** rispondi quando la pallina arriva dalla tua parte, entro 12
  secondi a servizio. Giusta = rimandi la palla; sbagliata o scaduta = punto per
  l'avversario.
- **Punti:** **+300** a chi vince la partita, **−200** a chi la perde, 0 a chi
  riposa.
- **Da dire al microfono:** «Quando la pallina è dalla vostra parte rispondete
  sul telefono entro dodici secondi: giusta la rimandate, sbagliata è punto per
  l'avversario. Al meglio di tre game, sul quaranta pari un solo punto decide il
  game. Vincere vale più trecento, perdere meno duecento.»

### 🏟️ ARENA — `/demo/ARENA`

- **TV:** tutti i tavoli dentro un cerchio che si stringe dopo 20 secondi e
  continua a restringersi per 130 secondi; chi resta fuori è eliminato.
- **Telefono:** vero/falso o quattro opzioni, il prima possibile. Più ti
  avvicini al centro, più il passo avanti è corto e un errore allontana di più.
- **Punti:** **+10** a risposta giusta, **−10** a sbagliata, 0 se non rispondi.
  Il piazzamento finale non assegna punti.
- **Da dire al microfono:** «Tutti dentro il cerchio, che si stringe col tempo:
  rispondete veloce, vero/falso o quattro opzioni. Ogni giusta vale più dieci,
  ogni sbagliata meno dieci e il piazzamento non dà punti: qui conta restare
  dentro e non sbagliare.»

### 🏝️ ULTIMA SPIAGGIA — `/demo/ULTIMA_SPIAGGIA`

- **TV:** cinque livelli (100, 200, 300, 400, 500) e la categoria estratta per
  la domanda.
- **Telefono:** scegli un livello non ancora usato, poi rispondi. Ogni livello si
  consuma una volta sola per squadra in tutta la serata. Chi non sceglie prende
  il livello più basso rimasto e gioca comunque.
- **Punti:** **+livello** se giusta, **−livello** se sbagliata o scaduta (fino
  a ±500).
- **Da dire al microfono:** «Cinque livelli da cento a cinquecento, ognuno lo
  potete usare una volta sola in tutta la serata. Scegliete il livello, poi
  rispondete: giusto lo guadagnate, sbagliato o fuori tempo lo perdete. Tenete
  i livelli alti per quando siete sicuri.»

### 📊 AZZARDO — `/demo/AZZARDO`

- **TV:** una domanda numerica con quattro valori vicini; otto manche, due giri
  da quattro categorie (celebrità, canzoni, paesi, storia).
- **Telefono:** 12 fiches da 50 punti, tutte da distribuire con **+** e **−**
  sulle quattro risposte, senza tasto CONFERMA. A 12/12 parte una pausa di 1,5
  secondi con **ANNULLA**, poi l'invio è automatico. Con meno di 12 fiches a
  scadenza la squadra non gioca la manche e paga la penalità.
- **Punti:** tetti **+500 / −500** a manche, **+4000 / −4000** al round.
  Coprire più risposte riduce la vincita (×1,0 · ×0,9 · ×0,7 · ×0,67) ma non la
  perdita; se la risposta giusta resta vuota si arriva a −500.
- **Da dire al microfono:** «Otto manche numeriche: avete dodici fiches da
  cinquanta punti e dovete metterle tutte sul tavolo con più e meno. A dodici
  parte l'invio da solo dopo un attimo, con ANNULLA se ripensate. Potete coprire
  più risposte, ma coprire paga meno; se lasciate vuota la giusta rischiate fino
  a meno cinquecento.»

### 🎱 BIGLIE — `/demo/BIGLIE`

- **TV:** otto piste diverse (rally, F1, neve, acqua, vetro, sabbia, spazio,
  magma) e le biglie che corrono. Quattro round, due gare per round.
- **Telefono:** quando la TV chiama il tuo tavolo scegli la biglia; resta la
  stessa per le due gare del round.
- **Punti:** **+500** al primo di gara, **−400** all'ultimo, 0 a metà se le
  squadre sono dispari. Le due gare si sommano.
- **Da dire al microfono:** «Quando vi chiama la TV scegliete la biglia: resta
  la stessa per le due gare del round. Poi guardate la corsa in TV: primo più
  cinquecento, ultimo meno quattrocento, e i punti delle due gare si sommano.»

---

## 6. Copione demo — i 5 bonus (ci sono tutti)

Anche i bonus hanno la demo in regia, esattamente come i giochi: nella scheda
**🎬 DEMO** tocca **KARAOKE**, **SETTE E MEZZO**, **CACCIA AL TESORO**,
**CAVALLO DI BATTAGLIA** o **CASINO · 7 MANCHE**, premi **▶️ APRI IN TV** e
leggi il copione prima che il bonus parta. I bonus entrano in classifica alla
chiusura, una volta sola.

### 🎤 KARAOKE — Atto 1 — `/demo/BONUS_KARAOKE`

- **TV:** il testo karaoke scorre e parte la clip da 30 secondi. Verso metà
  clip, a fine riga, la musica si ferma senza preavviso: è il momento del
  microfono.
- **Telefono:** al silenzio tocca **PRENOTA IL MICROFONO**; vale il primo
  tocco. Chi prenota prende il microfono fisico e canta le frasi successive. La
  regia ha 30 secondi per **CORRETTO** o **SBAGLIATO**.
- **Punti:** cinque manche da **+100 / +150 / +200 / +250 / +300**, massimo
  **+1000**. Sbagliare = 0 (nessun malus) e riapre le prenotazioni alle altre
  squadre.
- **Da dire al microfono:** «Silenzio in aula: parte la canzone e il testo
  scorre in TV. A un certo punto la musica si ferma senza avviso: il primo che
  prenota dal telefono prende il microfono e canta le frasi successive. Giusto
  prende i punti della manche, sbagliato niente ma non perdete nulla e il
  microfono torna libero.»

### 🃏 SETTE E MEZZO — Atto 2 — `/demo/BONUS_SETTE_E_MEZZO`

- **TV:** il tavolo da gioco con le carte; gioca un tavolo alla volta, chiamato
  dal fondo della classifica. **Il banco gioca dopo di voi e chiama finché non
  vi batte, il pareggio è suo.**
- **Telefono:** quando la TV chiama il tuo tavolo, 15 secondi per scegliere
  **CARTA** o **STAI**. Il Re di denari è la matta.
- **Punti:** chi batte il banco prende **+500** (**+1000** col sette e mezzo
  naturale) e il premio concordato con il bar; sconfitta e pareggio = 0, nessun
  malus.
- **Da dire al microfono:** «Un tavolo alla volta contro il banco: sul telefono
  scegliete CARTA o STAI in quindici secondi, avvicinandovi a sette e mezzo
  senza sballare. Il banco gioca dopo di voi e chiama finché non vi batte, il
  pareggio è suo. Chi lo batte prende i punti e il premio del bar.»

### 🗺️ CACCIA AL TESORO — Atto 3 — `/demo/BONUS_CACCIA`

- **TV:** un minuto di regole, poi la mappa si apre per cinque minuti con i
  personaggi e i tesori. In mappa ci sono due premi per partecipante.
- **Telefono:** si muove con il joystick in basso. Sopra il personaggio la
  targhetta col nome della squadra cambia colore e batte più forte quando il
  tesoro è vicino: **ghiaccio, freddo, tiepido, caldo, qui**. Passa sopra al
  tesoro per raccoglierlo.
- **Punti:** tesori da **+100 / +200 / +500**, cumulabili, **nessun malus**;
  quelli non raccolti alla scadenza si perdono.
- **Da dire al microfono:** «Cinque minuti sulla mappa, in basso c'è solo il
  joystick. Guardate la targhetta col vostro nome sopra il personaggio: più
  batte e più si colora, più il tesoro è vicino. Passateci sopra per
  raccoglierlo: cento, duecento o cinquecento punti, senza mai perdere nulla.»

### 🐎 CAVALLO DI BATTAGLIA — Atto 4 — `/demo/BONUS_CAVALLO`

- **TV:** tabellone con le categorie e i punti delle squadre; otto domande
  flash di fila, poi il vincitore.
- **Telefono:** vota la categoria della propria squadra, poi tocca la risposta
  giusta a ogni domanda.
- **Punti/premio:** **premio del bar** al vincitore (nessun punto in classifica).
  Vince chi ha più risposte giuste; a pari conta chi chiude prima le otto
  domande, se nessuna le chiude la prima in elenco. Con zero risposte giuste il
  premio non si assegna.
- **Da dire al microfono:** «Scegliete la categoria della vostra squadra, poi
  otto domande flash sul telefono. Vince chi ne azzecca di più e si porta a
  casa il premio del bar: qui non si fanno punti in classifica, e a pari merito
  conta chi finisce prima.»

### 🎰 CASINO · 7 MANCHE — Atto 5 — `/demo/BONUS_CASINO`

- **TV:** la ruota del casinò con la pallina. Sette manche: quattro puntate di
  configurazione, poi il numero secco su tre girate.
- **Telefono:** scegli una casella entro 10 secondi a ogni manche. Alla quinta
  manche scegli un numero da 0 a 36: resta quello per tutte e tre le girate.
- **Punti:** **+100** colore, **+200** dozzina, **+100** parità, **+100**
  alto/basso, **+1000** al numero (una volta sola anche se esce più volte).
  Massimo **+1500**; sbagliare = 0, nessun malus.
- **Da dire al microfono:** «Sette manche alla ruota: sulle prime quattro
  puntate colore, dozzina, pari o dispari, alto o basso. Poi scegliete un
  numero che resta per tre girate: se esce vale mille punti una volta sola.
  Sbagliare non costa nulla.»

---

## 7. Il pannello in un colpo d'occhio

| Riquadro | A cosa serve |
| --- | --- |
| **✅ SOLUZIONE** (in alto) | La risposta corretta del round. Non leggerla alle squadre. |
| **📡 CONNESSIONI & SALVATAGGIO** | Stato, round, eventi salvati, round aperto, domande usate, dispositivi online. |
| **🧪 PROVA DEI PULSANTI** | Il controllo dei telefoni. |
| **🗂️ CATEGORIE & TIMELINE** | Accendere/spegnere categorie, flag Timeline, aggiungerne una. |
| **🎬 DEMO** | Spiegare un gioco o un bonus in TV senza toccare la partita (sezioni 5 e 6). |
| **🎬 CONTROLLO FLUSSO** | I pulsanti che fanno avanzare la serata. |
| **Riquadro centrale** | Prenotazione, decisione, tabella punti del round. |

### I pulsanti

| Pulsante | Cosa fa | Quando |
| --- | --- | --- |
| **▶️ PARTI** | Apre il round successivo. | All'inizio di ogni round. |
| **🎵 PROSSIMA MANCHE** | Passa alla manche dopo (Canzone, Time Buzzer…). | Solo nei giochi a manche. |
| **🏆 MOSTRA CLASSIFICA** | Anticipa la classifica rapida in TV. | Quando vuoi commentare i punti. |
| **⏸️ PAUSA / RIPRENDI** | Copre TV e telefoni e ferma i timer. | Imprevisto, telefono da sistemare. |
| **↺ RIVEDI INTRO** | Rimette la presentazione iniziale in TV. | Per ripetere le regole. |
| **🎄 NATALE ON/OFF** | Tema natalizio su TV e telefoni. | Solo estetica, non cambia i punti. |
| **🎰 🃏 🐎 BONUS** | Apre il bonus dell’atto. | La TV lo apre da sola in un round interno dell’atto; qui serve solo per lanciarlo a mano. |
| **✖️ CHIUDI BONUS** | Chiude il bonus in TV. | A bonus concluso. |
| **🎬 APRI IN TV / ✖️ CHIUDI DEMO** | Apre o chiude la demo scelta. | Per spiegare un gioco o un bonus prima di farlo partire. |

Sulla TV, in basso: **🔊 audio**, **⏸️ pausa**, **🎨 tema**, **AVANTI** (round
successivo). Il reset della partita compare solo nella schermata di fine partita
(**RESETTA PARTITA**) e va usato solo se siete davvero fuori strada.

---

## 8. Un round, passo per passo

1. **Prima**: annuncia il gioco. Apri la **DEMO** del gioco (o del bonus),
   recita il copione della sezione **5** o **6** e chiudi con **✖️ CHIUDI DEMO**.
2. Premi **▶️ PARTI**. La TV estrae la modalità e la categoria, poi mostra la
   domanda; i telefoni si accendono.
3. **Durante**: guarda la TV per il tempo e la diagnostica per i telefoni.
   I telefoni spenti compaiono come offline: non serve ricreare nulla.
4. **Prenotazione** (Indovina chi, Musica, Ruota): quando il riquadro dice
   **🎤 Giocatore Prenotato!**, ascolta la risposta a voce.
   - **✅ CORRETTO** assegna i punti mostrati in **Se corretto**.
   - **❌ SBAGLIATO** applica la penalità mostrata in **Se sbagliato**.
   - **Musica:** i primi 8 s sono volutamente molto distorti (bassi, riverbero,
     filtro chiuso); il brano si apre fino a 20 s e torna pulito entro 28-30.
5. **Giochi senza validazione** (Quiz, Timeline, Bomba, Azzardo, Time Buzzer,
   Speed Rush, Tennis Battle, Arena, Biglie, Ultima spiaggia): il riquadro dice
   **Round in Corso** e i punti li calcola il server. Non premere nulla.
6. **Chiusura**: la TV mostra il reveal e poi la classifica se è il momento.
   Per il round dopo premi di nuovo **▶️ PARTI**.

La tabella **PUNTI** sotto il riquadro riporta *Corretto*, *Sbagliato* e
*Non risposta* del gioco in corso: è la stessa che vedono i telefoni nel manuale.

---

## 9. Le due decisioni (e come non sbagliarle)

- Il nome grande è la squadra prenotata: leggi quello, non il primo che ricordi.
- Le due anteprime dicono quanto vale la decisione **adesso**, non a fine round.
- Dopo il tocco la decisione è registrata e la prenotazione si chiude. **Non si
  annulla**: se sbagli, lascia il round com'è, spiega la correzione ad alta voce
  e continua. Ricreare la partita è peggio.
- Se il pulsante non fa nulla, la socket della regia è caduta: il pannello tenta
  di riconnettersi da solo. Aspetta la spia di connessione e riprova; la
  prenotazione resta valida.

---

## 10. Giochi simultanei: cosa guardare (e cosa non toccare)

| Gioco | Cosa fanno i telefoni | Cosa fa la regia |
| --- | --- | --- |
| **Quiz** | Ognuno tocca A/B/C/D. | Niente: punti dal server. |
| **Timeline** | Trascinano le carte; l'ordine parte da solo. | Niente. |
| **Time Buzzer** | **STOP** al momento giusto, manche dopo manche. | **🎵 PROSSIMA MANCHE** solo se vuoi anticipare. |
| **Bomba** | Un turno per squadra: scelgono una casella. | Niente: il turno lo gestisce il server. |
| **Speed Rush** | Minigiochi rapidi. | Niente. |
| **Tennis Battle** | Duello a coppie, a turno. | Niente: le coppie le decide il server. |
| **Arena** | Vero/Falso continuo, difficoltà crescente. | Niente: il cerchio e le eliminazioni sono in TV. |
| **Azzardo** | Distribuiscono le fiches. | Niente: le fiches le valida il server. |
| **Ultima spiaggia** | Scelgono livello e risposta. | Niente. |

In tutti questi casi il pannello dice **«Questa modalità non richiede
validazione admin»**: è la conferma che state facendo la cosa giusta, cioè
niente.

---

## 11. Classifiche e bonus

1. Dopo i round **4, 12, 20, 28, 36** la TV mostra la classifica **rapida**;
   dopo **8, 16, 24, 32, 40** quella **dettagliata**, con podio e festeggiamento.
   La classifica resta in TV finché non premi **▶️ PARTI**.
2. I bonus previsti sono **KARAOKE** nell’atto 1, **SETTE E MEZZO** nel 2,
   **CACCIA AL TESORO** nel 3, **CAVALLO** nel 4 e **CASINO · 7 MANCHE** nel 5.
   Ognuno parte da solo in un round interno dell’atto (mai il primo, mai
   l’ultimo). **Tutti hanno la demo** (sezione 6), da mostrare e spiegare prima
   del via.
   - **Sette e Mezzo:** un tavolo alla volta, dal fondo della classifica, 15 secondi per decidere CARTA o STAI. **Il banco gioca dopo di voi e chiama finché non vi batte, il pareggio è suo.** Chi lo batte riceve **+500** (**+1000** col sette e mezzo naturale) e il premio concordato con il bar; sconfitta e pareggio non tolgono punti.
   - **Karaoke:** parte la clip, il testo scorre in TV e la musica si ferma verso metà clip, a fine riga, senza preavviso. Silenzio in aula: il primo tavolo che prenota dal telefono prende il microfono fisico e canta le frasi successive. Tu dalla regia premi **CORRETTO** o **SBAGLIATO**: sbagliare non toglie punti, blocca quel tavolo per la manche e riapre le prenotazioni alle altre squadre. Cinque manche, punti 100/150/200/250/300.
   - **Caccia al tesoro:** cinque minuti di mappa sul telefono, in basso c'è solo il joystick. Sopra il personaggio la targhetta col nome della squadra cambia colore (**ghiaccio, freddo, tiepido, caldo, qui**) e batte come un cuore: più il tesoro è vicino, più il colore è forte e più il battito è rapido. Niente bussola: la camera segue il personaggio. Due premi per partecipante; i non raccolti si perdono; punti 100/200/500 cumulabili, nessun malus. Dillo tu: «Guardate la targhetta col vostro nome: più batte e più si colora, più il tesoro è vicino.»
3. Chiuso il bonus, la TV mostra il riepilogo per **otto secondi**, poi dieci di conto alla rovescia: in tutto diciotto secondi prima di ripartire da sola dal round successivo. **✖️ CHIUDI BONUS** serve solo a chiuderlo prima.
4. **I punti dei bonus entrano in classifica alla chiusura del bonus**, una sola volta; dopo l’ultimo si vede la classifica finale aggiornata. Dillo tu: evita le proteste.

---

## 12. Imprevisti

| Cosa succede | Cosa fare |
| --- | --- |
| La TV si blocca o si ricarica | Si ricollega e riprende dal server. Se compare **Round ripristinabile**, premi **Riprendi**. |
| Un telefono è offline | Chiedi di riaprire il link: riprende la stessa squadra. Non ricreare la partita. |
| Due squadre si prenotano insieme | Ne passa una sola, la prima arrivata. Il nome è in **Giocatore Prenotato**. |
| Una squadra protesta per i punti | Apri la tabella **PUNTI** del round e leggi la regola: è la stessa del manuale. |
| Hai deciso **SBAGLIATO** per errore | Non si annulla. Spiega la correzione e vai avanti. |
| La regia si spegne | Riapri `/admin` su un altro dispositivo: serve un **nuovo codice** dalla TV. |
| Il backend si riavvia | Alla riaccensione la partita riparte dall'ultimo stato salvato. Aspetta la diagnostica, poi **▶️ PARTI** se serve. |
| Il pubblico rumoreggia | **⏸️ PAUSA / RIPRENDI**, sistema, poi riprendi: i timer ripartono da dove erano. |

**Non** ricaricare la TV per «sistemare» e **non** ricreare la partita: la
diagnostica dice sempre se il problema è il backend o un telefono.

---

## 13. Chiusura della serata

1. Ultimo round: **Arena**, poi classifica dettagliata finale.
2. Leggi il podio, ringrazia, annuncia il premio.
3. Non cancellare la partita subito: domande usate ed eventi servono per la
   prossima serata.
4. Per la serata successiva crea una nuova partita: la banca domande riparte.

---

## 14. Frasi pronte

- Apertura: «Benvenuti al quizzOne. Da adesso la TV è il tabellone: il telefono
  è il vostro pulsante.»
- Regole: «Una risposta per round, il tempo lo decide il server, le domande non
  tornano.»
- Prenotazione: «Chi si prenota per primo ha la parola, ma sbagliare costa.»
- Classifica: «Il tabellone non sbaglia: i punti li ha calcolati il server.»
- Chiusura: «Grazie a tutti: ci vediamo alla prossima, con domande che non
  avete ancora sentito.»
