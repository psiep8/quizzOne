### M-03 la matta prende il valore migliore — **Fatto**

**Causa trovata.** `handTotal` sceglieva la matta **solo fra 1 e 0,5**: con un 5
in mano il totale restava 6 (o 5,5) invece del 7,5 che la matta permette, e
«matta + figura» non poteva mai essere un sette e mezzo reale perché la matta
non poteva fare il 7. Il commento del modulo diceva «1 o 0,5» e la spec dice
«valore scelto in automatico nel modo migliore»: la regola del codice non era
quella scritta.

**Regola scelta (questa, da qui in avanti).** La matta (Re di denari) prende il
valore **più alto, a passi di mezzo punto, fra 0,5 e 7**, che tiene la mano
dentro 7,5. Se nemmeno 0,5 salva la mano, prende 0,5 e la mano sballa. Il
naturale resta **7 + figura**, con la matta che può fare una delle due parti ma
non tutte e due:

| mano | matta | totale | naturale |
| --- | --- | --- | --- |
| 5 + matta | 2,5 | 7,5 | no |
| 6 + matta | 1,5 | 7,5 | no |
| 7 + matta | 0,5 | 7,5 | **sì** (matta = figura) |
| matta + figura | 7 | 7,5 | **sì** (matta = 7) |
| 7 + matta + asso | 0,5 | 8,5 | no, sballa |
| matta da sola | 7 | 7 | no |

**Intervento.** `mattaValue()` in `sette-e-mezzo-rules.ts` calcola il valore
(esportato: lo usano test e manuale), `handTotal` somma base e matta,
`isNatural` assegna le due parti a due carte distinte. La stessa regola è
replicata nella simulazione `scripts/sim/sette-mezzo.mjs`, che altrimenti
misurerebbe un altro gioco.

**Test.** `sette-e-mezzo-rules.spec.ts` → «la matta su tutte le mani [M-03]»:
**3002 mani** (tutte le combinazioni con ripetizione da 1 a 6 carte di valori
0,5–7 più la matta), per ognuna il totale è il massimo ottenibile senza
superare 7,5, sopra il traguardo la matta prende 0,5 e la mano sballa;
«con la matta in due carte è naturale solo il 7 e la figura» (39 carte, una per
una); «la matta non viene mai contata due volte». `sette-mezzo-game.spec.ts`
allineato (6 + matta = 7,5). La simulazione: `node --test
scripts/sim/sette-mezzo.test.mjs` 5/5, con la matta a 7,5 anche nel motore di
misura.

**Verifiche.** `ng test` sul blocco: **62 passati** (regole 18, gioco 8, format
18, bonus 3, TV 2 + restore 4 + regole blackjack 9). `test:sim` 5/5.

**Effetto dichiarato.** Una mano con la matta e una base fino a 7 vale sempre
7,5: la matta diventa forte come nel gioco vero. La conseguenza cade sulla
soglia del banco — la forbice 42–45% va rimisurata con questa regola — ed è il
primo passo di M-02, non una correzione a parte.
