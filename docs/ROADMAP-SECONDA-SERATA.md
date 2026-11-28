### M-02 la regola del banco — **Fatto**

**Causa trovata.** `BANCO_SOGLIA = 7.25` faceva pescare il banco **sul 7**: con
i totali a mezzo punto la soglia 7,25 e la soglia 7,5 si comportano allo stesso
modo (pesca a 7, sta a 7,5). Il numero era stato scelto per far cadere la
squadra nella forbice 42–45% misurando **una sola strategia** («sta a 5,5»), non
perché fosse una regola di gioco. Misurando anche le altre strategie il quadro
cambia: il banco a 7,25 **sballa il 79,6%** delle mani e una squadra che si
limita a **stare ferma vince il 57,1%**. Il 42,2% che giustificava la soglia era
l'effetto di una strategia che pesca troppo, non di un banco equilibrato.

**Misura.** `scripts/sim/sette-mezzo.mjs` è stato esteso: sei soglie del banco,
sei strategie dichiarate più la **strategia ottimale** calcolata (mazzo
infinito: a ogni totale si confronta la vincita attesa dello stare con quella
del pescare contro la distribuzione esatta del banco di quella riga), 100 000
mani per cella, seme 2026, vittorie della squadra (naturale compreso), pareggio
al banco. Si riproduce con `node scripts/sim/sette-mezzo.mjs`:

| Banco | sta sempre | sta a 3 | sta a 4 | sta a 5,5 | sta a 6 | sta a 6,5 | casuale | ottimale | sballo banco |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| **pesca sotto 3,5** (fermo da 3 e mezzo) | 40,6% | 42,8% | **43,2%** | 39,8% | 37,2% | 33,3% | 34,6% | **43,2%** | 35,8% |
| pesca sotto 4,5 | 40,8% | 41,8% | 41,4% | 38,7% | 36,3% | 32,7% | 34,5% | 41,8% | 41,1% |
| pesca sotto 5,5 | 42,6% | 42,2% | 41,0% | 36,9% | 35,2% | 31,8% | 35,4% | 42,7% | 49,5% |
| pesca sotto 6 | 44,6% | 43,6% | 41,9% | 36,6% | 34,1% | 31,3% | 36,6% | 44,6% | 55,2% |
| pesca sotto 6,5 | 47,5% | 45,8% | 43,6% | 37,3% | 34,3% | 30,6% | 38,5% | 47,5% | 62,0% |
| pesca sotto 7,5 (**oggi 7,25**) | 57,1% | 54,1% | 50,8% | 42,2% | 37,8% | 32,7% | 44,4% | 57,1% | 79,6% |

**Cosa dicono i numeri.**

1. La forbice 42–45% **non richiede un banco poco naturale**: si ottiene con
   soglie da gioco vero. Il banco che pesca sul 7 non serve più.
2. Con il banco a 6 la squadra arriva al 44,6%, ma **solo restando sempre
   ferma**: la strategia ottimale coincide con «non pescare mai», il pulsante
   CARTA diventa un tranello e il bonus perde la sua decisione.
3. Con il banco **fermo da 3 e mezzo** la forbice sta al centro (43,2%), il
   banco sballa il **35,8%** (il valore più realistico delle sei soglie) e la
   scelta conta davvero: stare sempre 40,6%, stare a 3 42,8%, stare a 4 43,2%,
   stare a 5,5 39,8%. La strategia ottimale **è** «sta a 4», cioè una regola che
   si può spiegare in una riga sul manuale.

**Regola scelta.** `BANCO_SOGLIA = 3.5`: **il banco pesca fino a 3 e si ferma da
3 e mezzo**, e vince i pareggi. Il naturale del banco resta possibile solo sulle
prime due carte (7 + figura in mano), quindi il confronto dei naturali resta
valido.

**Perché non le altre.** A 6 la forbice c'è ma il gioco è «stai sempre»; a 5,5
l'ottimale è 42,7% ma il banco sballa il 49,5%; a 4,5 l'ottimale scende a 41,8%
(sotto la forbice); a 7,25 il banco sballa l'80% e chi sta fermo vince il 57%.
Se in sala si preferisce un banco che pesca più alto, il numero da cambiare è
uno solo (`BANCO_SOGLIA`) e la tabella dice già cosa succede.

**Testi allineati alla stessa regola.** `BANCO_REGOLA` in
`sette-e-mezzo-rules.ts` è l'unica stringa: la usano TV, tabella del bonus,
manuale della regia, demo, ingresso del bonus, punteggi, scena autonoma,
`README`, `DESCRIZIONE-GIOCO`, `PRESENTAZIONE-*` e `docs/MANUALE-TELEFONO.md`.
Nessun testo dice più «7,25».

**Test.** `sette-e-mezzo-rules.spec.ts` → «pesca fino a tre e si ferma da tre e
mezzo» e «il banco non pesca mai sul 7» (5,5 · 6 · 6,5 · 7 · 7,5 non pescano).
`scripts/sim/sette-mezzo.test.mjs` (8): tabella 6×8 con percentuali valide,
distribuzione del banco che somma a 1 e non sta mai sotto soglia, strategia
ottimale che pesca fino a 3,5 e sta da 4, misura ripetibile con lo stesso seme.

### M-05 E2E del Sette e Mezzo — **spec scritta, non ancora verde**

`e2e/sette-mezzo.spec.ts`: TV + 4 telefoni (Uno…Quattro), chiusura del QUIZ sul
server, bonus avviato dalla regia con la stessa guardia del rullo categorie,
verifica che la TV dica «IL BANCO SI FERMA DA TRE E MEZZO», che il telefono del
tavolo mostri il totale **a parole** (nessun `/\d[.,]5/`, nessun `½`), che gli
altri telefoni non abbiano carte, che nessun totale TV sia un decimale, refresh
della TV a metà mano con le stesse carte lette da `/sync`, STAI dal telefono ed
esito senza punti.

**Cosa è stato verificato.** Il banco parte: backend Spring su 8095 con JDK 25
(SDKMAN) e `ng serve` su 4295, Chromium Playwright presente, prima prova
eseguita davvero. Tre corse, tre difetti veri trovati e corretti nello spec:

1. **la guardia del rullo** — AVANTI viene rifiutato mentre le bolle delle
   categorie girano (la diagnostica dice `rullo true`), quindi la prova non
   deve pretendere `.question-area` subito: ora aspetta `rullo false` letto da
   `.bonus-debug` prima di avviare il bonus;
2. **il codice REGIA si rinnova** — su macchina lenta il codice letto dal
   riquadro della TV è già scaduto quando la regia lo invia, e l'admin resta su
   «REGIA NON ABBINATA»: ora il codice viene riletto e rispedito fino a tre
   volte;
3. **il timeout da 180 s** non basta a questa macchina: il describe è salito a
   300 s.

**Stato.** Il gruppo è dichiarato `test.describe.fixme` (ambiente saturo: WSL a
load 40+ con Spring, `ng serve` e cinque browser, `ss`/`kill` in timeout), con la
causa nel commento sopra il `describe`. Il `fixme` sta **a livello di gruppo**,
non dentro il test: così l'intero blocco — `beforeAll` compreso — non viene
eseguito. Misurato: con una config senza `webServer` la corsa finisce in **3 s**
con `1 skipped`, nessun `[WebServer]`, nessuna porta aperta.

**Attenzione, misurato.** Playwright **accende comunque** i `webServer` della
config, anche quando non c'è nessun test da eseguire: succede con il gruppo
`fixme` e succede anche con `--grep` che non trova niente. Non è quindi una
annotazione che evita l'avvio del banco: l'unico modo è togliere il file dalla
raccolta (`testIgnore`) o non lanciare Playwright. In `npm run test:e2e` il
costo non esiste comunque, perché gli altri sette spec hanno bisogno del banco.

**Da fare.** Togliere il `fixme` e rilanciare su host scarico con il comando
dello `STATUS-2026-11-28.md`.
