/**
 * I cinque bonus, uno dentro ogni atto. Non consumano round della scaletta.
 *
 * L'ordine è quello della serata:
 * 1. KARAOKE — cinque manche, microfono conteso;
 * 2. SETTE E MEZZO — un turno per tavolo, dal fondo della classifica;
 * 3. CACCIA AL TESORO — un minuto di regole e cinque di mappa;
 * 4. CAVALLO DI BATTAGLIA — otto domande flash;
 * 5. CASINO — sette manche: quattro puntate e il numero secco su tre girate.
 */
export const BonusType = {
  KARAOKE: 'KARAOKE',
  SETTE_E_MEZZO: 'SETTE_E_MEZZO',
  CACCIA: 'CACCIA',
  CAVALLO: 'CAVALLO',
  CASINO: 'CASINO',
} as const;

export type BonusType = (typeof BonusType)[keyof typeof BonusType];

export const BONUS_LABELS: Record<BonusType, string> = {
  KARAOKE: 'KARAOKE',
  SETTE_E_MEZZO: 'SETTE E MEZZO',
  CACCIA: 'CACCIA AL TESORO',
  CAVALLO: 'CAVALLO DI BATTAGLIA',
  CASINO: 'CASINO · 7 MANCHE',
};

/** I bonus nell'ordine degli atti. */
export const BONUS_TYPES: readonly BonusType[] = Object.values(BonusType);

/** I bonus che usano la ruota del Casino. */
export const CASINO_BONUS_TYPES: readonly BonusType[] = ['CASINO'];
