import { describe, expect, it } from 'vitest';
import { gameCode, gameIdFromCode } from './game-code';

/**
 * Il codice corto deve tornare indietro identico: il QR della TV e la pagina
 * `/p/:code` sono l'unico ponte fra il cartello e la partita giusta.
 */
describe('codice corto della partita', () => {
  it('scrive l’ID in base 36 maiuscolo', () => {
    expect(gameCode(1)).toBe('1');
    expect(gameCode(35)).toBe('Z');
    expect(gameCode(36)).toBe('10');
    expect(gameCode(1234)).toBe('YA');
  });

  it('rilegge lo stesso ID, senza badare al maiuscolo', () => {
    for (const id of [1, 35, 36, 1234, 987654]) {
      expect(gameIdFromCode(gameCode(id))).toBe(id);
      expect(gameIdFromCode(gameCode(id).toLowerCase())).toBe(id);
    }
  });

  it('rifiuta codici vuoti, zero, negativi e testo', () => {
    expect(gameCode(0)).toBe('');
    expect(gameCode(-4)).toBe('');
    expect(gameCode(null)).toBe('');
    expect(gameIdFromCode('')).toBeNull();
    expect(gameIdFromCode('0')).toBeNull();
    expect(gameIdFromCode('ABC-1')).toBeNull();
    expect(gameIdFromCode('partita')).toBeNull();
  });
});
