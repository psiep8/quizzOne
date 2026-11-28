### M-01 un solo formattatore del totale — **Fatto**

**Causa trovata.** Il totale della mano viaggiava come numero e ognuno se lo
stampava come capitava: la TV scriveva `7,25` per la soglia e il totale in
cifra, il telefono stampava `blackjackState()?.handTotal` **grezzo** (righe
728/746 di `remote.component.html`: «5.5» con il punto), la scena autonoma
(`sette-e-mezzo-game.component.ts`) aveva un suo `fmt()` privato che convertiva
il punto in virgola («7,5») e le carte portavano `½` come etichetta. Lo stesso
numero si leggeva in tre modi diversi, e il mezzo punto arrivava a schermo come
cifra decimale — cioè come un punteggio qualsiasi. Nel frattempo il kicker della
TV diceva «SETTE E MEZZO · 7½».

**Intervento.** Un modulo puro, `games/sette-e-mezzo/sette-e-mezzo-format.ts`,
con `formatSetteEMezzo(total)`:

| valore | testo |
| --- | --- |
| 0,5 | `MEZZO` |
| 1 | `UNO` |
| 1,5 | `UNO E MEZZO` |
| 5,5 | `CINQUE E MEZZO` |
| 7 | `SETTE` |
| 7,5 | `SETTE E MEZZO` |
| 8,5 | `SBALLATO · OTTO E MEZZO` |
| assente (`null`, `undefined`, non numero) | `—` |

Sempre parole, mai cifre: nessun `.5`, nessuna virgola, nessun `½`. Il
formattatore è usato da TV del bonus (`blackjack.component.ts`, totale banco,
totale mano e totale nel richiamo), telefono (`remote.component.html`, le due
mani del `@case ('SETTE_E_MEZZO')`), tabella del bonus
(`sette-e-mezzo-table.component.ts`), scena autonoma con il manuale, manuale
della regia (`manual-content.ts`), demo (`demo-scripts.ts`, anteprima bonus) e
riepilogo. Le etichette delle carte ora dicono `MEZZO` per le figure e `MATTA`
per il Re di denari.

**Test.** `sette-e-mezzo-format.spec.ts` (18): tabella esatta dei totali, sballi
con il totale nello stesso formato, decine italiane (`VENTUNO`, `VENTOTTO`,
`TRENTUNO`), nessun totale da 0,5 a 30 contiene `/\d[.,]5/`, `,` o `½`, la TV
renderizzata per tutti i 32 totali non stampa mai un decimale, e «cinque e
mezzo» si legge in lettere. `remote.component.spec.ts` → «M-01: il totale del
Sette e Mezzo sul telefono è a parole» (144 test nel file): con otto totali
diversi il testo del telefono non contiene `/\d[.,]5/` né `½` e a 5,5 dice
`CINQUE E MEZZO`. `scripts/checks/sette-mezzo-format.test.mjs`, agganciato a
`npm run test:sim`, rifiuta ogni interpolazione `{{ … }}` di `features/**` che
stampi `handTotal`, `bankTotal` o `bank?.total` senza `formatSetteEMezzo`
(guardia statica: è il «grep in CI» chiesto dal foglio).

**Verifiche.** `ng test` sui quattro gruppi toccati: **202 passati** (format 18,
remote 144, regole 14, gioco 8, bonus 3, TV blackjack 2, restore 4, regole
blackjack 9). `node --test scripts/checks/sette-mezzo-format.test.mjs`: 2/2.

**Resta aperto in M-01.** La soglia del banco (`7,25`) è ancora stampata in
lettere e cifre in TV, manuale, demo e ingresso del bonus: è la voce M-02, che
cambia la regola e non solo il testo.
