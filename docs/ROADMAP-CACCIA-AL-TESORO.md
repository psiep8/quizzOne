# Caccia al tesoro — com'è adesso e cosa resta da decidere

> **Versione di gioco 3.2.0 — 30 novembre 2026.** Documento di lavoro. La caccia
> al tesoro è il bonus `CACCIA`; qui sta cosa è già dentro, cosa è ancora solo
> un'idea e perché vale la pena. Nessuna voce è una promessa: si sceglie prima
> di una serata, non durante.

## 1. Regole in vigore

- Bonus di **90 secondi** (`BONUS_CACCIA_SECONDS`) sulla mappa di Palata.
- **Tre monete ogni quattro partecipanti** (`coinCountFor`), almeno una, solo su
  celle calpestabili: una moneta copre 2×2 celle del telefono e nessuna delle
  quattro può essere un tetto o un muro.
- Chi passa sopra una moneta la prende: **+50 punti** (`BONUS_CACCIA_COIN_POINTS`),
  cumulativi in classifica. Nessun malus.
- La **TV** tiene lo stato (timer, monete, posizioni) e lo pubblica su
  `CACCIA_STATE`; i **telefoni** si muovono sulla stessa mappa e mandano
  `CACCIA_ACTION`.
- **Pausa** ferma timer, raccolta e punteggio (commit `f7145868`).
- **Fine**: la TV stampa il tabellone con monete e punti per squadra
  (commit `c7f8896e`).

## 2. Cosa è entrato il 30 novembre 2026

| Cosa | Commit |
| --- | --- |
| Strade a nastro e passo in diagonale | `5c7fba4a` |
| Strade lisce cucite nella mappa TV | `6e9b2ed8`, `77619d1b` |
| Pipeline Python testata, sprite a 32 px | `04dc8ee8` |
| Strade oblique raddrizzate anche sul telefono | `bcfa90f3` |
| Test delle strade e screen dei cinque posti | `bd6c2f23` |
| Semplificazione di `treasure-roads.ts` (stesso disegno) | `40847fcc` |
| Screen delle quattro zone | `86af7a95` |
| In pausa la caccia non incassa monete | `f7145868` |
| Timbro «+50» sul telefono quando raccogli | `77f0229e` |
| Tabellone del finale sulla TV | `c7f8896e` |

Screen aggiornati in `docs/screens/treasure-hunt/` (1055×488): i cinque punti
d'interesse e le quattro zone (piazza, tra le case, vicoli, strada nel verde).

## 3. Idee in sospeso, in ordine di valore

Le prime tre della lista originale sono già in gioco (pausa, timbro, tabellone).
Restano queste, dalla più utile alla meno urgente.

### A. «La mappa del tesoro»: tre secondi per memorizzare

Allo scatto il telefono mostra per ~3 secondi l'intera piantina del paese con i
puntini delle monete, poi torna alla finestra 23×13.

**Perché.** Oggi si cerca quasi alla cieca: le monete sono sparse su ~57.600
celle, il telefono ne vede 299 e in 90 secondi si copre circa un decimo del
paese. La TV mostra tutte le monete, ma chi guarda il telefono non la vede. La
mappa memorizzata toglie l'andare a caso senza regalare la posizione, e ha il
sapore giusto per un gioco di carta e inchiostro.

**Costo.** Medio: un render della mappa intera in miniatura (stesso atlante, un
quarto di `PAD_CELL`) e un timer nella fase `INTRO`.

**Dove.** `treasure-hunt-game.component.ts` (disegno), `caccia-bonus.component.ts`
(fase).

### B. Bussola da bordo schermo

Freccia sul bordo del telefono verso la moneta più vicina, con la distanza a
fasce («40 m», «120 m») e mai la posizione esatta.

**Perché.** È la versione più economica di A: il telefono riceve già tutte le
monete in `CACCIA_STATE`, quindi il calcolo è una sottrazione. Da sola toglie
l'andare a caso; insieme ad A dà la prima pista e poi lascia cercare.

**Costo.** Basso: nessun nuovo stato, solo HUD.

### C. Monete distanziate davvero

Vincolo di distanza minima tra le monete e dal punto di partenza (la piazza, dove
partono tutti).

**Perché.** Oggi due monete possono cadere a due celle l'una dall'altra e lasciare
vuota metà del paese: si corre tutti nella stessa direzione e la partita è
decisa in cinque secondi.

**Costo.** Basso: poche righe in `pickCoins` (funzione pura già testata).
Va aggiornata la descrizione in `scoring-rules.ts` («sparse per le strade»).

### D. Cronaca in TV: «ANNA +50»

Quando una moneta sparisce, il puntino della squadra lampeggia e il nome sale
con i punti.

**Perché.** Sulla TV la moneta sparisce senza che nessuno se ne accorga: chi sta
seduto non segue la gara. Il bonus si gioca in una stanza, e metà del divertimento
è il racconto.

**Costo.** Basso/medio: un evento in più nello stato o un timer locale sul
componente TV (già c'è il precedente del `taken`).

### E. «2 monete in giro» anche sul telefono

L'HUD del telefono mostra quante ne hai prese, non quante ne restano.

**Perché.** Nell'ultimo mezzo minuto non sai se vale la pena continuare a correre.
Costa quasi niente e cambia il ritmo del finale.

**Costo.** Molto basso: una pastiglia in più.

### F. L'ultima moneta diventa il tesoro

Quando ne resta una sola vale il doppio (o un valore dedicato) e la TV la marca
diversamente.

**Perché.** Dà un arco al round: la volata finale invece del timer che scade.

**Costo.** Medio: regola di punteggio nuova in `scoring-rules.ts`, testo delle
regole, disegno in più.

### G. Monete leggibili da tre metri

Oggi sono puntini da 6–9 px su una mappa da 1280: a 720p la stanza non le vede.

**Perché.** Stesso principio del nastro delle strade: la mappa deve funzionare da
lontano. Disegno da oggetto (bordo pieno, ombra offset), eventualmente con
l'etichetta mono della zona («a Triworks»).

**Costo.** Basso: solo `drawTv`.

## 4. Cose da non fare

- **Minimappa permanente** sul telefono: ammazza l'esplorazione. Meglio A e B.
- **Effetti luminosi o particelle** sulle monete: fuori linguaggio (AGENTS.md).
- **Un secondo giro di caccia** nella stessa serata: 90 secondi funzionano perché
  sono uno solo.
- **Monete sui tetti** per «far vedere la mappa»: la regola delle 2×2 calpestabili
  resta.

## 5. Come si decide

1. Prima si guarda **A** e **B** insieme: sono le due che cambiano l'esperienza,
   costano poco e non toccano le regole di punteggio.
2. **C** e **E** sono rifiniture da fare nello stesso giro di A/B, se si tocca
   già il bonus.
3. **F** cambia le regole: va deciso con calma e scritto in
   `PUNTEGGI-MASSIMI-MINIMI.md` e nella descrizione del bonus.
4. **D** e **G** riguardano la TV e si possono provare in una serata di prova
   senza toccare il telefono.

Quando una voce entra, si sposta nella tabella del §2 con il commit, così questo
documento resta la fotografia di cosa è stato deciso e cosa no.
