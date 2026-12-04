import { describe, expect, it } from 'vitest';
import {
  BONUS_CASINO_COLOR_POINTS,
  BONUS_CASINO_DOZEN_POINTS,
  BONUS_CASINO_HIGH_LOW_POINTS,
  BONUS_CASINO_NUMBER_POINTS,
  BONUS_CASINO_PARITY_POINTS,
  BONUS_SCORING,
  CACCIA_PRIZES_PER_PLAYER,
  CACCIA_TREASURE_POINTS,
  CASINO_MANCHES,
  CASINO_CONFIG_MANCHES_POINTS,
  CASINO_NUMBER_MANCHES,
  cacciaPrizesFor,
  cacciaTeamPoints,
  cacciaTreasurePoints,
  casinoManchePoints,
  casinoSevenManchesPoints,
} from './scoring-rules';

/**
 * §4 — le regole del flusso si provano prima della UI: Casino a sette manche
 * (D-3) e punti della Caccia (D-2). Se questi numeri cambiano, il test lo dice
 * prima che il tavolo li mostri in TV.
 */
describe('§4 — Casino a sette manche (D-3)', () => {
  it('sono quattro manche di configurazione più tre «numero secco»', () => {
    expect(CASINO_MANCHES).toBe(7);
    expect(CASINO_NUMBER_MANCHES).toBe(3);
    expect(CASINO_CONFIG_MANCHES_POINTS).toEqual([
      BONUS_CASINO_COLOR_POINTS,
      BONUS_CASINO_DOZEN_POINTS,
      BONUS_CASINO_PARITY_POINTS,
      BONUS_CASINO_HIGH_LOW_POINTS,
    ]);
  });

  it('una manche di configurazione paga solo se azzeccata, il numero mai per manche', () => {
    expect(casinoManchePoints(1, true)).toBe(100);
    expect(casinoManchePoints(2, true)).toBe(200);
    expect(casinoManchePoints(3, true)).toBe(100);
    expect(casinoManchePoints(4, true)).toBe(100);
    expect(casinoManchePoints(4, false)).toBe(0);
    expect(casinoManchePoints(5, true)).toBe(0);
    expect(casinoManchePoints(7, true)).toBe(0);
    expect(casinoManchePoints(0, true)).toBe(0);
  });

  it('il numero paga 1000 una volta sola, anche se esce in più girate', () => {
    expect(casinoSevenManchesPoints([false, false, false, false], false)).toBe(0);
    expect(casinoSevenManchesPoints([true, false, false, false], false)).toBe(100);
    expect(casinoSevenManchesPoints([true, true, true, true], false)).toBe(500);
    expect(casinoSevenManchesPoints([false, false, false, false], true)).toBe(BONUS_CASINO_NUMBER_POINTS);
    expect(casinoSevenManchesPoints([true, true, true, true], true)).toBe(1500);
  });

  it('la tabella dei punteggi conosce il Casino unico e il massimo di 1500', () => {
    expect(BONUS_SCORING['BONUS_CASINO'].correct).toContain('+1000');
    expect(BONUS_SCORING['BONUS_CASINO'].note).toContain('una volta sola');
    expect(BONUS_SCORING['BONUS_CASINO'].note).toContain('sette manche');
    expect(BONUS_SCORING['BONUS_CASINO'].note).toContain('1500');
  });
});

describe('§4 — Caccia al tesoro: solo bonus (D-2)', () => {
  it('i tesori valgono 100, 200 o 500', () => {
    expect(CACCIA_TREASURE_POINTS).toEqual({ scontato: 100, impegnativo: 200, raro: 500 });
    expect(cacciaTreasurePoints('scontato')).toBe(100);
    expect(cacciaTreasurePoints('impegnativo')).toBe(200);
    expect(cacciaTreasurePoints('raro')).toBe(500);
  });

  it('i punti si sommano e non scendono mai sotto zero', () => {
    expect(cacciaTeamPoints([])).toBe(0);
    expect(cacciaTeamPoints(['scontato', 'raro'])).toBe(600);
    expect(cacciaTeamPoints(['raro', 'raro', 'impegnativo'])).toBe(1200);
    // Un tipo sconosciuto vale 0: la Caccia non toglie punti.
    expect(cacciaTeamPoints(['raro', 'sconosciuto' as never])).toBe(500);
  });

  it('in mappa ci sono due premi per partecipante', () => {
    expect(CACCIA_PRIZES_PER_PLAYER).toBe(2);
    expect(cacciaPrizesFor(10)).toBe(20);
    expect(cacciaPrizesFor(4)).toBe(8);
    expect(cacciaPrizesFor(0)).toBe(0);
    expect(cacciaPrizesFor(-3)).toBe(0);
    expect(cacciaPrizesFor(10.7)).toBe(20);
  });

  it('la tabella dice che la Caccia non ha malus', () => {
    expect(BONUS_SCORING['BONUS_CACCIA'].wrong).toContain('0');
    expect(BONUS_SCORING['BONUS_CACCIA'].note).toContain('nessun malus');
    expect(BONUS_SCORING['BONUS_CACCIA'].note).toContain('si perdono');
  });
});
