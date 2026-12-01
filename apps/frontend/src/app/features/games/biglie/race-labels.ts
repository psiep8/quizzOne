/**
 * Etichette delle biglie in corsa.
 *
 * Con poche biglie il nome sta sopra il corpo con il font di sempre. Oltre sei
 * il gruppo si stringe: il nome si accorcia, il font scende e l'etichetta sale
 * a tre quote diverse, così le scritte non finiscono tutte sulla stessa linea.
 */
export interface RacerLabel {
  text: string;
  fontPx: number;
  liftPx: number;
}

const FULL_NAME_MAX = 14;
const COMPACT_NAME_MAX = 10;
/** Tre quote alternate: il gruppo largo non sovrappone le etichette. */
const COMPACT_LIFTS = [12, 19, 26] as const;

export function racerLabel(playerName: string, count: number, index: number): RacerLabel {
  const name = String(playerName ?? '').trim() || '—';
  const compact = count > 6;
  const max = compact ? COMPACT_NAME_MAX : FULL_NAME_MAX;
  const text = name.length > max ? `${name.slice(0, max - 1)}…` : name;
  const slot = Math.abs(Math.floor(Number(index) || 0)) % COMPACT_LIFTS.length;
  return {
    text,
    fontPx: compact ? 9 : 11,
    liftPx: compact ? COMPACT_LIFTS[slot] : 12,
  };
}
