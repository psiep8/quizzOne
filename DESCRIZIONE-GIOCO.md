# quizzOne — descrizione del gioco

> **VERSIONE 4.0.0 — 5 dicembre 2026.**
> Se una regola non combacia col codice, vince il codice. Per la serata fanno fede
> `README.md` e `docs/manuale-serata.html/PDF`.

quizzOne è un **gioco a squadre da pub**: una TV condivisa, un telefono per tavolo e un
presentatore che conduce da `/admin`. Nessuna app da installare: i telefoni aprono il
browser dal QR in TV.

---

## 1. La serata in breve

- **40 round**, divisi in **5 atti da 8**.
- **13 giochi di round**, con le **Biglie** presenti quattro volte, una per atto dal
  secondo al quinto (round 11, 22, 28, 37).
- **5 bonus**, uno dentro ogni atto (in un round interno scelto dal seme).
- Classifica **rapida** dopo i round 4, 12, 20, 28 e 36; **dettagliata** dopo 8, 16, 24,
  32 e 40.
- Dopo l'ultimo bonus dell'atto 5 la TV mostra la **classifica finale aggiornata**.

| Schermata | Dispositivo | A cosa serve |
| --- | --- | --- |
| `/tv` | TV o computer collegato | Domande, giochi, classifiche, bonus |
| `/play` | smartphone di ogni squadra | Risposte, prenotazioni, scelte |
| `/admin` | smartphone del presentatore | Avvio round, pause, classifiche, bonus |

---

## 2. Scaletta attuale

| Atto | Round | Giochi in ordine |
| --- | --- | --- |
| **1** | 1–8 | Quiz · Musica · Quiz · Time Buzzer · Azzardo · Timeline · Speed Rush · Ultima spiaggia |
| **2** | 9–16 | Azzardo · Ruota · **Biglie** · Quiz · Tennis Battle · Time Buzzer · Musica · Ultima spiaggia |
| **3** | 17–24 | Quiz · Speed Rush · Indovina chi · Tennis Battle · Time Buzzer · **Biglie** · Ultima spiaggia · **Arena** |
| **4** | 25–32 | Indovina chi · Bomba · Musica · **Biglie** · Ruota · Timeline · Speed Rush · Ultima spiaggia |
| **5** | 33–40 | Quiz · Musica · Bomba · Indovina chi · **Biglie** · Timeline · Ultima spiaggia · **Arena** |

Conteggi: **5 Quiz, 4 Musica, 4 Biglie, 3 Speed Rush, 3 Time Buzzer, 3 Indovina chi,
3 Timeline, 2 Azzardo, 2 Arena, 2 Bomba, 2 Tennis, 2 Ruota, 5 Ultima spiaggia.**
Il tavolo del 21 non esiste più: al suo posto, il bonus dell'atto 2 è il Sette e Mezzo. Arena chiude gli atti 3 e 5; Ultima spiaggia è ai round
8, 16, 23, 32 e 39.

---

## 3. Giochi di round

- **Quiz** — quattro manche da 15 s a scelta multipla; il tempo rimasto decide il valore.
- **Musica** — quattro round da cinque manche, due ascolti (4 s e 12 s) per brano; prenotazione e risposta a voce; +200 al primo ascolto, +100 al secondo, errore 0 / −50.
- **Indovina chi** — quattro manche da 45 s, una per ambito; foto sfocata che si schiarisce, prenotazione e risposta a voce.
- **Ruota della fortuna** — due manche da 35 s, un proverbio ciascuna, con lettere coperte; prenotazione.
- **Timeline** — carte da ordinare; il server conserva la soluzione.
- **Time Buzzer** — fermare il cronometro senza vederlo; tre manche.
- **Bomba** — tabellone a turni con caselle vere e bombe; 30 s di lettura, 20 s per turno, due apparizioni; se restano solo bombe il prossimo tavolo ne disinnesca una senza malus e il round chiude.
- **Speed Rush** — 90 secondi di microprove, corsia e classifica per arrivo.
- **Tennis Battle** — duello a coppie con punteggio 15/30/40 e killer point diretto sul 40-40, senza vantaggi; tre round in serata.
- **Azzardo** — otto manche numeriche in due giri da quattro categorie, con dodici fiches da 50 e quote; 30 s per la puntata e 7 s per il reveal.
- **Ultima spiaggia** — cinque livelli 100–500, consumabili una volta per squadra; sbagliata o scaduta costa il livello intero, chi non sceglie prende il più basso rimasto e paga il livello se sbaglia o non risponde.
- **Arena** — Vero/Falso continuo dentro un cerchio che si stringe; +10 / −10 per risposta, senza piazzamento.
- **Biglie** — quattro round da **due gare** (otto gare in serata) su due delle otto piste:
  rally (terra), F1 (asfalto), neve, acqua, **vetro**, sabbia, spazio e magma. La coppia di
  piste la sceglie il seme del round; una biglia per tavolo, scelta una volta sola. Ogni
  gara paga **+500** al primo e **−400** all'ultimo, con zero a metà se le squadre
  sono dispari; i punti delle due gare si sommano fra loro e fra i quattro round.

I punteggi vivono in `shared/models/scoring-rules.ts`; la scaletta in
`shared/schedule.ts` è l'unica fonte di verità per round e occorrenze.

---

## 4. I cinque bonus

I bonus non consumano round. Partono da soli in **un round interno dell'atto** (mai il
primo, mai l'ultimo: slot 2, 3, 5, 6 o 7), scelto dal seme all'inizio della serata;
chiuso il riepilogo la scaletta riprende dal round successivo. I punti vengono
accreditati **una sola volta, alla chiusura**.

| Atto | Bonus | Come funziona | Punti |
| --- | --- | --- | --- |
| 1 | **Karaoke** | Cinque canzoni, clip che si ferma a fine riga, microfono al primo tavolo che prenota | +100 / +150 / +200 / +250 / +300 per manche (max +1500); sbagliare non toglie punti |
| 2 | **Sette e Mezzo** | Bonus 1v1: **il banco gioca dopo e chiama finché non vi batte, il pareggio è suo**; 15 s per tavolo, carta o stai, la prima carta è coperta | premio del bar, non punti |
| 3 | **Caccia al tesoro** | Cinque minuti di mappa sul telefono: joystick, due premi per partecipante, i non raccolti si perdono | +100 / +200 / +500 per tesoro, cumulabili (solo bonus, nessun malus) |
| 4 | **Cavallo di battaglia** | Categoria votata, otto domande flash | premio del bar, non punti |
| 5 | **Casino · 7 manche** | Quattro puntate (colore, dozzina, parità, alto/basso) in 10 s, poi un numero tenuto per tre girate | +100 / +200 / +100 / +100 / +1000 (max +1500); sullo zero incassa il banco |

Ogni bonus ha un ingresso TV scenografico distinto. Dopo quello dell'atto 5 si chiude con
la classifica finale.

---

## 5. Regole trasversali

1. **Una risposta per round.** Il server accetta la prima risposta valida.
2. **Il tempo è condiviso.** TV, telefono e server usano la stessa finestra di round.
3. **Le domande uscite non tornano** nella stessa serata.
4. **La classifica è in TV.** I telefoni non sono il tabellone.
5. **Pausa e ripresa** fermano timer e input; la TV può riprendere la partita dalla
   sessione salvata.

---

## 6. Pannello admin

- **PROSSIMO ROUND**, **MOSTRA CLASSIFICA**, **PAUSA / RIPRENDI**.
- **DEMO** per spiegare un gioco, **CHIUDI DEMO** per tornare alla partita.
- Bonus dell'atto: **Karaoke**, **Sette e Mezzo**, **Caccia al tesoro**, **Cavallo**,
  **Casino · 7 manche**; partono da soli nel round dello slot, **CHIUDI BONUS** per
  uscire prima.
- **PARTITA #** per comandare la TV da un altro dispositivo.
- Fra un round e l'altro si avanza con **▶️ PARTI** (o **AVANTI** in TV). Chiuso il
  bonus, invece, la TV mostra il riepilogo per **8 secondi** e poi dieci di conto alla
  rovescia: in tutto 18 secondi prima di ripartire da sola dal round successivo. Pausa,
  classifica, demo o comando manuale annullano il conto alla rovescia.

---

## 7. Stato, limiti e prossimi passi

- Il flusso con più telefoni reali non è ancora stato provato dal vivo.
- La resa visiva e sonora dei nuovi ingressi bonus va verificata su TV e telefoni.
- La ripresa completa dei bonus non è ancora salvata sul server.
- Alcuni tempi e stati vivono ancora nella TV; i punteggi critici sono validati dal
  server dove previsto.
- La roadmap operativa è in `docs/fix/REGISTRO-V10.md`.

Per installazione e configurazione: `README.md`.
