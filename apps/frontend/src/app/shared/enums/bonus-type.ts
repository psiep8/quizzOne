/**
 * I bonus della serata: cinque in scaletta, uno per atto, più la caccia al tesoro.
 *
 * L'ordine è quello della serata:
 * 1. KARAOKE — cinque manche, microfono conteso;
 * 2. SETTE E MEZZO — un turno per tavolo, dal fondo della classifica;
 * 3. CASINO 5 MANCHE — colore, dozzina, parità, alto/basso, numero secco;
 * 4. CAVALLO DI BATTAGLIA — otto domande flash;
 * 5. CASINO NUMERO — numero scelto una volta e tre girate.
 */
export const BonusType = {
  KARAOKE: 'KARAOKE',
  SETTE_E_MEZZO: 'SETTE_E_MEZZO',
  CASINO_FIVE: 'CASINO_FIVE',
  CAVALLO: 'CAVALLO',
  CASINO_NUMBER: 'CASINO_NUMBER',
  CACCIA: 'CACCIA',
} as const;

export type BonusType = (typeof BonusType)[keyof typeof BonusType];

export const BONUS_LABELS: Record<BonusType, string> = {
  KARAOKE: 'KARAOKE',
  SETTE_E_MEZZO: 'SETTE E MEZZO',
  CASINO_FIVE: 'CASINO 5 MANCHE',
  CAVALLO: 'CAVALLO DI BATTAGLIA',
  CASINO_NUMBER: 'CASINO NUMERO SECCO',
  CACCIA: 'CACCIA AL TESORO',
};

/** Tutti i bonus giocabili, anche quelli fuori scaletta. */
export const BONUS_TYPES: readonly BonusType[] = Object.values(BonusType);

/** I cinque bonus che occupano un atto della serata (la caccia resta fuori). */
export const SCHEDULED_BONUS_TYPES: readonly BonusType[] = [
  'KARAOKE',
  'SETTE_E_MEZZO',
  'CASINO_FIVE',
  'CAVALLO',
  'CASINO_NUMBER',
];

/** I bonus che usano la ruota del Casino. */
export const CASINO_BONUS_TYPES: readonly BonusType[] = [
  'CASINO_FIVE',
  'CASINO_NUMBER',
];
