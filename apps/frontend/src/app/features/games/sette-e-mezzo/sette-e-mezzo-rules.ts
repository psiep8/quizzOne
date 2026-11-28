/**
 * Regole pure del Sette e Mezzo.
 *
 * <p>Stanno fuori dal componente TV perché sono la parte da testare. Il mazzo è
 * quello napoletano da 40 carte: Asso vale 1, i numeri il loro valore, le
 * figure mezzo punto. Il Re di denari è la matta: prende da sola il valore che
 * porta la mano più vicino a 7,5 senza superarlo (da 0,5 a 7, a passi di mezzo
 * punto), come nel gioco vero.</p>
 *
 * <p>Il banco gioca da solo: pesca finché non raggiunge la soglia scelta dalla
 * simulazione (`BANCO_SOGLIA`), poi sta. Il banco vince i pareggi; il naturale
 * (7 + figura) vince subito, salvo il naturale del banco.</p>
 */

export type SetteEMezzoOutcome = 'WIN' | 'NATURAL' | 'BUST' | 'LOSE';

/** Il traguardo: chi lo supera sballa. */
export const SETTE_E_MEZZO_TARGET = 7.5;

/** Il Re di denari è la matta. */
export const MATTA = 'RE-DENARI';

/**
 * D1: la matta è attiva. Il valore è scelto in automatico da `handTotal`, non
 * dal tavolo: così la regola resta una sola per TV, telefono e simulazione.
 */
export const MATTA_ATTIVA = true;

/** La matta non può valere più di una carta alta: da mezzo punto a 7. */
export const MATTA_MIN = 0.5;
export const MATTA_MAX = 7;

/** Punti di una mano vinta contro il banco. */
export const SETTE_E_MEZZO_WIN = 250;

/** Il naturale (7 + figura) paga il doppio. */
export const SETTE_E_MEZZO_NATURAL_WIN = 500;

/** Punti persi in una mano persa: sempre gli stessi, senza cumuli. */
export const SETTE_E_MEZZO_LOSS = 250;

/**
 * Soglia del banco: pesca finché il totale è sotto questo valore, quindi pesca
 * fino a 3 e si ferma da 3 e mezzo.
 *
 * <p>È una regola da gioco vero, non un numero scelto per far tornare i conti.
 * Nella simulazione `scripts/sim/sette-mezzo.mjs` (100 000 mani per cella):
 * con questa soglia le squadre vincono il 43,2% giocando la strategia migliore
 * («sta a 4») — il centro della forbice 42–45% — il banco sballa il 35,8%
 * delle mani (il valore più realistico delle sei soglie misurate) e la scelta
 * fra CARTA e STAI cambia davvero l'esito: stare sempre dà 40,6%, stare a 3
 * dà 42,8%, stare a 4 dà 43,2%, stare a 5,5 dà 39,8%. La soglia 7,25 di prima
 * faceva pescare il banco sul 7 e gonfiava il banco fino al 79,6% di sballi:
 * bastava stare fermi per vincere.</p>
 */
export const BANCO_SOGLIA = 3.5;

/** La regola del banco a parole: una sola stringa per TV, manuale e demo. */
export const BANCO_REGOLA = 'PESCA FINO A TRE E SI FERMA DA TRE E MEZZO';

const FIGURES = new Set(['FANTE', 'CAVALLO', 'RE']);

/** Rango di una carta `RANGO-SEME`. */
export function rankOf(card: string): string {
  return String(card).split('-')[0] ?? '';
}

/** Seme di una carta `RANGO-SEME`. */
export function suitOf(card: string): string {
  return String(card).split('-')[1] ?? '';
}

export function isMatta(card: string): boolean {
  return card === MATTA;
}

/** Valore di una carta, matta esclusa: la matta la conta `handTotal`. */
export function cardValue(card: string): number {
  const rank = rankOf(card);
  if (rank === 'ASSO') return 1;
  if (FIGURES.has(rank)) return 0.5;
  const numeric = Number(rank);
  return Number.isFinite(numeric) ? numeric : 0;
}

/** Arrotonda a un decimale: 0,5 + 0,5 non deve diventare 7.500000001. */
function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Somma delle carte non matta. */
function baseTotal(cards: readonly string[], mattaAttiva: boolean): number {
  let total = 0;
  for (const card of cards) {
    if (mattaAttiva && isMatta(card)) continue;
    total += cardValue(card);
  }
  return round(total);
}

/**
 * Valore che la matta prende da sola: il più alto, a passi di mezzo punto, che
 * tiene la mano dentro 7,5. Se nessuno ci sta prende il minimo (0,5) e la mano
 * sballa. `null` quando la matta non è in mano o non è attiva.
 */
export function mattaValue(cards: readonly string[], mattaAttiva = MATTA_ATTIVA): number | null {
  if (!mattaAttiva || !cards.some(isMatta)) return null;
  const base = baseTotal(cards, mattaAttiva);
  const best = Math.floor((SETTE_E_MEZZO_TARGET - base) * 2 + 1e-9) / 2;
  if (best < MATTA_MIN) return MATTA_MIN;
  return Math.min(best, MATTA_MAX);
}

/**
 * Totale della mano. La matta non è una scelta del giocatore: prende il valore
 * migliore, quindi una mano con la matta e una base fino a 7 vale sempre 7,5.
 */
export function handTotal(cards: readonly string[], mattaAttiva = MATTA_ATTIVA): number {
  const base = baseTotal(cards, mattaAttiva);
  const matta = mattaValue(cards, mattaAttiva);
  return round(matta === null ? base : base + matta);
}

export function isBust(total: number): boolean {
  return total > SETTE_E_MEZZO_TARGET + 1e-9;
}

/**
 * Naturale: due carte, 7 + figura, totale 7,5. La matta fa una delle due parti,
 * mai tutte e due: 7 + matta e matta + figura sono sette e mezzo reali, matta +
 * 5 vale 7,5 ma non è un naturale.
 */
export function isNatural(cards: readonly string[], mattaAttiva = MATTA_ATTIVA): boolean {
  if (cards.length !== 2) return false;
  if (handTotal(cards, mattaAttiva) !== SETTE_E_MEZZO_TARGET) return false;

  const [first, second] = cards;
  const isSeven = (card: string): boolean => rankOf(card) === '7';
  const isFigure = (card: string): boolean => FIGURES.has(rankOf(card));
  const isWild = (card: string): boolean => mattaAttiva && isMatta(card);

  if (isSeven(first)) return isFigure(second) || isWild(second);
  if (isSeven(second)) return isFigure(first) || isWild(first);
  // Senza un 7 in mano la matta può fare il 7, ma la figura deve essere vera.
  if (isWild(first)) return isFigure(second);
  if (isWild(second)) return isFigure(first);
  return false;
}

export interface SetteEMezzoSettlement {
  outcome: SetteEMezzoOutcome;
  /** Variazione dei punti: positiva in vincita, negativa in perdita. */
  points: number;
}

/**
 * Esito della mano. Il banco vince i pareggi; una sconfitta costa sempre
 * `SETTE_E_MEZZO_LOSS` ma non porta mai la classifica sotto zero.
 */
export function settleHand(
  hand: readonly string[],
  bank: readonly string[],
  availablePoints = Number.MAX_SAFE_INTEGER,
  mattaAttiva = MATTA_ATTIVA,
): SetteEMezzoSettlement {
  const playerTotal = handTotal(hand, mattaAttiva);
  const bankTotal = handTotal(bank, mattaAttiva);
  const available = Math.max(0, Math.floor(availablePoints));
  const lost = Math.min(SETTE_E_MEZZO_LOSS, available);
  const loss = lost === 0 ? 0 : -lost;

  if (isBust(playerTotal)) return { outcome: 'BUST', points: loss };

  if (isNatural(hand, mattaAttiva)) {
    return isNatural(bank, mattaAttiva)
      ? { outcome: 'LOSE', points: loss }
      : { outcome: 'NATURAL', points: SETTE_E_MEZZO_NATURAL_WIN };
  }

  if (isBust(bankTotal)) return { outcome: 'WIN', points: SETTE_E_MEZZO_WIN };
  if (playerTotal > bankTotal) return { outcome: 'WIN', points: SETTE_E_MEZZO_WIN };

  // Pareggio: il banco vince.
  return { outcome: 'LOSE', points: loss };
}

/** Il banco pesca finché è sotto soglia e non ha sballato. */
export function bankShouldDraw(total: number, soglia = BANCO_SOGLIA): boolean {
  return !isBust(total) && total < soglia;
}
