import {
  movementFor,
  rankArenaByDistance,
  simulateArena,
  simulateArenaMatch,
} from './arena-simulation';

describe('Arena — simulazione N-47', () => {
  it('confronta fissa e proporzionale su 10 000 partite per livello', () => {
    for (const accuracy of [0.5, 0.6, 0.7]) {
      const fixed = simulateArena({ accuracy, rule: 'fixed' });
      const proportional = simulateArena({ accuracy, rule: 'proportional' });
      expect(fixed.games).toBe(10_000);
      expect(proportional.games).toBe(10_000);
      // Più difficile restare e arrivare al centro con i salti proporzionali.
      expect(proportional.centerRate).toBeLessThan(fixed.centerRate);
      expect(proportional.survivalRate).toBeLessThan(fixed.survivalRate);
    }
  });

  it('con più risposte giuste si arriva al centro più spesso e si resta più a lungo', () => {
    const rates = [0.5, 0.6, 0.7].map((accuracy) => simulateArena({ accuracy }));
    expect(rates[0].centerRate).toBeLessThanOrEqual(rates[1].centerRate);
    expect(rates[1].centerRate).toBeLessThan(rates[2].centerRate);
    expect(rates[0].survivalRate).toBeLessThan(rates[1].survivalRate);
    expect(rates[1].survivalRate).toBeLessThan(rates[2].survivalRate);
    expect(rates[0].averageSurvivalSeconds).toBeLessThan(rates[2].averageSurvivalSeconds);
  });

  it('chi parte dal bordo avanza di più e arretra di meno con la regola proporzionale', () => {
    const fixedForward = movementFor(80, true, 'fixed');
    const proportionalForward = movementFor(80, true, 'proportional');
    expect(proportionalForward).toBeLessThan(fixedForward);
    const fixedBackward = movementFor(80, false, 'fixed');
    const proportionalBackward = movementFor(80, false, 'proportional');
    expect(proportionalBackward).toBeLessThan(fixedBackward);
  });
});

describe('Arena — obiettivo NF-05', () => {
  it('con il 70% di risposte giuste la mediana dei turni per il centro sale di almeno il 40% e almeno una squadra su 4 arriva al centro nel 60% delle partite', () => {
    const previous = simulateArenaMatch({ accuracy: 0.7, games: 1000, seed: 2026, rule: 'previous' });
    const current = simulateArenaMatch({ accuracy: 0.7, games: 1000, seed: 2026, rule: 'proportional' });
    expect(previous.medianTurnsToCenter).not.toBeNull();
    expect(current.medianTurnsToCenter).not.toBeNull();
    expect(current.medianTurnsToCenter!).toBeGreaterThanOrEqual(previous.medianTurnsToCenter! * 1.4);
    expect(current.centerRate).toBeGreaterThanOrEqual(0.6);
    expect(current.centerRate).toBeLessThan(previous.centerRate);
  });

  it('senza arrivi il piazzamento è per distanza: primo unico se le distanze differiscono, pari merito solo a parità esatta', () => {
    const distinct = rankArenaByDistance([
      { playerName: 'Anna', distance: 40 },
      { playerName: 'Bruno', distance: 25 },
      { playerName: 'Carla', distance: 60 },
    ]);
    expect(distinct.map((row) => row.playerName)).toEqual(['Bruno', 'Anna', 'Carla']);
    expect(distinct.map((row) => row.position)).toEqual([1, 2, 3]);
    expect(distinct.filter((row) => row.position === 1)).toHaveLength(1);

    const tied = rankArenaByDistance([
      { playerName: 'Anna', distance: 25 },
      { playerName: 'Bruno', distance: 25 },
      { playerName: 'Carla', distance: 60 },
    ]);
    expect(tied.map((row) => row.position)).toEqual([1, 1, 3]);
  });
});
