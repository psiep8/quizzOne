import {
  AZZARDO_CHIPS,
  AZZARDO_COVERAGE_MULTIPLIERS,
  AZZARDO_MANCHES,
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
  it('sono dieci e il moltiplicatore di copertura è 1 / 0,6 / 0,5 / 0,25', () => {
    expect(AZZARDO_CHIPS).toBe(10);
    expect(AZZARDO_COVERAGE_MULTIPLIERS).toEqual([1, 0.6, 0.5, 0.25]);
    expect(coverageMultiplierFor(1)).toBe(1);
    expect(coverageMultiplierFor(2)).toBe(0.6);
    expect(coverageMultiplierFor(3)).toBe(0.5);
    expect(coverageMultiplierFor(4)).toBe(0.25);
  });

  it('conta solo le risposte con almeno una fiche', () => {
    expect(coveredAnswers([0, 0, 0, 0])).toBe(0);
    expect(coveredAnswers([1, 0, 0, 0])).toBe(1);
    expect(coveredAnswers([3, 0, 2, 0])).toBe(2);
    expect(coveredAnswers([2, 2, 3, 3])).toBe(4);
  });

  it('la manche non paga più del tetto di vincita', () => {
    const top = chipsBreakdown({
      chips: [10, 0, 0, 0],
      answerIndex: 0,
      level: 3,
      manche: 0,
      available: 5000,
    });

    // 10 × 20 × 4 farebbe 800: il tetto lo taglia a 500.
    expect(AZZARDO_MAX_WIN_PER_MANCHE).toBe(500);
    expect(top.win).toBe(AZZARDO_MAX_WIN_PER_MANCHE);
    expect(top.points).toBe(AZZARDO_MAX_WIN_PER_MANCHE);
  });

  it('la manche non perde più del tetto di 250', () => {
    const worst = chipsBreakdown({
      chips: [15, 0, 0, 0],
      answerIndex: 1,
      level: 3,
      manche: 0,
      available: 5000,
    });

    // 15 × 20 × 100% farebbe 300: il tetto lo taglia a 250.
    expect(worst.loss).toBe(250);
    expect(worst.points).toBe(-250);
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
    // Due risposte coperte, tre fiches sulla B (giusta): 3 × 20 × 2 × 0,6.
    // Le due fiches sulla A e le cinque lasciate sul banco perdono tutte.
    const first = chipsBreakdown(input([2, 3, 0, 0]));
    expect(first).toMatchObject({
      totalChips: 5, unplacedChips: 5, stake: 100, correctChips: 3, wrongChips: 7,
      coveredAnswers: 2, coverageMultiplier: 0.6,
      odds: 2, lossPercent: 100, win: 72, loss: 140, points: -68,
    });

    // Stessa distribuzione alla terza manche: la perdita scende al 60%.
    expect(chipsBreakdown(input([2, 3, 0, 0], 2))).toMatchObject({ loss: 84, points: -12 });
  });

  it('spalmare le fiches abbassa la vincita ma non cambia la perdita', () => {
    // 2+2+3+3 su tutte e quattro le risposte: copertura ×0,25.
    const spread = chipsBreakdown(input([2, 2, 3, 3], 0, 5000, 2, 2));
    expect(spread).toMatchObject({
      totalChips: 10, stake: 200, correctChips: 3, wrongChips: 7,
      coveredAnswers: 4, coverageMultiplier: 0.25,
      win: 45, loss: 140, points: -95,
    });

    // La perdita è 7 × 20 × 100%, senza il moltiplicatore di copertura.
    expect(spread.loss).toBe(140);
  });

  it('tutto su una sola risposta paga il massimo, ma solo se è quella giusta', () => {
    const allIn = chipsBreakdown(input([10, 0, 0, 0], 0, 5000, 2, 0));
    expect(allIn).toMatchObject({
      coveredAnswers: 1, coverageMultiplier: 1, win: 500, loss: 0, points: 500,
    });

    const wrong = chipsBreakdown(input([10, 0, 0, 0], 0, 5000, 2));
    // La risposta giusta è la B nell'helper: dieci fiches su A perdono tutto.
    expect(wrong).toMatchObject({ coveredAnswers: 1, win: 0, loss: 200, points: -200 });
  });

  it('la perdita non supera mai i punti posseduti', () => {
    expect(chipsBreakdown(input([10, 0, 0, 0], 0, 60))).toMatchObject({ loss: 60, points: -60 });
    expect(chipsBreakdown(input([10, 0, 0, 0], 0, 0))).toMatchObject({ loss: 0, points: 0 });
  });

  it('chi non mette fiches non muove la classifica', () => {
    expect(chipsBreakdown(input([0, 0, 0, 0]))).toMatchObject({
      totalChips: 0, coveredAnswers: 0, coverageMultiplier: 1,
      win: 0, loss: 0, points: 0,
    });
  });

  it('il banco dà un credito di manche a chi ha zero punti', () => {
    expect(bankFor(0)).toBe(AZZARDO_MIN_BANK);
    expect(bankFor(120)).toBe(AZZARDO_MIN_BANK);
    expect(bankFor(900)).toBe(900);
    expect(maxBetFor(bankFor(0))).toBe(300);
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
      // Otto manche: l'attesa lineare è 160; il tetto di round taglia i
      // percorsi che superano +3000, non solo quello con otto vittorie.
      { label: 'tutto su una', chips: [10, 0, 0, 0], ev: 159.8492431640625 },
      { label: 'due risposte 5+5', chips: [5, 5, 0, 0], ev: -120 },
      { label: 'tre risposte 4+3+3', chips: [4, 3, 3, 0], ev: -240 },
      { label: 'quattro risposte 2+2+3+3', chips: [2, 2, 3, 3], ev: -540 },
      { label: 'parziale 1 fiche', chips: [1, 0, 0, 0], ev: -972 },
    ];

    for (const strategy of expected) {
      expect(exactRoundEv(strategy.chips), strategy.label).toBeCloseTo(strategy.ev, 6);
    }

    expect(exactRoundEv([10, 0, 0, 0])).toBeGreaterThan(0);
    for (const strategy of expected.slice(1)) {
      expect(exactRoundEv(strategy.chips), strategy.label).toBeLessThan(0);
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
  it('non supera i punti posseduti né il massimo di 300', () => {
    expect(maxBetFor(80)).toBe(80);
    expect(maxBetFor(999)).toBe(300);
    expect(maxBetFor(-5)).toBe(0);
  });
});
