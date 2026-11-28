### M-02 la regola del banco — **Rifatto: il banco gioca dopo**

**Causa trovata (doppia).** La prima: `BANCO_SOGLIA = 7.25` faceva pescare il
banco **sul 7** e lo gonfiava fino al 79,6% di sballi. La seconda, più grave e
scoperta dopo: il banco era modellato con una **soglia fissa**, come se giocasse
alla cieca contro una distribuzione. Nel Sette e Mezzo vero non è così — il
banco parla **dopo** lo sfidante e deve batterlo. Un banco che si ferma a 3 e
mezzo mentre lo sfidante sta su 6 non sta giocando: sta perdendo apposta.

**Regola nuova.** `bankShouldDraw(bankTotal, playerTotal)`: il banco chiama
finché il suo totale è **sotto** quello dello sfidante, e si ferma appena lo
raggiunge perché **il pareggio è suo**. Se lo sfidante ha sballato il banco
incassa senza nemmeno scoprire la carta. `BANCO_SOGLIA` non esiste più: la
stringa che TV, manuale e demo stampano è `BANCO_REGOLA = 'CHIAMA FINO A
BATTERVI'`.

**Misura** (`scripts/sim/sette-mezzo.mjs`, 100 000 mani per strategia, seme
2026, con il banco che reagisce al totale dello sfidante):

| Strategia squadra | Vittorie | Naturali | Squadra sballa | Banco sballa |
| --- | --: | --: | --: | --: |
| sta sempre | 35,8% | 7,2% | 27,7% | 37,9% |
| **sta a 3** | **37,7%** | 7,2% | 31,2% | 40,8% |
| sta a 4 | 37,6% | 7,2% | 35,1% | 41,8% |
| sta a 5,5 | 34,7% | 7,2% | 45,6% | 42,2% |
| sta a 6 | 32,6% | 7,2% | 50,9% | 41,8% |
| sta a 6,5 | 29,6% | 7,2% | 57,0% | 40,6% |
| random | 30,9% | 7,1% | 43,0% | 37,4% |
| **ottimale (calcolata)** | **37,7%** | 7,2% | 31,2% | 40,8% |

**Cosa dicono i numeri.** La strategia migliore è **fermarsi da 3 in su**: la
politica calcolata pesca solo fino a 2,5 e poi sta, perché sotto 3 il banco
arriva comunque e l'unica speranza è mettersi in piedi. Il banco sballa il
40,8% delle mani quando lo si costringe a inseguire un totale vero, e la scelta
conta: stare sempre rende il 35,8%, stare a 6 scende al 32,6%.

**La forbice 42–45% non si raggiunge più, ed è giusto così.** Quel numero era
stato misurato su un banco cieco: con un banco che gioca per ultimo il vantaggio
del banco è reale, e la squadra vince al massimo il 37,7%. Il naturale (7,2%)
paga il doppio e resta la vera vincita della serata. Se in sala serve un gioco
più generoso, la leva sono i punti (250 / 500), non le probabilità: cambiare le
probabilità significherebbe far sbagliare il banco apposta.

**Dove sta la regola.** `bankShouldDraw` in `sette-e-mezzo-rules.ts`, usata dal
motore della scena autonoma (`sette-e-mezzo-game.ts`) e dal bonus
(`sette-e-mezzo-bonus.component.ts`, che rivela il banco dopo la scelta del
tavolo); la simulazione la replica in `scripts/sim/sette-mezzo.mjs`.

**Banco coperto sullo sballo.** Se lo sfidante sballa, il banco incassa senza
scoprirsi: `reveal()` non pesca e `publish()` manda `bank: { cards: [], total:
null, hidden: true }`, quindi **né la TV né i telefoni ricevono le carte**. La
ripresa da checkpoint rimette il banco coperto quando l'esito salvato è `BUST`,
e la scena autonoma tiene `bankHidden` a true e stampa «banco non scoperto».
Contro un 7 e mezzo reale il banco non chiama: non può vincere se non con un
proprio naturale, che avrebbe già in mano.

**Test.** `sette-e-mezzo-bonus.component.spec.ts` → «se la squadra sballa il
banco resta coperto e non viaggia» (carte vuote, `hidden` true, `bankTotal`
null); `blackjack.component.spec.ts` → «con la squadra sballata la TV non
scopre il banco» (solo il dorso, totale «?»); `sette-e-mezzo-game.spec.ts` →
«sballare chiude subito la mano» ora controlla anche `bankHidden` e le due
carte rimaste coperte; `remote.component.spec.ts` → «con la squadra sballata il
telefono non riceve né mostra il banco» (payload senza carte né totale, tre
carte della squadra a schermo, totale a parole senza cifre).

**Testi allineati alla stessa regola.** `BANCO_REGOLA` in
`sette-e-mezzo-rules.ts` è l'unica stringa: la usano TV, tabella del bonus,
manuale della regia, demo, ingresso del bonus, punteggi, scena autonoma,
`README`, `DESCRIZIONE-GIOCO`, `PRESENTAZIONE-*` e `docs/MANUALE-TELEFONO.md`.
Nessun testo dice più «7,25».

**Test.** `sette-e-mezzo-rules.spec.ts` → «chiama finché non batte lo
sfidante» (2→6 pesca, 6→6 sta, 6→5 sta, 8→7 sta), «se lo sfidante sballa il
banco non scopre la carta», «un banco già sballato non chiama altre carte».
`sette-e-mezzo-game.spec.ts` → «il banco chiama carte finché non batte lo
sfidante» e «a parità il banco si ferma e vince la mano». Il vecchio test «il
banco non pesca mai sul 7» non esiste più: non c'è più una soglia.
`scripts/sim/sette-mezzo.test.mjs` (8): la distribuzione del banco somma a 1 e
non chiude mai sotto lo sfidante, il banco non gioca se lo sfidante sballa, la
politica calcolata pesca fino a 2,5 e sta da 3, misura ripetibile con lo stesso
seme.

### M-05 E2E del Sette e Mezzo — **spec scritta, non ancora verde**

`e2e/sette-mezzo.spec.ts`: TV + 4 telefoni (Uno…Quattro), chiusura del QUIZ sul
server, bonus avviato dalla regia con la stessa guardia del rullo categorie,
verifica che la TV dica «IL BANCO DEVE BATTERVI», che il telefono del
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
