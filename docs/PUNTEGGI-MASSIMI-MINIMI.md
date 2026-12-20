# Punteggi per round — massimo e minimo con N = 6 e N = 10

> **Versione di gioco 4.0.8 —  18 dicembre 2026.**

Tabella costruita dalle costanti reali, non da stime: `shared/models/scoring-rules.ts`,
`shared/models/rank-points.ts`, i motori in `features/games/*`, e il server dove il
punteggio è autorevole (`QuizService`, `SpeedRushService`, `BombaService`).
Riferimento: `main` al 25 novembre 2026. **Punteggi allineati al codice attuale.**

Nel repository non esisteva una tabella equivalente: il §6 della specifica la
chiedeva, ma non era mai stata scritta.

**Come leggerla.** Massimo e minimo sono per **squadra** e per **singolo round**,
nell'ipotesi limite in cui la squadra giochi tutte le manche/gare e risponda al
tempo zero dove il tempo taglia i punti. N non cambia quasi mai gli estremi:
cambia la distribuzione dei piazzamenti (seconda tabella) e il numero di bombe.

## 1. Tabella per round

| Gioco | Struttura del round | Max N=6 | Min N=6 | Max N=10 | Min N=10 | Punti decisi da |
|---|---|---:|---:|---:|---:|---|
| **Quiz** | 4 manches da 15 s | **+1000** | **−1000** | **+1000** | **−1000** | server (`QuizService`) |
| **Musica** | 4 round da 5 manche, un tema per round | **+1000** | **−250** | **+1000** | **−250** | TV (`musicPointsFor`) |
| **Timeline** | 4 eventi all'atto 2, 6 al 4, 8 al 5 | +400 | −200 | +400 | −200 | server/TV (`TIMELINE_POSITION_POINTS_BY_SIZE`) |
| **Time Buzzer** | 3 manches, 2 occorrenze in serata | +1800 | −600 | +1800 | −600 | TV (`rankPoints` + perfetto) |
| **Speed Rush** | 1 gara | +800 | −400 | +800 | −400 | server (`SpeedRushService`) |
| **Tennis** | 1 partita per round; 3 round in serata | +300 | −200 | +300 | −200 | TV (`TENNIS_WIN`, `TENNIS_LOSS`) |
| **Bomba** | tabellone a turni; 2 ondate in serata | 0 | −500 | 0 | −500 | server (`BombaService`) |
| **Biglie** | 2 gare per round; 4 round in serata | +1000 | −800 | +1000 | −800 | TV (`rankPoints`) |
| **Azzardo** | 8 manches, 2 giri; 2 occorrenze in serata | +4000 | −3160 | +4000 | −3160 | TV (`chipsBreakdown`) |
| **Ultima spiaggia** | 1 manche per apparizione; 5 in serata | +500 | −500 | +500 | −500 | TV (`level` scelto) |
| **Immagine sfocata** | 4 manches da 45 s (500 ciascuna) | **+2000** | **−2000** | **+2000** | **−2000** | TV (`calculatePoints`) |
| **Ruota della fortuna** | 2 manches da 60 s, 2 proverbi | +1000 | −1000 | +1000 | −1000 | TV (`wheelManchePoints`) |
| **Arena** | 1 round da 130 s | +10×risposte giuste | −10×risposte sbagliate | +10×risposte giuste | −10×risposte sbagliate | TV (`calculatePoints`) |

Note alle celle:

- **Quiz, ±1000:** il round vale **1000 punti in tutto**, divisi fra le quattro
  manches dal peso della difficoltà (facile **1**, media **2**, difficile **3**);
  l'ultima manche prende il resto, così la somma resta esattamente 1000. I cinque
  mix della banca valgono **200/200/200/400**, **167/167/333/333**,
  **125/250/250/375**, **143/143/286/428** e **111/222/333/334**. Ogni manche
  dura **15 secondi** e la quota scala con il tempo: rispondere subito vale il
  tetto, all'ultimo secondo zero. La sbagliata toglie **la stessa quota scalata**,
  quindi il round va da −1000 a +1000; chi non risponde prende 0. Dal 30 novembre
  2026 server (`QuizService.manchePoints`), `SCORING_RULES`, manuale e demo usano
  tutti questa tabella.
- **Time Buzzer, +1800:** 3 manche da **20 secondi** × 600 del tempo perfetto
  (errore ≤ 50 ms, solo per il primo). Senza nessun tempo perfetto il massimo è
  +900 (3 × 300).
- **Tennis, +300 / −200:** tre round in serata; in ogni round con N pari ogni squadra gioca una partita. Chi vince prende **+300**, chi perde **−200**; con N dispari la squadra senza avversario (la prima in classifica) riposa a **0** punti. Il massimo per round è +300, il minimo −200.
- **Bomba, −500 alla prima:** solo malus, nessun bonus. Il malus è
  `−round10(500 × bombe rimaste / bombe iniziali)`, con «rimaste» che conta anche
  la bomba appena presa. Si scala dal totale **anche sotto zero**: chi ha pochi
  punti finisce in negativo, chi si salva prende 0. Il totale del round cambia
  con N: N=6 → 2 bombe (−500, −250; totale −750), N=10 → 4 bombe (−500, −380,
  −250, −130; totale −1260). Se il tabellone arriva a contenere solo bombe il
  round resta aperto finché qualcuno non sceglie: la bomba presa si disinnesca,
  nessuno paga e il round si chiude lì. Il malus spetta solo a chi sceglie una
  bomba avendo ancora una casella sicura (N-31).
- **Azzardo, +4000 / −3160:** otto manche, due giri da quattro categorie. Dodici
  fiches da 50 per manche, tutte da puntare; le non puntate si perdono e chi non
  punta paga fino a 500. La vincita è `50 × fiche giuste × quota × copertura`
  (1 risposta ×1,0 · 2 ×0,9 · 3 ×0,7 · 4 ×0,67), con tetto di 500 a manche; se
  la giusta non è la puntata più alta, la vincita scende di 100 per fiche di
  scarto dalla seconda; la penalità si applica dopo il tetto della vincita.
  La perdita è `50 × fiche sbagliate × 100/80/60/40%`, senza copertura, con
  tetto di 500 a manche se la giusta resta vuota, 450 con una fiche e 400 con
  due o più, e con la scala che riparte a ogni giro. Il round si
  ferma a +4000 e −4000, ma con dodici fiches il minimo effettivo di chi punta
  è **−3160**: in ogni giro si perdono al massimo 500 + 480 + 360 + 240 = 1580.
  Chi non punta
  paga 500 per manche, quindi il minimo assoluto resta **−4000**. Le perdite non
  portano mai la classifica sotto i punti posseduti. La tabella con tutte le
  **455 distribuzioni** e i punti di ogni esito è nel PDF
  [`TABELLA-AZZARDO.pdf`](TABELLA-AZZARDO.pdf); il suo sorgente JSON è confrontato
  con le regole dal test `azzardo-table.spec.ts`.
- **Musica, +1000 / −250 per round:** un round sono **cinque manche**, un brano per manca, tutte sullo
  stesso tema. Il brano si ascolta **una volta sola per 30 secondi**, sempre più chiaro, e la
  prenotazione resta aperta fino all'ultimo secondo. Giusto **+200**; una risposta sbagliata a voce
  (brano, titolo o autore) costa **−50** e chiude la manca per quella squadra, mentre il brano
  riprende dal punto raggiunto per le altre. Il minimo del round è quindi **−250**. Ogni squadra
  ha una sola prenotazione per manca e rientra alla manca successiva. **La partita sono quattro
  round: massimo +4000, minimo −1000**, ed è la partita più pesante della serata.
- **Ultima spiaggia, ±500:** la risposta giusta paga il livello scelto
  (+100/+200/+300/+400/+500), la sbagliata o scaduta lo toglie intero. Chi non
  sceglie il livello prende il più basso rimasto e gioca comunque la domanda;
  se sbaglia o non risponde, paga quel livello. Dal 30 novembre 2026 il codice
  usa `-level` (prima `-level/2`), quindi il minimo del round passa da −250 a
  −500.
- **Immagine sfocata, ±2000:** quattro manche da 45 secondi, una per ambito
  (Arte/Letteratura/Storia/Scienza, Musica, Cinema/TV/Spettacolo/Attualità,
  Sport/Motori). Ogni manche vale **±500** in proporzione al tempo rimasto, per
  cui il round va da **−2000** a **+2000**. La banca ha almeno 60 persone per
  ambito, così tre serate non ripetono un volto.
- **Ruota della fortuna, ±1000:** il round è di **due manche** da **60 secondi**
  con **due proverbi distinti** (il server li prenota entrambi all'apertura del
  round e non li ripete nella serata). Ogni manche vale **±500** scalati dal
  tempo rimasto (`wheelManchePoints` in `shared/models/wheel-scoring.ts`:
  rispondere subito vale il tetto, all'ultimo secondo zero), quindi il round va
  da **−1000** a **+1000**. Chi non prenota prende 0.
- **Arena:** non è limitata dalle costanti: il numero di risposte rapide in 130 s
  non è fissato. Il round somma **+10 / −10** per risposta; il piazzamento non
  assegna punti. Il movimento dipende dalla distanza dal centro: vicino al centro
  la risposta giusta avvicina di poco e l'errore allontana di molto; senza arrivi
  il piazzamento si decide per distanza dal centro.

## 2. Dove N cambia davvero: le distribuzioni

Piazzamenti calcolati con `rankPoints` (arrotondamento alla decina).

**Speed Rush** — W=800, L=−400:

```
N=6   800, 530, 270, −130, −270, −400
N=10  800, 640, 480, 320, 160, −80, −160, −240, −320, −400
```

**Biglie (una gara)** — W=500, L=−400; il round sono due gare:

```
N=6   500, 330, 170, −130, −270, −400        → round: +1000 / −800
N=10  500, 400, 300, 200, 100, −80, −160, −240, −320, −400 → round: +1000 / −800
```

**Time Buzzer (una manche)** — W=300, L=−200; il round sono tre manche:

```
N=6   300, 200, 100, −70, −130, −200        → round: +900 / −600 (+1800 con 3 perfetti)
N=10  300, 240, 180, 120, 60, −40, −80, −120, −160, −200 → round: +900 / −600
```

**Bomba** — `bombsFor(N) = max(1, round(2N/5))`:

```
N=6   B=2   malus: −500, −250                 totale round −750
N=10  B=4   malus: −500, −380, −250, −130     totale round −1260
```

## 3. Bonus (solo punti positivi)

| Bonus | Max per occorrenza | Min | Fonte |
|---|---:|---:|---|
| Karaoke | +1000 (100 + 150 + 200 + 250 + 300) | 0 | `BONUS_KARAOKE_MANCHE_POINTS` |
| Casino unico dell'atto 5 (7 manche, D-3) | +1500 (100 + 200 + 100 + 100 + 1000 una volta sola) | 0 | `CASINO_CONFIG_MANCHES_POINTS`, `casinoSevenManchesPoints` |
| Caccia al tesoro (atto 3, D-2) | +100 / +200 / +500 per tesoro, cumulabili | 0 | `CACCIA_TREASURE_POINTS`; premi in mappa = 2 × partecipanti, i non raccolti si perdono |
| Sette e Mezzo | +1000 (col sette e mezzo naturale; +500 la vittoria) più premio del bar | 0 | `SETTE_E_MEZZO_NATURAL_WIN`, `SETTE_E_MEZZO_WIN`, `BONUS_SCORING` |
| Cavallo di battaglia | 0 (premio del bar) | 0 | `BONUS_SCORING` |

## 4. Squilibri, in ordine di valore

1. **Quiz: +1000 / −1000, risolto.** Il conflitto tra server (−1000 fissi a
   manche) e regola dichiarata (penalità proporzionale alla quota e al tempo) è
   chiuso: il server usa la stessa formula del client, quindi il round resta in
   un intervallo simmetrico e non può più azzerare tre round di guadagni.
2. **Azzardo: +4000 / −4000 per round.** Otto manche in due giri, tetto di 500
   in vincita e 500/450/400 in perdita a manche, round a +4000 e −4000. Con due
   occorrenze il tetto teorico scende a +8000; una manche intera non paga più
   di 500, meno di Time Buzzer (+1800) e Musica (+1000 in un round). La
   copertura ×0,9/×0,7/×0,67 rende
   conveniente concentrare le fiches: chi si difende perde più di chi rischia.
3. **Time Buzzer: +1800 / −600.** Escursione 2400 per round: 4,5× il massimo di
   Timeline e 3× il suo minimo. È già segnalato nel §6 della specifica.
4. **Biglie: +1000 / −800.** Escursione 1800 e la penalità fissa più grande dopo
   il Quiz: due gare con piazzamenti negativi pesano quasi quanto il primo posto.
5. **Musica: +4000 / −1000 a partita.** Il round vale 1000 (5 × 200), ma ogni
   risposta sbagliata a voce costa **−50**: cinque errori portano il round a
   **−250** e i quattro round a **−1000**. La partita resta la più pesante
   della serata, con un'escursione reale di **5000 punti** tra chi riconosce
   tutti i brani e chi sbaglia tutte le risposte.
6. **Tennis: +300 / −200 per round.** Chi vince prende 300, chi perde −200; con N dispari la prima in classifica riposa a 0. Asimmetrico rispetto a Biglie e Time Buzzer.
7. **Timeline: da +200 a +400, minimo −200.** L'escursione cresce col formato:
   400 con 4 eventi, 500 con 6, 600 con 8. La versione a otto eventi resta la
   più pesante, ma il minimo non cambia e il round da quattro eventi è quello
   che pesa meno della serata.
8. **Bonus: 300–600.** Un bonus intero vale meno di un round di Musica (1000) o di
   Speed Rush; è una scelta voluta (solo positivi), ma muove poco la classifica.
9. **Arena: estremi non limitati.** +10/−10 per risposta, senza piazzamento:
   senza un tetto al numero di risposte, massimo e minimo non derivano dalle
   costanti e non sono confrontabili con gli altri giochi.
10. **Bomba: solo malus, scalato anche sotto zero.** Deciso il 24 novembre 2026:
    non c'è più il taglio sui punti disponibili, quindi chi è a zero finisce in
    negativo. Chi si salva prende 0, senza premi.

## 5. Coerenze da decidere (senza toccare i numeri ora)

- **Quiz, penalità sbagliata:** deciso il 23 novembre 2026 — la penalità è la
  quota della manche scalata dal tempo, come il guadagno. Massimo +1000, minimo
  −1000 per round; nessuna risposta 0.
- **Ultima spiaggia, chi non sceglie:** il codice assegna il livello più basso
  rimasto e il round prosegue; se la risposta manca o è sbagliata, perde il
  livello intero. `SCORING_RULES` ora lo dice esplicitamente.
- **Arena:** il piazzamento non dà più punti; resta da decidere se mettere un
  tetto alle risposte o dichiarare il gioco fuori dalla tabella dei massimi/minimi.
