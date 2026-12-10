import { describe, expect, it } from 'vitest';

import {
  SETTE_E_MEZZO_HANDS,
  SetteEMezzoGame,
  buildSetteEMezzoDeck,
  shortRank,
  suitShort,
} from './sette-e-mezzo-game';
import { handTotal, isNatural } from './sette-e-mezzo-rules';

const fixedRandom = () => 0.5;

describe('Sette e Mezzo — motore', () => {
  it('costruisce il mazzo napoletano da 40 carte, con la matta', () => {
    const deck = buildSetteEMezzoDeck();
    expect(deck).toHaveLength(40);
    expect(new Set(deck).size).toBe(40);
    expect(deck).toContain('RE-DENARI');
  });

  it('la matta sceglie il valore che porta la mano a 7,5 [M-03]', () => {
    expect(handTotal(['7-DENARI', 'RE-DENARI'])).toBe(7.5);
    expect(handTotal(['6-DENARI', 'RE-DENARI'])).toBe(7.5);
    expect(handTotal(['ASSO-DENARI', 'RE-DENARI'])).toBe(7.5);
    expect(isNatural(['7-DENARI', 'RE-DENARI'])).toBe(true);
    expect(isNatural(['7-DENARI', 'FANTE-COPPE'])).toBe(true);
  });

  it('parte con una carta per lato e il banco coperto', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    const state = game.snapshot();
    expect(state.player).toHaveLength(1);
    expect(state.bank).toHaveLength(1);
    expect(state.bankHidden).toBe(true);
    expect(state.handNumber).toBe(1);
    expect(state.hands).toBe(SETTE_E_MEZZO_HANDS);
  });

  it('tiene lo stesso mazzo tra le mani: le carte uscite non tornano', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    const firstHand = [...game.player, ...game.bank];

    game.stand();
    const deckBeforeNext = [...game.deck];
    game.next();

    // La mano nuova pesca dal mazzo rimasto, non da un mazzo rimescolato.
    expect(game.player[0]).toBe(deckBeforeNext[deckBeforeNext.length - 1]);
    expect(game.bank[0]).toBe(deckBeforeNext[deckBeforeNext.length - 2]);
    expect(game.deck).toEqual(deckBeforeNext.slice(0, -2));

    for (const card of [...game.player, ...game.bank]) {
      expect(firstHand).not.toContain(card);
    }
  });

  it('a mazzo finito rimescola le scartate, non le carte in mano', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['7-DENARI'];
    game.bank = ['2-COPPE'];
    game.deck = [];
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.hit();

    expect(game.player).toHaveLength(2);
    expect(game.player[1]).not.toBe('7-DENARI');
    expect(game.player[1]).not.toBe('2-COPPE');
  });

  it('non si ferma a 4 e mezzo contro un 7 e mezzo [M-02]', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['7-DENARI', 'FANTE-COPPE']; // naturale 7,5
    game.bank = ['4-COPPE', 'FANTE-DENARI']; // 4,5
    game.deck = ['2-SPADE', 'ASSO-BASTONI']; // 6,5 poi 7,5
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    const state = game.snapshot();
    expect(state.bank).toHaveLength(4);
    expect(state.bankTotal).toBe(7.5);
    expect(state.result?.outcome).toBe('NATURAL');
  });

  it('chiama anche la mezza che pareggia il 7 e mezzo [M-02]', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['7-DENARI', 'FANTE-COPPE']; // naturale 7,5
    game.bank = ['6-COPPE', 'ASSO-DENARI']; // 7
    game.deck = ['FANTE-SPADE']; // mezza: 7,5
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    const state = game.snapshot();
    expect(state.bank).toHaveLength(3);
    expect(state.bankTotal).toBe(7.5);
  });

  it('stand rivela il banco, regola la mano e apre la successiva', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['2-DENARI', '3-COPPE'];
    game.bank = ['2-COPPE', '3-DENARI'];
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    const state = game.snapshot();
    expect(state.phase).toBe('REVEAL');
    expect(state.bankHidden).toBe(false);
    expect(state.result).not.toBeNull();
    expect(state.score).toBeGreaterThanOrEqual(0);

    game.next();
    expect(game.snapshot().handNumber).toBe(2);
    expect(game.snapshot().phase).toBe('PLAY');
  });

  it('chiude la partita dopo cinque mani', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    for (let hand = 0; hand < SETTE_E_MEZZO_HANDS; hand += 1) {
      game.stand();
      game.next();
    }
    expect(game.snapshot().phase).toBe('FINALE');
    expect(game.snapshot().handNumber).toBe(SETTE_E_MEZZO_HANDS);
  });

  it('sballare chiude subito la mano', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['7-DENARI', '7-COPPE'];
    game.deck = ['RE-SPADE'];
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.hit();

    expect(game.snapshot().phase).toBe('REVEAL');
    expect(game.snapshot().result?.outcome).toBe('BUST');
    // Regola del tavolo: chi sballa paga e il banco non scopre le carte.
    expect(game.snapshot().bankHidden).toBe(true);
    expect(game.snapshot().bank).toHaveLength(1);
  });

  it('il naturale paga 1000 salvo naturale del banco (B1)', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['7-DENARI', 'RE-SPADE'];
    game.bank = ['7-DENARI', '7-COPPE'];
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    expect(game.snapshot().result?.outcome).toBe('NATURAL');
    expect(game.snapshot().result?.points).toBe(1000);
    expect(game.snapshot().score).toBe(1000);
  });

  it('il banco chiama carte finché non batte lo sfidante [M-02]', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['4-DENARI', 'ASSO-COPPE']; // 5
    game.bank = ['2-COPPE', '2-DENARI']; // 4, sotto lo sfidante
    game.deck = ['3-BASTONI', 'FANTE-SPADE', 'ASSO-BASTONI']; // 7 oppure 5
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    const state = game.snapshot();
    expect(state.bankTotal).toBeGreaterThanOrEqual(5);
    expect(state.result?.outcome).not.toBe('WIN');
  });

  it('a parità il banco si ferma e vince la mano [M-02]', () => {
    const game = new SetteEMezzoGame(fixedRandom);
    game.player = ['4-DENARI', 'ASSO-COPPE']; // 5
    game.bank = ['2-COPPE', '3-DENARI']; // 5: pareggio, il banco non pesca
    game.deck = ['ASSO-BASTONI', '2-SPADE'];
    game.phase = 'PLAY';
    game.result = null;
    game.bankHidden = true;
    game.stand();

    const state = game.snapshot();
    expect(state.bankTotal).toBe(5);
    expect(state.result?.outcome).toBe('LOSE');
  });

  it('etichette corte per il tavolo', () => {
    expect(shortRank('ASSO-DENARI')).toBe('A');
    expect(shortRank('RE-COPPE')).toBe('R');
    expect(suitShort('RE-DENARI')).toBe('DEN');
    expect(suitShort('FANTE-BASTONI')).toBe('BAS');
  });
});
