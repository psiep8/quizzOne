import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlackjackMode, BlackjackPhase, BlackjackSnapshot } from './blackjack.mode';

const savedHand: BlackjackSnapshot = {
  type: 'BLACKJACK',
  players: ['Ada', 'Bruno'],
  deck: ['2♠', '3♥', '4♦'],
  bankCards: ['10♣', '9♠'],
  handIndex: 0,
  round: 1,
  tableIndex: 0,
  phase: BlackjackPhase.DECIDE,
  cards: ['K♠', '7♥'],
  choice: null,
  rows: [
    { playerName: 'Ada', status: 'ACTIVE', points: 0 },
    { playerName: 'Bruno', status: 'WAITING', points: 0 },
  ],
  result: null,
};

function newMode(): BlackjackMode {
  const mode = new BlackjackMode();
  mode.setConfig({ type: 'BLACKJACK', payload: {}, gameId: 226 } as any);
  return mode;
}

describe('BlackjackMode.restore', () => {
  afterEach(() => vi.useRealTimers());

  it('riprende la mano nella stessa fase con il tempo rimasto', () => {
    vi.useFakeTimers();
    const mode = newMode();

    mode.restore(9, savedHand);

    const display = mode.getDisplayData();
    expect(display.phase).toBe(BlackjackPhase.DECIDE);
    expect(display.cards).toEqual(['K♠', '7♥']);
    expect(display.secondsLeft).toBe(9);
    mode.stop();
  });

  it('dice a che gioco appartiene: blackjack, non Sette e Mezzo', () => {
    const mode = newMode();

    expect(mode.getDisplayData().type).toBe('BLACKJACK');
    expect(mode.snapshot().type).toBe('BLACKJACK');
    mode.stop();
  });

  it('non prende la mano del bonus Sette e Mezzo', () => {
    vi.useFakeTimers();
    const mode = newMode();

    // Il bonus scrive nello stesso blob del server: la mano ha order/hand/bank
    // e dichiara il suo tipo. Il tavolo di blackjack non deve farla sua.
    mode.restore(9, {
      type: 'SETTE_E_MEZZO',
      order: ['Anna'],
      index: 0,
      hand: ['7-COPPE', '7-DENARI'],
      bank: ['4-SPADE', '5-SPADE'],
      phase: 'DECIDE',
    });

    const display = mode.getDisplayData();
    expect(display.cards).toEqual([]);
    expect(display.currentTable).toBe('');
    mode.stop();
  });

  it('durante la decisione mostra solo la prima carta del banco', () => {
    vi.useFakeTimers();
    const mode = newMode();

    mode.restore(9, savedHand);

    const bank = mode.getDisplayData().bank;
    expect(bank.hidden).toBe(true);
    expect(bank.cards).toEqual(['10♣']);
    mode.stop();
  });

  it('il snapshot riletto dopo il restore coincide con quello salvato', () => {
    vi.useFakeTimers();
    const mode = newMode();

    mode.restore(9, savedHand);

    const again = mode.snapshot();
    expect(again.players).toEqual(savedHand.players);
    expect(again.bankCards).toEqual(savedHand.bankCards);
    expect(again.rows).toEqual(savedHand.rows);
    expect(again.phase).toBe(BlackjackPhase.DECIDE);
    mode.stop();
  });

  it('la scena conserva il suo identificativo nella ripresa', () => {
    vi.useFakeTimers();
    const mode = newMode();

    mode.restore(9, { ...savedHand, sceneStartedAt: 1700000000123 });

    // Stessa scena dopo il refresh della TV: l'id non cambia, così i telefoni
    // non la scambiano per una ripartenza.
    expect(mode.getDisplayData().sceneStartedAt).toBe(1700000000123);
    expect(mode.snapshot().sceneStartedAt).toBe(1700000000123);
    mode.stop();
  });

  it('senza snapshot non cambia nulla', () => {
    const mode = newMode();

    mode.restore(9, undefined);

    expect(mode.getDisplayData().phase).toBe(BlackjackPhase.DECIDE);
    mode.stop();
  });
});
