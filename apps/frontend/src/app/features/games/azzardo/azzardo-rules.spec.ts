import {
  AZZARDO_CHIPS,
  AZZARDO_CHIP_VALUE,
  AZZARDO_COVERAGE_MULTIPLIERS,
  AZZARDO_MANCHES,
  AZZARDO_MAX_LOSS_PER_MANCHE,
  AZZARDO_MAX_LOSS_PER_ROUND,
  AZZARDO_MAX_WIN_PER_MANCHE,
  AZZARDO_MAX_WIN_PER_ROUND,
  AZZARDO_MIN_BANK,
  bankFor,
  chipsBreakdown,
  coverageMultiplierFor,
  coveredAnswers,
  levelForOccurrence,
  lossMultiplierFor,
  maxBetFor,
  oddsForLevel,
} from './azzardo-rules';

describe('fiches della manche', () => {
  it('sono dodici da 50 e la copertura punisce la difesa', () => {
    expect(AZZARDO_CHIPS).toBe(12);
    expect(AZZARDO_CHIP_VALUE).toBe(50);
    expect(AZZARDO_COVERAGE_MULTIPLIERS).toEqual([1, 0.2, 0.1, 0.05]);
    expect(coverageMultiplierFor(1)).toBe(1);
    expect(coverageMultiplierFor(2)).toBe(0.2);
    expect(coverageMultiplierFor(3)).toBe(0.1);
    expect(coverageMultiplierFor(4)).toBe(0.05);
  });

  it('conta solo le risposte con almeno una fiche', () => {
    expect(coveredAnswers([0, 0, 0, 0])).toBe(0);
    expect(coveredAnswers([1, 0, 0, 0])).toBe(1);
    expect(coveredAnswers([3, 0, 2, 0])).toBe(2);
    expect(coveredAnswers([3, 3, 3, 3])).toBe(4);
  });

  it('la manche non paga più del tetto di vincita', () => {
    const top = chipsBreakdown({
      chips: [12, 0, 0, 0],
      answerIndex: 0,
      level: 3,
      manche: 0,
      available: 5000,
    });

    // 12 × 50 × 4 farebbe 2400: il tetto lo taglia a 500.
    expect(AZZARDO_MAX_WIN_PER_MANCHE).toBe(500);
    expect(top.win).toBe(AZZARDO_MAX_WIN_PER_MANCHE);
    expect(top.points).toBe(AZZARDO_MAX_WIN_PER_MANCHE);
  });

  it('la manche non perde più del tetto di 500', () => {
    const worst = chipsBreakdown({
      chips: [12, 0, 0, 0],
      answerIndex: 1,
      level: 3,
      manche: 0,
      available: 5000,
    });

    // 12 × 50 × 100% farebbe 600: il tetto lo taglia a 500.
    expect(AZZARDO_MAX_LOSS_PER_MANCHE).toBe(500);
    expect(worst.loss).toBe(500);
    expect(worst.points).toBe(-500);
  });
});

describe('fiches → punti', () => {
  const input = (
    chips: number[],
    manche = 0,
    available = 1000,
    level: 1 | 2 | 3 = 1,
    answerIndex = 1,
  ) => ({
    chips,
    answerIndex,
    level,
    manche,
    available,
  });

  it('paga le fiches giuste e conta come perse anche quelle lasciate sul banco', () => {
    // Due risposte coperte, tre fiches sulla B (giusta): 3 × 50 × 2 × 0,2.
    // Le due fiches sulla A e le sette lasciate sul banco perdono tutte.
    const first = chipsBreakdown(input([2, 3, 0, 0]));
    expect(first).toMatchObject({
      totalChips: 5, unplacedChips: 7, stake: 250, correctChips: 3, wrongChips: 9,
      coveredAnswers: 2, coverageMultiplier: 0.2,
      odds: 2, lossPercent: 100, win: 60, loss: 450, points: -390,
    });

    // Stessa distribuzione alla terza manche: la perdita scende al 60%.
    expect(chipsBreakdown(input([2, 3, 0, 0], 2))).toMatchObject({ loss: 270, points: -210 });
  });

  it('spalmare le fiches abbassa la vincita e lascia la perdita sulle sbagliate', () => {
    // 6+6 su due risposte: copertura ×0,2, perdita sulle altre sei.
    const two = chipsBreakdown(input([6, 6, 0, 0], 0, 5000, 2, 0));
    expect(two).toMatchObject({
      totalChips: 12, stake: 600, correctChips: 6, wrongChips: 6,
      coveredAnswers: 2, coverageMultiplier: 0.2,
      win: 180, loss: 300, points: -120,
    });

    // 4+4+4: copertura ×0,1, otto fiches sbagliate.
    const three = chipsBreakdown(input([4, 4, 4, 0], 0, 5000, 2, 0));
    expect(three).toMatchObject({
      coveredAnswers: 3, coverageMultiplier: 0.1,
      win: 60, loss: 400, points: -340,
    });

    // 3+3+3+3: copertura ×0,05, nove fiches sbagliate.
    const four = chipsBreakdown(input([3, 3, 3, 3], 0, 5000, 2, 0));
    expect(four).toMatchObject({
      coveredAnswers: 4, coverageMultiplier: 0.05,
      win: 23, loss: 450, points: -427,
    });
  });

  it('tutto su una sola risposta paga il massimo, ma solo se è quella giusta', () => {
    const allIn = chipsBreakdown(input([12, 0, 0, 0], 0, 5000, 2, 0));
    expect(allIn).toMatchObject({
      coveredAnswers: 1, coverageMultiplier: 1, win: 500, loss: 0, points: 500,
    });

    const wrong = chipsBreakdown(input([12, 0, 0, 0], 0, 5000, 2));
    // La risposta giusta è la B nell'helper: dodici fiches su A perdono tutto.
    expect(wrong).toMatchObject({ coveredAnswers: 1, win: 0, loss: 500, points: -500 });
  });

  it('la perdita non supera mai i punti posseduti', () => {
    expect(chipsBreakdown(input([12, 0, 0, 0], 0, 60))).toMatchObject({ loss: 60, points: -60 });
    expect(chipsBreakdown(input([12, 0, 0, 0], 0, 0))).toMatchObject({ loss: 0, points: 0 });
  });

  it('chi non mette fiches non muove la classifica', () => {
    expect(chipsBreakdown(input([0, 0, 0, 0]))).toMatchObject({
      totalChips: 0, coveredAnswers: 0, coverageMultiplier: 1,
      win: 0, loss: 0, points: 0,
    });
  });

  it('il banco dà un credito di manche sufficiente per tutte e dodici le fiches', () => {
    expect(AZZARDO_MIN_BANK).toBe(600);
    expect(bankFor(0)).toBe(600);
    expect(bankFor(120)).toBe(600);
    expect(bankFor(900)).toBe(900);
    expect(maxBetFor(bankFor(0))).toBe(600);
  });
});

describe('EV di otto manche', () => {
  /**
   * EV esatto, non campionario: enumera tutte le 4^8 sequenze di risposte
   * giuste, applica la perdita della manche e i tetti del round come fa il
   * mode. La quota è quella media (×3); il credito è abbastanza alto da non
   * tagliare le perdite.
   */
  function exactRoundEv(chips: number[]): number {
    let total = 0;
    let paths = 0;

    const walk = (manche: number, score: number): void => {
      if (manche === AZZARDO_MANCHES) {
        total += score;
        paths += 1;
        return;
      }
      for (let answerIndex = 0; answerIndex < 4; answerIndex += 1) {
        const breakdown = chipsBreakdown({
          chips,
          answerIndex,
          level: 2,
          manche,
          available: 5000,
        });
        // Stesso taglio del mode: il tetto limita il punto della manche sul
        // saldo già accumulato, non il totale a fine round.
        const points = Math.max(
          -AZZARDO_MAX_LOSS_PER_ROUND - score,
          Math.min(AZZARDO_MAX_WIN_PER_ROUND - score, breakdown.points),
        );
        walk(manche + 1, score + points);
      }
    };

    walk(0, 0);
    return total / paths;
  }

  it('fissa le attese di tutto su una, due, tre e quattro risposte', () => {
    // Tabella di taratura: se cambia una regola, il test dice quale strategia
    // è uscita dal corridoio e impedisce di riportare in silenzio la difesa
    // sopra lo zero. Il no-bet resta fuori: la sua penalità vive nel mode.
    const expected = [
      { label: 'tutto su una', chips: [12, 0, 0, 0], ev: -1370 },
      { label: 'due risposte 6+6', chips: [6, 6, 0, 0], ev: -1700 },
      { label: 'tre risposte 4+4+4', chips: [4, 4, 4, 0], ev: -2110 },
      { label: 'quattro risposte 3+3+3+3', chips: [3, 3, 3, 3], ev: -2336 },
      { label: 'parziale 1 fiche', chips: [1, 0, 0, 0], ev: -2815 },
    ];

    for (const strategy of expected) {
      expect(exactRoundEv(strategy.chips), strategy.label).toBeCloseTo(strategy.ev, 6);
    }

    // La difesa non è mai migliore della concentrazione.
    for (const strategy of expected.slice(1)) {
      expect(exactRoundEv(strategy.chips), strategy.label)
        .toBeLessThan(exactRoundEv([12, 0, 0, 0]));
    }
  });
});

describe('livelli e quote', () => {
  it('tre passaggi nella serata, difficoltà crescente', () => {
    expect(levelForOccurrence(1)).toBe(1);
    expect(levelForOccurrence(2)).toBe(2);
    expect(levelForOccurrence(3)).toBe(3);
    expect(levelForOccurrence(4)).toBe(3);
  });

  it('la quota è 2, 3 e 4', () => {
    expect(oddsForLevel(1)).toBe(2);
    expect(oddsForLevel(2)).toBe(3);
    expect(oddsForLevel(3)).toBe(4);
  });

  it('la perdita scende dal 100% al 40% in ogni giro', () => {
    expect(AZZARDO_MANCHES).toBe(8);
    expect(lossMultiplierFor(0)).toBe(1);
    expect(lossMultiplierFor(1)).toBe(0.8);
    expect(lossMultiplierFor(2)).toBe(0.6);
    expect(lossMultiplierFor(3)).toBe(0.4);
    expect(lossMultiplierFor(4)).toBe(1);
    expect(lossMultiplierFor(5)).toBe(0.8);
    expect(lossMultiplierFor(6)).toBe(0.6);
    expect(lossMultiplierFor(7)).toBe(0.4);
    expect(lossMultiplierFor(9)).toBe(0.4);
  });
});

describe('credito di puntata', () => {
  it('non supera i punti posseduti né il massimo di 600', () => {
    expect(maxBetFor(80)).toBe(80);
    expect(maxBetFor(999)).toBe(600);
    expect(maxBetFor(-5)).toBe(0);
  });
});
