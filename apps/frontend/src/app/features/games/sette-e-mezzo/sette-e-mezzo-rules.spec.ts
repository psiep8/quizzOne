import {
  MATTA_ATTIVA,
  SETTE_E_MEZZO_LOSS,
  SETTE_E_MEZZO_NATURAL_WIN,
  SETTE_E_MEZZO_TARGET,
  SETTE_E_MEZZO_WIN,
  bankShouldDraw,
  cardValue,
  handTotal,
  isBust,
  isNatural,
  mattaValue,
  rankOf,
  settleHand,
} from './sette-e-mezzo-rules';
import {
  buildNeapolitanDeck,
  cardName,
  cardShort,
  seededRandom,
  shuffleDeck,
} from './neapolitan-deck';

describe('Sette e Mezzo — valori e naturale', () => {
  it('Asso 1, numeri il loro valore, figure mezzo punto', () => {
    expect(cardValue('ASSO-DENARI')).toBe(1);
    expect(cardValue('7-COPPE')).toBe(7);
    expect(cardValue('FANTE-SPADE')).toBe(0.5);
    expect(cardValue('CAVALLO-BASTONI')).toBe(0.5);
    expect(cardValue('RE-DENARI')).toBe(0.5);
  });

  it('somma le carte senza perdere i mezzi punti', () => {
    expect(handTotal(['7-COPPE', 'FANTE-SPADE'])).toBe(7.5);
    expect(handTotal(['ASSO-DENARI', '2-COPPE', '3-SPADE'])).toBe(6);
    expect(handTotal(['6-COPPE', 'RE-SPADE'])).toBe(6.5);
  });

  it('la matta sceglie da sola il valore migliore sotto 7,5', () => {
    // 6 + matta: ci sta 1,5 e la mano arriva a 7,5 (non 7 come con il solo 1).
    expect(handTotal(['6-COPPE', 'RE-DENARI'])).toBe(7.5);
    expect(mattaValue(['6-COPPE', 'RE-DENARI'])).toBe(1.5);
    // 7 + matta: la matta fa la figura, mezzo punto.
    expect(handTotal(['7-COPPE', 'RE-DENARI'])).toBe(7.5);
    expect(mattaValue(['7-COPPE', 'RE-DENARI'])).toBe(0.5);
    // 5 + matta: la matta vale 2,5.
    expect(handTotal(['5-COPPE', 'RE-DENARI'])).toBe(7.5);
    expect(mattaValue(['5-COPPE', 'RE-DENARI'])).toBe(2.5);
    // Con l'Asso in più nessun valore salva la mano: base 8, matta 0,5.
    expect(handTotal(['7-COPPE', 'RE-DENARI', 'ASSO-SPADE'])).toBe(8.5);
    expect(mattaValue(['7-COPPE', 'RE-DENARI', 'ASSO-SPADE'])).toBe(0.5);
    // La matta non vale più di una carta alta: da sola fa 7, non 7,5.
    expect(handTotal(['RE-DENARI'])).toBe(7);
  });

  it('senza matta il Re di denari vale mezzo punto come le altre figure', () => {
    expect(MATTA_ATTIVA).toBe(true);
    expect(handTotal(['6-COPPE', 'RE-DENARI'], false)).toBe(6.5);
    expect(handTotal(['7-COPPE', 'RE-DENARI'], false)).toBe(7.5);
  });

  it('il naturale è 7 + figura, matta compresa', () => {
    expect(isNatural(['7-COPPE', 'FANTE-SPADE'])).toBe(true);
    expect(isNatural(['7-COPPE', 'RE-DENARI'])).toBe(true);
    expect(isNatural(['6-COPPE', 'ASSO-SPADE'])).toBe(false);
    expect(isNatural(['7-COPPE', 'ASSO-SPADE'])).toBe(false);
  });

  it('matta + figura è un sette e mezzo reale, matta + 5 non lo è', () => {
    expect(isNatural(['RE-DENARI', 'FANTE-SPADE'])).toBe(true);
    expect(isNatural(['RE-DENARI', 'CAVALLO-COPPE'])).toBe(true);
    expect(handTotal(['RE-DENARI', '5-COPPE'])).toBe(7.5);
    expect(isNatural(['RE-DENARI', '5-COPPE'])).toBe(false);
  });
});

/**
 * M-03 — la matta, esaustiva.
 *
 * Tutte le mani da 1 a 6 carte che contengono la matta: il valore scelto è
 * sempre il più alto che tiene la mano dentro 7,5, e sopra il traguardo la
 * matta prende il minimo. Nessun caso speciale, nessuna eccezione a mano.
 */
describe('Sette e Mezzo — la matta su tutte le mani [M-03]', () => {
  const MATTA = 'RE-DENARI';
  const BASE_CARDS = ['FANTE-SPADE', 'ASSO-SPADE', '2-SPADE', '3-SPADE', '4-SPADE', '5-SPADE', '6-SPADE', '7-SPADE'];
  const HALVES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7];

  /** Tutte le combinazioni con ripetizione di fino a `max` carte. */
  function hands(max: number): string[][] {
    const all: string[][] = [];
    const walk = (start: number, hand: string[]): void => {
      if (hand.length) all.push([...hand, MATTA]);
      if (hand.length === max) return;
      for (let index = start; index < BASE_CARDS.length; index += 1) {
        hand.push(BASE_CARDS[index]);
        walk(index, hand);
        hand.pop();
      }
    };
    walk(0, []);
    return all;
  }

  it('su ogni mano da 1 a 6 carte il totale è il migliore possibile', () => {
    const all = hands(6);
    expect(all.length).toBeGreaterThan(1000);

    for (const hand of all) {
      const base = hand
        .filter((card) => card !== MATTA)
        .reduce((sum, card) => sum + cardValue(card), 0);
      const total = handTotal(hand);
      const label = hand.join(' + ');

      // Nessun valore della matta può fare meglio senza sballare.
      for (const value of HALVES) {
        const candidate = Math.round((base + value) * 10) / 10;
        if (candidate <= SETTE_E_MEZZO_TARGET) {
          expect(candidate, label).toBeLessThanOrEqual(total);
        }
      }

      if (base <= 7) {
        expect(total, label).toBe(7.5);
        expect(isBust(total), label).toBe(false);
      } else {
        // Base già oltre: la matta prende il minimo e la mano sballa.
        expect(total, label).toBe(Math.round((base + 0.5) * 10) / 10);
        expect(isBust(total), label).toBe(true);
      }
    }
  });

  it('con la matta in due carte è naturale solo il 7 e la figura', () => {
    const deck = ['ASSO', '2', '3', '4', '5', '6', '7', 'FANTE', 'CAVALLO', 'RE'];
    for (const rank of deck) {
      const other = rank === 'RE' ? 'RE-COPPE' : `${rank}-SPADE`;
      const expected = rank === '7' || rank === 'FANTE' || rank === 'CAVALLO' || rank === 'RE';
      expect(isNatural([other, MATTA]), `${rank} + matta`).toBe(expected);
    }
  });

  it('la matta non viene mai contata due volte come 7 e come figura', () => {
    // 7 + matta è un naturale perché la matta fa la figura, non il 7.
    expect(rankOf(MATTA)).toBe('RE');
    expect(mattaValue(['7-SPADE', MATTA])).toBe(0.5);
    expect(isNatural(['FANTE-SPADE', MATTA])).toBe(true);
    expect(mattaValue(['FANTE-SPADE', MATTA])).toBe(7);
  });
});

describe('Sette e Mezzo — esiti', () => {
  it('chi supera 7,5 perde subito, senza punti guadagnati', () => {
    expect(settleHand(['7-COPPE', 'ASSO-SPADE', '2-DENARI'], ['5-COPPE'])).toEqual({
      outcome: 'BUST',
      points: -SETTE_E_MEZZO_LOSS,
    });
  });

  it('il naturale vince il doppio, salvo il naturale del banco', () => {
    expect(settleHand(['7-COPPE', 'FANTE-SPADE'], ['6-COPPE', '2-DENARI'])).toEqual({
      outcome: 'NATURAL',
      points: SETTE_E_MEZZO_NATURAL_WIN,
    });
    expect(settleHand(['7-COPPE', 'FANTE-SPADE'], ['7-SPADE', 'CAVALLO-DENARI'])).toEqual({
      outcome: 'LOSE',
      points: -SETTE_E_MEZZO_LOSS,
    });
  });

  it('il banco vince i pareggi', () => {
    expect(settleHand(['6-COPPE', 'ASSO-SPADE'], ['5-DENARI', '2-COPPE'])).toEqual({
      outcome: 'LOSE',
      points: -SETTE_E_MEZZO_LOSS,
    });
  });

  it('il banco sballato regala la mano', () => {
    expect(settleHand(['5-COPPE'], ['7-SPADE', 'ASSO-DENARI', '2-COPPE'])).toEqual({
      outcome: 'WIN',
      points: SETTE_E_MEZZO_WIN,
    });
  });

  it('la sconfitta non porta mai la classifica sotto zero', () => {
    expect(settleHand(['2-COPPE'], ['7-SPADE'], 100).points).toBe(-100);
    expect(settleHand(['2-COPPE'], ['7-SPADE'], 0).points).toBe(0);
  });
});

describe('Sette e Mezzo — banco che gioca dopo', () => {
  it('chiama finché non batte lo sfidante [M-02]', () => {
    expect(bankShouldDraw(2, 6)).toBe(true);
    expect(bankShouldDraw(5.5, 6)).toBe(true);
    // Pareggio: vince il banco, quindi si ferma appena arriva allo sfidante.
    expect(bankShouldDraw(6, 6)).toBe(false);
    expect(bankShouldDraw(6, 5)).toBe(false);
    expect(bankShouldDraw(7.5, 7.5)).toBe(false);
  });

  it('se lo sfidante sballa il banco non scopre la carta [M-02]', () => {
    expect(bankShouldDraw(1, 8.5)).toBe(false);
    expect(bankShouldDraw(1, 9)).toBe(false);
  });

  it('un banco già sballato non chiama altre carte', () => {
    expect(bankShouldDraw(8, 7)).toBe(false);
  });
});

describe('mazzo napoletano', () => {
  it('ha 40 carte tutte diverse: quattro semi per dieci valori', () => {
    const deck = buildNeapolitanDeck();
    expect(deck).toHaveLength(40);
    expect(new Set(deck).size).toBe(40);
    for (const suit of ['DENARI', 'COPPE', 'SPADE', 'BASTONI']) {
      expect(deck.filter((card) => card.endsWith(`-${suit}`))).toHaveLength(10);
    }
  });

  it('mescola senza perdere né duplicare carte, con un seme riproducibile', () => {
    const deck = buildNeapolitanDeck();
    const first = shuffleDeck(deck, seededRandom(2026));
    const second = shuffleDeck(deck, seededRandom(2026));
    expect(first).toEqual(second);
    expect(first).not.toEqual(deck);
    expect([...first].sort()).toEqual([...deck].sort());
  });

  it('scrive i nomi per la TV e le sigle per il telefono', () => {
    expect(cardName('RE-DENARI')).toBe('Re di denari');
    expect(cardName('7-COPPE')).toBe('7 di coppe');
    expect(cardShort('RE-DENARI')).toBe('R♦');
    expect(cardShort('7-COPPE')).toBe('7♥');
  });
});
