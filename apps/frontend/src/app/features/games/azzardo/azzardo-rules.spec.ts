import {
  AZZARDO_CHIPS,
  AZZARDO_CHIP_VALUE,
  AZZARDO_COVERAGE_MULTIPLIERS,
  AZZARDO_MANCHES,
  AZZARDO_MAX_LOSS_PER_MANCHE,
  AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE,
  AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE,
  AZZARDO_MAX_LOSS_PER_ROUND,
  AZZARDO_MAX_WIN_PER_MANCHE,
  AZZARDO_MAX_WIN_PER_ROUND,
  AZZARDO_MIN_BANK,
  AZZARDO_PRIMARY_MISS_PENALTY,
  bankFor,
  chipsBreakdown,
  coverageMultiplierFor,
  coveredAnswers,
  levelForOccurrence,
  lossMultiplierFor,
  maxBetFor,
  maxLossFor,
  oddsForLevel,
} from './azzardo-rules';

describe('fiches della manche', () => {
  it('sono dodici da 50 e la copertura punisce la difesa', () => {
    expect(AZZARDO_CHIPS).toBe(12);
    expect(AZZARDO_CHIP_VALUE).toBe(50);
    expect(AZZARDO_COVERAGE_MULTIPLIERS).toEqual([1, 0.9, 0.7, 2 / 3]);
    expect(coverageMultiplierFor(1)).toBe(1);
    expect(coverageMultiplierFor(2)).toBe(0.9);
    expect(coverageMultiplierFor(3)).toBe(0.7);
    expect(coverageMultiplierFor(4)).toBeCloseTo(2 / 3, 12);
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

  it('la manche non perde più del tetto di 500 se la giusta resta vuota', () => {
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

  it('il tetto di perdita scende con le fiche sulla risposta giusta', () => {
    expect(AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE).toBe(450);
    expect(AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE).toBe(400);
    expect(maxLossFor(0)).toBe(500);
    expect(maxLossFor(1)).toBe(450);
    expect(maxLossFor(2)).toBe(400);
    expect(maxLossFor(3)).toBe(400);
    expect(maxLossFor(12)).toBe(400);

    // 1 fiche sulla giusta, 11 sulle sbagliate: la fiche giusta salva un
    // gettone, quindi il saldo non arriva mai a −500.
    const one = chipsBreakdown({
      chips: [1, 11, 0, 0], answerIndex: 0, level: 2, manche: 0, available: 5000,
    });
    expect(one).toMatchObject({
      correctChips: 1, win: 0, loss: 450, points: -450,
    });

    // Due fiche sulla giusta non possono perdere come una sola.
    const two = chipsBreakdown({
      chips: [2, 10, 0, 0], answerIndex: 0, level: 2, manche: 0, available: 5000,
    });
    expect(two).toMatchObject({
      correctChips: 2, win: 0, loss: 400, points: -400,
    });

    // Una distribuzione con la giusta vuota resta a −500.
    const empty = chipsBreakdown({
      chips: [0, 11, 1, 0], answerIndex: 0, level: 2, manche: 0, available: 5000,
    });
    expect(empty).toMatchObject({
      correctChips: 0, win: 0, loss: 500, points: -500,
    });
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
    // Due risposte coperte, tre fiches sulla B (giusta): 3 × 50 × 2 × 0,9.
    // Le due fiches sulla A e le sette lasciate sul banco perdono tutte.
    const first = chipsBreakdown(input([2, 3, 0, 0]));
    expect(first).toMatchObject({
      totalChips: 5, unplacedChips: 7, stake: 250, correctChips: 3, wrongChips: 9,
      coveredAnswers: 2, coverageMultiplier: 0.9,
      odds: 2, primaryPenalty: 0, lossPercent: 100, win: 270, loss: 400, points: -130,
    });

    // Stessa distribuzione alla terza manche: la perdita scende al 60%.
    expect(chipsBreakdown(input([2, 3, 0, 0], 2))).toMatchObject({ loss: 270, points: 0 });
  });

  it('spalmare le fiches abbassa la vincita e lascia la perdita sulle sbagliate', () => {
    // 6+6 su due risposte: copertura ×0,9, perdita sulle altre sei.
    const two = chipsBreakdown(input([6, 6, 0, 0], 0, 5000, 2, 0));
    expect(two).toMatchObject({
      totalChips: 12, stake: 600, correctChips: 6, wrongChips: 6,
      coveredAnswers: 2, coverageMultiplier: 0.9, primaryPenalty: 0,
      win: 500, loss: 300, points: 200,
    });

    // 4+4+4: copertura ×0,7, otto fiches sbagliate.
    const three = chipsBreakdown(input([4, 4, 4, 0], 0, 5000, 2, 0));
    expect(three).toMatchObject({
      coveredAnswers: 3, coverageMultiplier: 0.7, primaryPenalty: 0,
      win: 420, loss: 400, points: 20,
    });

    // 3+3+3+3: copertura ×2/3, nove fiches sbagliate.
    const four = chipsBreakdown(input([3, 3, 3, 3], 0, 5000, 2, 0));
    expect(four).toMatchObject({
      coveredAnswers: 4, coverageMultiplier: 2 / 3, primaryPenalty: 0,
      win: 300, loss: 400, points: -100,
    });
  });

  it('la primaria sbagliata costa 100 punti per fiche di scarto', () => {
    expect(AZZARDO_PRIMARY_MISS_PENALTY).toBe(100);

    // 4+4+2+2 con la giusta su una delle due 4: primaria pari, saldo zero.
    const balanced = chipsBreakdown(input([4, 4, 2, 2], 0, 5000, 2, 0));
    expect(balanced).toMatchObject({
      coveredAnswers: 4, coverageMultiplier: 2 / 3, primaryPenalty: 0,
      win: 400, loss: 400, points: 0,
    });

    // 4+5+2+1 con la giusta sulla 4: la seconda è 5, primaria sbagliata.
    const wrongPrimary = chipsBreakdown(input([4, 5, 2, 1], 0, 5000, 2, 0));
    expect(wrongPrimary).toMatchObject({
      coveredAnswers: 4, primaryPenalty: 100,
      win: 300, loss: 400, points: -100,
    });

    // 4+5+3+0 con la giusta sulla 4: copre tre risposte, ma la primaria è 5.
    const wrongPrimaryThree = chipsBreakdown(input([4, 5, 3, 0], 0, 5000, 2, 0));
    expect(wrongPrimaryThree).toMatchObject({
      coveredAnswers: 3, coverageMultiplier: 0.7, primaryPenalty: 100,
      win: 320, loss: 400, points: -80,
    });

    // Se la giusta è la 5, la primaria è corretta e non c'è penalità.
    const rightPrimary = chipsBreakdown(input([4, 5, 2, 1], 0, 5000, 2, 1));
    expect(rightPrimary).toMatchObject({
      correctChips: 5, primaryPenalty: 0, win: 500, loss: 350, points: 150,
    });

    // Con una sola fiche sulla giusta la primaria costa molto, ma il saldo
    // resta sopra il tetto negativo: −450, non −500.
    const thinCorrect = chipsBreakdown(input([4, 5, 2, 1], 0, 5000, 2, 3));
    expect(thinCorrect).toMatchObject({
      correctChips: 1, primaryPenalty: 400, win: 0, loss: 450, points: -450,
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

  it('fissa le attese delle strategie di taratura', () => {
    // Tabella di taratura: se cambia una regola, il test dice quale strategia
    // è uscita dal corridoio. Il no-bet resta fuori: la sua penalità vive nel
    // mode. La difesa a quattro risposte deve restare sotto zero; il 4+4+4,
    // che è una scommessa vera su tre risposte, può chiudere in positivo.
    const expected = [
      { label: 'tutto su una', chips: [12, 0, 0, 0], ev: -1370 },
      { label: 'due risposte 6+6', chips: [6, 6, 0, 0], ev: -420 },
      { label: 'tre risposte 4+4+4', chips: [4, 4, 4, 0], ev: 50 },
      { label: 'quattro risposte 4+4+2+2', chips: [4, 4, 2, 2], ev: -820 },
      { label: 'quattro risposte 3+3+3+3', chips: [3, 3, 3, 3], ev: -20 },
      { label: 'parziale 1 fiche', chips: [1, 0, 0, 0], ev: -2790 },
    ];

    for (const strategy of expected) {
      expect(exactRoundEv(strategy.chips), strategy.label).toBeCloseTo(strategy.ev, 6);
    }

    // Le due difese a quattro risposte restano in perdita; il 4+4+4 no.
    expect(exactRoundEv([3, 3, 3, 3])).toBeLessThan(0);
    expect(exactRoundEv([4, 4, 2, 2])).toBeLessThan(0);
    expect(exactRoundEv([4, 4, 4, 0])).toBeGreaterThan(0);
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
